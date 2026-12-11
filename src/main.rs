mod dispatch;
mod owner;
mod portable;
mod quick_tunnel;
mod remote;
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
    path::{Path, PathBuf},
    process::{Command, Stdio},
};
use uuid::Uuid;

#[derive(Parser)]
#[command(version, about = "Browse portable HTML in a private local review")]
struct Cli {
    /// Remote hosted Scena URL (or set SCENA_REMOTE).
    #[arg(long, global = true)]
    remote: Option<String>,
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
        /// Print the review details as JSON.
        #[arg(long)]
        json: bool,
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
    /// Share one review with guests through a Cloudflare Quick Tunnel.
    #[command(
        subcommand_precedence_over_arg = true,
        args_conflicts_with_subcommands = true
    )]
    Share {
        #[command(subcommand)]
        command: Option<ShareCommand>,
        #[arg(requires = "tunnel")]
        review: Option<Uuid>,
        /// Start or reuse the review's Quick Tunnel.
        #[arg(long, requires = "review")]
        tunnel: bool,
        /// Attribute this guest's posts to this label.
        #[arg(long, requires = "review")]
        name: Option<String>,
        /// Require a separately shared six-digit PIN.
        #[arg(long, requires = "review")]
        pin: bool,
        /// Invite lifetime (for example 7d, 24h, 30m, or 60s).
        #[arg(long, requires = "review", value_parser = share_ttl)]
        ttl: Option<i64>,
    },
    /// Publish a portable HTML artifact to a hosted Scena instance.
    Publish {
        file_or_folder: PathBuf,
        /// Publish a new revision to an existing review ID.
        #[arg(long)]
        review: Option<Uuid>,
        /// Override the artifact title shown in the catalog.
        #[arg(long)]
        title: Option<String>,
        /// Print the publish result as JSON.
        #[arg(long)]
        json: bool,
    },
    /// List reviews on a hosted Scena instance.
    List {
        /// Print the review list as JSON.
        #[arg(long)]
        json: bool,
    },
    /// Download the current portable HTML of a hosted review.
    Export {
        review: Uuid,
        /// Write HTML to this file instead of stdout.
        #[arg(short, long)]
        output: Option<PathBuf>,
    },
    Serve {
        /// Listen address for hosted mode (for example 0.0.0.0:8787).
        #[arg(long)]
        listen: Option<String>,
        /// Dedicated persistent storage directory for hosted mode (or set SCENA_DATA_DIR).
        #[arg(long)]
        data_dir: Option<PathBuf>,
        /// Public base URL for the hosted review app (or set SCENA_PUBLIC_URL, for example https://scena.example.com).
        #[arg(long)]
        public_url: Option<String>,
        /// Separate origin serving sandboxed HTML previews (or set SCENA_PREVIEW_ORIGIN, for example https://scena-preview.example.com).
        #[arg(long)]
        preview_origin: Option<String>,
    },
    Stop,
    /// Update the binary and restart the current profile, interrupting running previews.
    Update,
}

#[derive(Subcommand)]
enum ShareCommand {
    /// List invite metadata and the current tunnel URL.
    List { review: Option<Uuid> },
    /// Revoke one invite and its sessions.
    Revoke { invite: Uuid },
    /// Stop this review's Quick Tunnel.
    Stop { review: Uuid },
}

fn share_ttl(value: &str) -> std::result::Result<i64, String> {
    let invalid = || "use a positive lifetime up to 365d, with suffix s, m, h, or d".to_owned();
    let (index, _) = value.char_indices().next_back().ok_or_else(invalid)?;
    let (amount, suffix) = value.split_at(index);
    let scale = match suffix {
        "s" => 1,
        "m" => 60,
        "h" => 3600,
        "d" => 86400,
        _ => return Err(invalid()),
    };
    amount
        .parse::<i64>()
        .ok()
        .and_then(|amount| amount.checked_mul(scale))
        .filter(|seconds| (1..=365 * 86400).contains(seconds))
        .ok_or_else(invalid)
}

#[derive(Subcommand)]
enum ThreadCommand {
    /// List all comments and replies in a review, including resolved threads.
    List {
        review: Uuid,
        /// Print compact JSON for scripts and agents.
        #[arg(long)]
        json: bool,
    },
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

async fn update(profile: &Path) -> Result<()> {
    let executable = std::env::current_exe()?;
    let installed_directory = executable
        .parent()
        .context("missing Scena binary directory")?;
    let directory = std::env::var_os("SCENA_BIN_DIR")
        .filter(|dir| !dir.is_empty())
        .map(PathBuf::from)
        .unwrap_or_else(|| installed_directory.to_owned());
    eprintln!("Updating Scena will interrupt running previews and shared links for this profile.");

    let installer = tempfile::NamedTempFile::new()?;
    let status = tokio::process::Command::new("curl")
        .args(["-fsSL", "--output"])
        .arg(installer.path())
        .arg("https://raw.githubusercontent.com/vmarcosp/scena/main/install.sh")
        .status()
        .await
        .context("could not run curl to download the Scena installer")?;
    anyhow::ensure!(
        status.success(),
        "Scena installer download failed ({status})"
    );
    let status = tokio::process::Command::new("bash")
        .arg(installer.path())
        .env("SCENA_BIN_DIR", &directory)
        .status()
        .await
        .context("could not run the Scena installer with Bash")?;
    anyhow::ensure!(status.success(), "Scena installer failed ({status})");

    if owner::restart_if_running(profile, &directory.join("scena"))
        .await
        .context("could not restart Scena after installation")?
    {
        println!("Scena restarted. Reopen your reviews to reconnect.");
    }
    Ok(())
}

fn resolve_remote(cli_remote: Option<String>) -> Result<Option<remote::Remote>> {
    let raw = cli_remote.or_else(|| {
        std::env::var("SCENA_REMOTE")
            .ok()
            .filter(|v| !v.trim().is_empty())
    });
    raw.as_deref().map(remote::Remote::new).transpose()
}

fn require_remote(cli_remote: Option<String>) -> Result<remote::Remote> {
    resolve_remote(cli_remote)?.context("missing --remote <URL> (or set SCENA_REMOTE)")
}

#[tokio::main(flavor = "current_thread")]
async fn main() -> Result<()> {
    let cli = Cli::parse();
    let remote_arg = cli.remote;
    let command = cli.command;
    if let Operation::Serve {
        listen,
        data_dir,
        public_url,
        preview_origin,
    } = command
    {
        let listen = listen.or_else(|| {
            std::env::var("SCENA_LISTEN")
                .ok()
                .filter(|v| !v.trim().is_empty())
        });
        if let Some(listen) = listen {
            let data_dir = data_dir
                .or_else(|| {
                    std::env::var_os("SCENA_DATA_DIR")
                        .filter(|v| !v.is_empty())
                        .map(PathBuf::from)
                })
                .context("hosted mode requires --data-dir or SCENA_DATA_DIR")?;
            let public_url = public_url
                .or_else(|| {
                    std::env::var("SCENA_PUBLIC_URL")
                        .ok()
                        .filter(|v| !v.trim().is_empty())
                })
                .context("hosted mode requires --public-url or SCENA_PUBLIC_URL")?;
            let preview_origin = preview_origin
                .or_else(|| {
                    std::env::var("SCENA_PREVIEW_ORIGIN")
                        .ok()
                        .filter(|v| !v.trim().is_empty())
                })
                .context("hosted mode requires --preview-origin or SCENA_PREVIEW_ORIGIN")?;
            service::serve_hosted(&listen, &data_dir, &public_url, &preview_origin).await?;
            return Ok(());
        }
        let profile = owner::profile()?;
        let detached = std::env::var_os("SCENA_DETACH").is_some();
        if detached {
            rustix::process::setsid()?;
        }
        service::serve(&profile, detached).await?;
        return Ok(());
    }
    let profile = owner::profile()?;
    match command {
        Operation::Serve { .. } => unreachable!(),
        Operation::Publish {
            file_or_folder,
            review,
            title,
            json,
        } => {
            let remote = require_remote(remote_arg)?;
            let path = portable::registration_path(&file_or_folder)?;
            let doc = portable::load(&path)?;
            let published = remote.publish(&doc.html, title.as_deref(), review).await?;
            if json {
                println!("{published}");
            } else {
                let id = published["review_id"].as_str().unwrap_or("");
                let url = published["review_url"].as_str().unwrap_or("");
                let doc_title = published["title"].as_str().unwrap_or("");
                let version = published["version"].as_i64().unwrap_or(1);
                println!("Review {id}\nTitle {doc_title}\nVersion {version}\nReview URL {url}");
            }
        }
        Operation::List { json } => {
            let remote = require_remote(remote_arg)?;
            let reviews = remote.list().await?;
            if json {
                println!("{}", serde_json::to_string_pretty(&reviews)?);
            } else if reviews.is_empty() {
                println!("No reviews published.");
            } else {
                for item in reviews {
                    println!(
                        "{}  v{}  {}/{} open  {}  {}/reviews/{}",
                        item.review,
                        item.version,
                        item.open_threads,
                        item.total_threads,
                        item.title,
                        remote.base_url(),
                        item.review
                    );
                }
            }
        }
        Operation::Export { review, output } => {
            let remote = require_remote(remote_arg)?;
            let html = remote.export(review).await?;
            if let Some(path) = output {
                std::fs::write(&path, html.as_bytes())?;
            } else {
                std::io::stdout().write_all(html.as_bytes())?;
            }
        }
        Operation::Threads { command } => {
            let remote = resolve_remote(remote_arg)?;
            let result = match command {
                ThreadCommand::List { review, json } => {
                    let snapshot = if let Some(remote) = &remote {
                        remote.review_snapshot(review).await?
                    } else {
                        owner::start(&profile)
                            .await?
                            .review_snapshot(review)
                            .await?
                    };
                    let snapshot: store::Review = serde_json::from_str(&snapshot)?;
                    let result = json!({
                        "schema_version": 1,
                        "review": snapshot.review,
                        "revision": snapshot.revision,
                        "threads": snapshot.threads,
                    });
                    if json {
                        result.to_string()
                    } else {
                        serde_json::to_string_pretty(&result)?
                    }
                }
                ThreadCommand::Show { reference, json: _ } => {
                    let (review, thread) = thread_reference(&reference)?;
                    if let Some(remote) = &remote {
                        remote.thread_show(review, thread).await?
                    } else {
                        owner::start(&profile)
                            .await?
                            .operation(&format!("threads/{review}/{thread}"), b"")
                            .await?
                    }
                }
                ThreadCommand::Watch { review, follow } => {
                    anyhow::ensure!(
                        remote.is_none(),
                        "remote agent watch is not supported yet; use local mode"
                    );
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
                ThreadCommand::Dispatch(dispatch) => {
                    anyhow::ensure!(
                        remote.is_none(),
                        "remote agent dispatch is not supported yet; use local mode"
                    );
                    return dispatch.run(&profile).await;
                }
                ThreadCommand::Ack { reference } => {
                    anyhow::ensure!(
                        remote.is_none(),
                        "remote agent ack is not supported yet; use local mode"
                    );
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
                    if let Some(remote) = &remote {
                        remote
                            .thread_comment(review, &attempt, &anchor, &body)
                            .await?
                    } else {
                        owner::start(&profile)
                            .await?
                            .operation_json(
                                &format!("reviews/{review}/threads"),
                                json!({"attempt":attempt, "anchor":anchor, "body":body}),
                            )
                            .await?
                    }
                }
                ThreadCommand::Reply {
                    reference,
                    body,
                    attempt,
                } => {
                    let (review, thread) = thread_reference(&reference)?;
                    let attempt = attempt.unwrap_or_else(Uuid::new_v4).to_string();
                    if let Some(remote) = &remote {
                        remote.thread_reply(review, thread, &attempt, &body).await?
                    } else {
                        owner::start(&profile)
                            .await?
                            .operation_json(
                                &format!("threads/{review}/{thread}/replies"),
                                json!({"attempt":attempt, "body":body}),
                            )
                            .await?
                    }
                }
            };
            println!("{result}");
        }
        Operation::Stop => owner::stop(&profile).await?,
        Operation::Update => update(&profile).await?,
        Operation::Share {
            command,
            review,
            tunnel,
            name,
            pin,
            ttl,
        } => {
            let owner = owner::start(&profile).await?;
            match command {
                Some(ShareCommand::List { review }) => {
                    let query = review
                        .map(|review| format!("?review={review}"))
                        .unwrap_or_default();
                    println!("{}", owner.operation(&format!("shares{query}"), b"").await?);
                }
                Some(ShareCommand::Revoke { invite }) => {
                    owner
                        .operation(&format!("shares/{invite}/revoke"), b"")
                        .await?;
                }
                Some(ShareCommand::Stop { review }) => {
                    owner
                        .operation(&format!("shares/{review}/stop"), b"")
                        .await?;
                }
                None => {
                    let review = review
                        .filter(|_| tunnel)
                        .context("expected scena share <review> --tunnel")?;
                    eprintln!(
                        "Cloudflare Quick Tunnels are for testing and have no uptime guarantee."
                    );
                    let origin = owner.start_tunnel(review).await?;
                    quick_tunnel::wait_for_shell(&origin, review).await?;
                    let result = owner
                        .operation_json(
                            &format!("share/{review}"),
                            json!({"origin": origin, "name": name.unwrap_or_else(|| "Guest".into()), "pin": pin,
                            "ttl":ttl.unwrap_or(7 * 86400)}),
                        )
                        .await?;
                    println!("{result}");
                }
            }
        }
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
            json,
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
            let review_url = format!("{}/reviews/{id}", owner.origin());
            if json {
                println!(
                    "{}",
                    json!({
                        "schema_version": 1,
                        "review_id": id,
                        "review_url": review_url,
                        "launcher_url": browser_url.as_str(),
                        "source_path": review.source,
                    })
                );
            } else {
                let mut display = String::new();
                for ch in review.source.chars() {
                    if ch.is_control() {
                        display.extend(ch.escape_default());
                    } else {
                        display.push(ch);
                    }
                }
                println!("Review {id}\n{browser_url}\nSource {display}");
                println!("Review URL {review_url}");
            }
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
