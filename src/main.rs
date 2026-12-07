mod dispatch;
mod owner;
mod portable;
mod service;
mod sources;
mod store;
mod tailnet;

use anyhow::{Context, Result};
use clap::{Parser, Subcommand};
use serde_json::json;
use std::os::unix::ffi::{OsStrExt, OsStringExt};
use std::{
    io::Write,
    path::PathBuf,
    process::{Command, Stdio},
};
use uuid::Uuid;

#[derive(Parser)]
#[command(version, about = "Browse portable HTML in a private local review")]
struct Cli {
    #[command(subcommand)]
    command: Operation,
}

#[derive(Subcommand)]
enum Operation {
    Open {
        #[arg(required_unless_present = "review", conflicts_with = "review")]
        file_or_folder: Option<PathBuf>,
        #[arg(long)]
        review: Option<Uuid>,
        /// Print the private launcher link without launching the desktop browser.
        #[arg(long)]
        no_browser: bool,
    },
    Threads {
        #[command(subcommand)]
        command: ThreadCommand,
    },
    /// Create a link to one review on this machine's Tailscale IP.
    Tailnet {
        review: Uuid,
        /// Generate a private link that lets the author comment and reply.
        #[arg(long)]
        write: bool,
    },
    Serve,
    Stop,
}

#[derive(Subcommand)]
enum ThreadCommand {
    /// Show the current conversation and evidence for a thread.
    Show {
        reference: String,
        #[arg(long)]
        json: bool,
    },
    /// Wait for one comment sent to an agent and print its thread reference as JSON.
    Watch {
        review: Uuid,
        /// Keep waiting for the next comment after each acknowledgement.
        #[arg(long)]
        follow: bool,
    },
    /// Process comments automatically using a local agent.
    Dispatch(dispatch::Dispatch),
    /// Acknowledge a comment sent to an agent.
    Ack { reference: String },
    /// Post an agent comment on an authored anchor.
    Comment {
        review: Uuid,
        #[arg(long)]
        anchor: String,
        #[arg(long)]
        body: String,
        /// Reuse this UUID when retrying the same comment.
        #[arg(long)]
        attempt: Option<Uuid>,
    },
    /// Post an agent reply in an existing conversation.
    Reply {
        reference: String,
        #[arg(long)]
        body: String,
        /// Reuse this UUID when retrying the same reply.
        #[arg(long)]
        attempt: Option<Uuid>,
    },
}

fn thread_reference(reference: &str) -> Result<(Uuid, Uuid)> {
    let (review, thread) = reference
        .split_once('/')
        .context("expected <review>/<thread>")?;
    let review = Uuid::parse_str(review).context("invalid review ID")?;
    let thread = Uuid::parse_str(thread).context("invalid thread ID")?;
    Ok((review, thread))
}

#[tokio::main(flavor = "current_thread")]
async fn main() -> Result<()> {
    let command = Cli::parse().command;
    let profile = owner::profile()?;
    match command {
        Operation::Serve => {
            let detached = std::env::var_os("SCENA_DETACH").is_some();
            if detached {
                rustix::process::setsid()?;
            }
            service::serve(&profile, detached).await?
        }
        Operation::Threads { command } => {
            let result = match command {
                ThreadCommand::Show { reference, json: _ } => {
                    let (review, thread) = thread_reference(&reference)?;
                    owner::start(&profile)
                        .await?
                        .operation(&format!("threads/{review}/{thread}"), b"")
                        .await?
                }
                ThreadCommand::Watch { review, follow } => {
                    let owner = owner::start(&profile).await?;
                    let watch = format!("reviews/{review}/threads/watch");
                    let mut operation = watch.clone();
                    loop {
                        let result = owner.operation(&operation, b"").await?;
                        if result.is_empty() {
                            continue;
                        }
                        if !follow {
                            break result;
                        }
                        #[derive(serde::Deserialize)]
                        struct Delivery {
                            thread: String,
                        }
                        let delivery: Delivery = serde_json::from_str(&result)?;
                        let (_, thread) = thread_reference(&delivery.thread)?;
                        let next = format!("{watch}?waiting_for_ack={thread}");
                        anyhow::ensure!(
                            next != operation,
                            "owner does not support --follow; run scena stop and retry"
                        );
                        writeln!(std::io::stdout(), "{result}")?;
                        std::io::stdout().flush()?;
                        operation = next;
                    }
                }
                ThreadCommand::Dispatch(dispatch) => return dispatch.run(&profile).await,
                ThreadCommand::Ack { reference } => {
                    let (review, thread) = thread_reference(&reference)?;
                    owner::start(&profile)
                        .await?
                        .operation(&format!("threads/{review}/{thread}/ack"), b"")
                        .await?;
                    return Ok(());
                }
                ThreadCommand::Comment {
                    review,
                    anchor,
                    body,
                    attempt,
                } => {
                    let attempt = attempt.unwrap_or_else(Uuid::new_v4).to_string();
                    owner::start(&profile)
                        .await?
                        .operation_json(
                            &format!("reviews/{review}/threads"),
                            json!({"attempt":attempt, "anchor":anchor, "body":body}),
                        )
                        .await?
                }
                ThreadCommand::Reply {
                    reference,
                    body,
                    attempt,
                } => {
                    let (review, thread) = thread_reference(&reference)?;
                    let attempt = attempt.unwrap_or_else(Uuid::new_v4).to_string();
                    owner::start(&profile)
                        .await?
                        .operation_json(
                            &format!("threads/{review}/{thread}/replies"),
                            json!({"attempt":attempt, "body":body}),
                        )
                        .await?
                }
            };
            println!("{result}");
        }
        Operation::Stop => owner::stop(&profile).await?,
        Operation::Tailnet { review, write } => {
            let node = tailnet::local_node().await?;
            let owner = owner::start(&profile).await?;
            let links = owner
                .operation_json(
                    &format!("tailnet/{review}?write={write}"),
                    serde_json::to_value(node)?,
                )
                .await?;
            if write {
                let authority = format!("#{}", owner.review_authority(&review.to_string()));
                let response: serde_json::Value = serde_json::from_str(&links)?;
                anyhow::ensure!(
                    response["ip_url"]
                        .as_str()
                        .is_some_and(|url| url.ends_with(&authority)),
                    "owner does not support author links; run scena stop and retry"
                );
            }
            println!("{links}");
        }
        Operation::Open {
            file_or_folder,
            review,
            no_browser,
        } => {
            let owner = owner::start(&profile).await?;
            let body = if let Some(id) = review {
                owner.operation(&format!("reviews/{id}"), b"").await?
            } else {
                let path = std::path::absolute(file_or_folder.context("missing source path")?)?;
                owner
                    .operation("register", path.as_os_str().as_bytes())
                    .await?
            };
            #[derive(serde::Deserialize)]
            struct Registration {
                review: String,
                launcher: Vec<u8>,
                source: String,
            }
            let review: Registration = serde_json::from_str(&body)?;
            let id = Uuid::parse_str(&review.review)?;
            let handoff = PathBuf::from(std::ffi::OsString::from_vec(review.launcher));
            let browser_url = url::Url::from_file_path(&handoff)
                .map_err(|_| anyhow::anyhow!("invalid browser handoff path"))?;
            let mut display = String::new();
            for ch in review.source.chars() {
                if ch.is_control() {
                    display.extend(ch.escape_default());
                } else {
                    display.push(ch);
                }
            }
            println!("Review {id}\n{browser_url}\nSource {display}");
            println!("Review URL {}/reviews/{id}", owner.origin());
            std::io::stdout().flush()?;
            if !no_browser && std::env::var_os("SCENA_NO_BROWSER").is_none() {
                let opener = if cfg!(target_os = "macos") {
                    "open"
                } else {
                    "xdg-open"
                };
                let result = Command::new(opener)
                    .arg(&handoff)
                    .stdin(Stdio::null())
                    .stdout(Stdio::null())
                    .stderr(Stdio::null())
                    .spawn();
                if let Err(error) = result {
                    eprintln!("Browser launch failed: {error}");
                }
            }
        }
    }
    Ok(())
}
