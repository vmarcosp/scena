// Keep provider configuration in the same templates as the downloadable recipes.
use super::{Plan, input, prompt, write_file};
use anyhow::{Result, bail, ensure};
use clap::{Args, ValueEnum};
use serde_json::{Value, json};
use std::path::Path;

#[derive(Clone, Copy, Debug, Default, PartialEq, ValueEnum)]
pub(super) enum Target {
    #[default]
    Compose,
    Portainer,
    Fly,
}

#[derive(Args, Default)]
pub(super) struct Options {
    /// Generate files for this platform. Only local Compose supports --deploy.
    #[arg(long, value_enum)]
    target: Option<Target>,
    /// Fly application name.
    #[arg(long)]
    fly_app: Option<String>,
    /// Three-letter Fly region.
    #[arg(long)]
    region: Option<String>,
    /// Existing Docker network shared with the Portainer proxy.
    #[arg(long)]
    proxy_network: Option<String>,
}

pub(super) enum Recipe {
    Compose,
    Portainer(String),
    Fly { name: String, region: String },
}

impl Options {
    pub(super) fn resolve(self, guided: bool, interactive: bool) -> Result<Recipe> {
        let target = match self.target {
            Some(t) => t,
            None if guided => {
                match prompt("Target (1. Docker Compose, 2. Portainer, 3. Fly.io) [1]")?.as_str() {
                    "" | "1" => Target::Compose,
                    "2" => Target::Portainer,
                    "3" => Target::Fly,
                    _ => bail!("enter 1, 2 or 3"),
                }
            }
            None => Target::Compose,
        };
        ensure!(
            target == Target::Fly || (self.fly_app.is_none() && self.region.is_none()),
            "--fly-app and --region require --target fly"
        );
        ensure!(
            target == Target::Portainer || self.proxy_network.is_none(),
            "--proxy-network requires --target portainer"
        );
        match target {
            Target::Compose => Ok(Recipe::Compose),
            Target::Portainer => {
                let network = input(
                    self.proxy_network,
                    "proxy-network",
                    "Docker proxy network",
                    interactive,
                )?;
                ensure!(
                    network
                        .as_bytes()
                        .first()
                        .is_some_and(u8::is_ascii_alphanumeric)
                        && network
                            .bytes()
                            .all(|c| c.is_ascii_alphanumeric() || b"-_.".contains(&c)),
                    "use a Docker network name without spaces or shell characters"
                );
                Ok(Recipe::Portainer(network))
            }
            Target::Fly => {
                let name = input(self.fly_app, "fly-app", "Fly app name", interactive)?;
                let region = input(self.region, "region", "Fly region", interactive)?;
                ensure!(
                    !name.is_empty()
                        && name.len() <= 63
                        && !name.starts_with('-')
                        && !name.ends_with('-')
                        && name
                            .bytes()
                            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-'),
                    "use a lowercase app name with letters, digits or internal hyphens"
                );
                ensure!(
                    region.len() == 3 && region.bytes().all(|b| b.is_ascii_lowercase()),
                    "use a three-letter region such as iad"
                );
                Ok(Recipe::Fly { name, region })
            }
        }
    }
}

impl Recipe {
    pub(super) fn configure(&self, plan: &mut Plan, auth: &mut Value) {
        if matches!(self, Self::Compose) {
            return;
        }
        plan.bind_ip = None;
        plan.files
            .retain(|file| !matches!(*file, "Caddyfile" | "compose.yaml" | ".env"));
        let instructions = match self {
            Self::Compose => unreachable!(),
            Self::Portainer(_) => {
                plan.target = "portainer";
                plan.proxy = "external";
                plan.files.extend(["compose.yaml", ".env"]);
                "Use the Portainer guide to prepare /srv/scena, import the stack and load .env."
            }
            Self::Fly { .. } => {
                plan.target = "fly";
                plan.proxy = "fly";
                plan.files.extend(["fly.toml", "fly-prepare.toml"]);
                auth["providers"][0]["client_secret_file"] =
                    json!(format!("/mnt/scena/{}", plan.secret_file));
                if auth.get("ca_file").is_some() {
                    auth["ca_file"] = json!("/mnt/scena/secrets/issuer-ca.pem");
                }
                "Follow the Fly.io guide. Prepare one volume before deploying the serving Machine."
            }
        };
        plan.next_steps = vec![
            format!("Register {} with your provider.", plan.callback_url),
            format!(
                "Put the client secret in {} using a private editor.",
                plan.secret_file
            ),
            instructions.to_owned(),
            format!(
                "https://github.com/vmarcosp/scena/blob/main/docs/misc/howto-{}.md",
                plan.target
            ),
            format!(
                "scena hosted doctor --public-url {} --preview-origin {}",
                plan.app_url, plan.preview_origin
            ),
        ];
    }

    pub(super) fn write(&self, root: &Path, plan: &Plan, env: &str) -> Result<()> {
        match self {
            Self::Compose => {
                write_file(&root.join("compose.yaml"), super::COMPOSE.as_bytes())?;
                write_file(&root.join("Caddyfile"), super::CADDYFILE.as_bytes())?;
                if plan.proxy == "external" {
                    write_file(
                        &root.join("compose.external.yaml"),
                        super::EXTERNAL_COMPOSE.as_bytes(),
                    )?;
                }
                write_file(&root.join(".env"), env.as_bytes())
            }
            Self::Portainer(network) => {
                let env = format!(
                    "SCENA_IMAGE={}\nSCENA_PUBLIC_URL={}\nSCENA_PREVIEW_ORIGIN={}\nSCENA_PROXY_NETWORK={network}\n",
                    plan.image, plan.app_url, plan.preview_origin
                );
                write_file(
                    &root.join("compose.yaml"),
                    include_bytes!("../../deploy/portainer/compose.yaml"),
                )?;
                write_file(&root.join(".env"), env.as_bytes())
            }
            Self::Fly { name, region } => {
                for (file, template) in [
                    ("fly.toml", include_str!("../../deploy/fly/fly.toml")),
                    (
                        "fly-prepare.toml",
                        include_str!("../../deploy/fly/fly-prepare.toml"),
                    ),
                ] {
                    let mut contents = String::new();
                    for line in template.lines() {
                        let replacement = line.split_once(" = ").and_then(|(key, _)| {
                            let value: &str = match key.trim() {
                                "app" => name,
                                "primary_region" => region,
                                "image" => &plan.image,
                                "SCENA_PUBLIC_URL" => &plan.app_url,
                                "SCENA_PREVIEW_ORIGIN" => &plan.preview_origin,
                                _ => return None,
                            };
                            Some(format!("{key} = {}", json!(value)))
                        });
                        contents.push_str(replacement.as_deref().unwrap_or(line));
                        contents.push('\n');
                    }
                    write_file(&root.join(file), contents.as_bytes())?;
                }
                Ok(())
            }
        }
    }
}
