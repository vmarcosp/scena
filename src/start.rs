use crate::{
    Operation, hosted_cli,
    hosted_setup::{
        self,
        wizard::{choose, text},
    },
    remote::Remote,
    tailnet,
};
use anyhow::{Context, Result, ensure};
use clap::Args;
use std::{
    io::{self, IsTerminal, Write},
    net::Ipv4Addr,
    path::{Path, PathBuf},
};
use uuid::Uuid;

#[derive(Args)]
pub struct Start {
    /// HTML file or folder. Omit to try the built-in sample.
    path: Option<PathBuf>,
    /// Open on this computer only.
    #[arg(long, conflicts_with_all=["ip", "tailscale", "remote"])]
    local: bool,
    /// Share this review on one trusted LAN or VPN interface.
    #[arg(long, conflicts_with_all=["tailscale", "remote"])]
    ip: Option<Ipv4Addr>,
    /// Share this review on the current Tailscale node.
    #[arg(long, conflicts_with = "remote")]
    tailscale: bool,
    /// Include a private author link for commenting on another device.
    #[arg(long)]
    write: bool,
    /// Publish to an existing organization on an authenticated instance.
    #[arg(long, requires = "remote")]
    organization: Option<Uuid>,
    /// Do not open the desktop browser.
    #[arg(long)]
    no_browser: bool,
    /// Require a destination flag and never prompt.
    #[arg(long)]
    headless: bool,
    /// Return review details as JSON without prompting.
    #[arg(long)]
    json: bool,
}

pub struct Next {
    pub command: Operation,
    pub remote: Option<String>,
    pub share: Option<(tailnet::Node, bool)>,
}

impl Start {
    pub async fn prepare(
        mut self,
        mut remote: Option<String>,
        profile: &Path,
    ) -> Result<Option<Next>> {
        let guided = !self.local && self.ip.is_none() && !self.tailscale && remote.is_none();
        ensure!(
            !self.write || self.ip.is_some() || self.tailscale,
            "--write requires --ip or --tailscale"
        );
        if guided {
            ensure!(
                !self.headless
                    && !self.json
                    && io::stdin().is_terminal()
                    && io::stderr().is_terminal(),
                "choose --local, --ip ADDRESS, --tailscale or --remote URL"
            );
            let source = self
                .path
                .as_ref()
                .map(|path| path.display().to_string())
                .unwrap_or_else(|| "the built-in sample".into());
            match choose(
                &format!("Where do you want to review {source}?"),
                &[
                    (
                        "This computer",
                        "Open a local review. Only this computer can connect.",
                    ),
                    (
                        "Tailscale",
                        "Share one review while this computer is online. Use the current Tailscale IP.",
                    ),
                    (
                        "Private LAN or VPN",
                        "Anyone who can reach this HTTP link can read this review. Choose one trusted interface.",
                    ),
                    (
                        "New server",
                        "Keep reviews online with Docker. Choose private HTTP or HTTPS with sign-in.",
                    ),
                    (
                        "Existing server",
                        "Publish to a private IP or sign in to an HTTPS instance.",
                    ),
                ],
            )? {
                None => return Ok(None),
                Some(0) => self.local = true,
                Some(1) => self.tailscale = true,
                Some(2) => {
                    let ip = hosted_setup::private::suggest_ip();
                    let Some(value) = text(
                        "Private IPv4 address",
                        "Choose this computer's LAN or VPN address. Loopback works only here.",
                        &ip.to_string(),
                    )?
                    else {
                        return Ok(None);
                    };
                    self.ip = Some(value.parse().context("enter an IPv4 address")?);
                }
                Some(3) => {
                    remote = hosted_setup::guided()?;
                    if remote.is_none() {
                        return Ok(None);
                    }
                }
                _ => {
                    remote = text(
                        "App URL",
                        "Use the app address, not the preview address.",
                        "https://",
                    )?;
                    if remote.is_none() {
                        return Ok(None);
                    }
                }
            }
            if !self.local && remote.is_none() {
                let node = tailnet::resolve(self.ip).await?;
                let Some(choice) = choose(
                    &format!("Share one review on {} over HTTP?", node.ip),
                    &[
                        (
                            "Read only",
                            "Anyone who can connect can read it. Run scena stop to disconnect.",
                        ),
                        (
                            "Author link",
                            "Keep the link private. Its holder can comment as the author.",
                        ),
                    ],
                )?
                else {
                    return Ok(None);
                };
                self.write = choice == 1;
                self.ip = Some(node.ip);
            }
        }
        if let Some(url) = &remote {
            let parsed = url::Url::parse(url)?;
            ensure!(
                parsed.path() == "/"
                    && parsed.query().is_none()
                    && parsed.fragment().is_none()
                    && parsed.username().is_empty()
                    && parsed.password().is_none(),
                "use the app origin without a path or credentials"
            );
            let secure = parsed.scheme() == "https";
            ensure!(
                secure
                    || (parsed.scheme() == "http"
                        && matches!(parsed.host(), Some(url::Host::Ipv4(ip)) if tailnet::private_address(ip))),
                "use HTTPS or a private HTTP IPv4 address"
            );
            if guided {
                let Some(0) = choose(
                    &format!("Publish to {url}?"),
                    &[
                        (
                            "Publish review",
                            "This sends the HTML to the server and stores it there.",
                        ),
                        ("Cancel", "Leave the server unchanged."),
                    ],
                )?
                else {
                    return Ok(None);
                };
                if secure {
                    if hosted_cli::read_credential(profile, url)?.is_none() {
                        hosted_cli::AuthRemote::new(url)?
                            .login(profile, self.no_browser)
                            .await?;
                    }
                    let server = Remote::for_profile(url, profile)?;
                    let Some(org) = organization(&server).await? else {
                        return Ok(None);
                    };
                    self.organization = Some(org);
                }
            }
        }
        let path = match self.path {
            Some(path) => path,
            None => {
                let mut sample = tempfile::Builder::new()
                    .prefix("first-review-")
                    .suffix(".html")
                    .tempfile_in(profile)?;
                sample.write_all(include_bytes!("first-review.html"))?;
                sample.keep()?.1
            }
        };
        let mut share = None;
        let command = if remote.is_some() {
            Operation::Publish {
                file_or_folder: path,
                review: None,
                organization: self.organization,
                title: None,
                json: self.json,
            }
        } else {
            if self.ip.is_some() || self.tailscale {
                share = Some((
                    tailnet::resolve(if self.tailscale { None } else { self.ip }).await?,
                    self.write,
                ));
            }
            Operation::Open {
                file_or_folder: Some(path),
                review: None,
                no_browser: self.no_browser || self.headless || self.json,
                json: self.json,
            }
        };
        Ok(Some(Next {
            command,
            remote,
            share,
        }))
    }
}

async fn organization(server: &Remote) -> Result<Option<Uuid>> {
    use reqwest::Method;
    use serde_json::{Value, json};
    let response: Value = serde_json::from_str(
        &server
            .operation(Method::GET, "/api/organizations", None)
            .await?,
    )?;
    let orgs = response["organizations"]
        .as_array()
        .context("missing organizations")?;
    let mut choices: Vec<_> = orgs
        .iter()
        .map(|o| {
            (
                o["name"].as_str().unwrap_or("Organization"),
                "Publish to this organization.",
            )
        })
        .collect();
    choices.push((
        "Create an organization",
        "Requires administrator access. Finish bootstrap on the server first.",
    ));
    let Some(index) = choose("Where should this review go?", &choices)? else {
        return Ok(None);
    };
    let org = if let Some(org) = orgs.get(index) {
        org.clone()
    } else {
        let session: Value = serde_json::from_str(
            &server
                .operation(Method::GET, "/api/auth/session", None)
                .await?,
        )?;
        ensure!(
            session["user"]["instance_admin"] == true,
            "finish administrator bootstrap on the server, then run scena start again"
        );
        let Some(name) = text(
            "Create organization",
            "Press Enter to create the organization and publish.",
            "Product",
        )?
        else {
            return Ok(None);
        };
        serde_json::from_str(&server.operation(Method::POST,"/api/organizations",Some(json!({"name":name,"owner_id":session["user"]["id"],"require_new_name":true}))).await?)?
    };
    Ok(Some(serde_json::from_value(org["id"].clone())?))
}
