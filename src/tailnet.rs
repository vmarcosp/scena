use anyhow::{Context, Result, ensure};
use serde::{Deserialize, Serialize};
use std::{net::Ipv4Addr, time::Duration};

#[derive(Deserialize, Serialize)]
pub struct Node {
    pub ip: Ipv4Addr,
    pub name: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "PascalCase")]
struct Status {
    backend_state: String,
    #[serde(rename = "Self")]
    node: Option<NodeStatus>,
    current_tailnet: Option<TailnetStatus>,
}

#[derive(Deserialize)]
struct NodeStatus {
    #[serde(rename = "TailscaleIPs", default)]
    ips: Vec<String>,
    #[serde(rename = "DNSName", default)]
    dns_name: String,
}

#[derive(Deserialize)]
struct TailnetStatus {
    #[serde(rename = "MagicDNSEnabled")]
    magic_dns_enabled: bool,
}

pub fn is_tailnet_ipv4(ip: Ipv4Addr) -> bool {
    let [first, second, ..] = ip.octets();
    first == 100 && (64..128).contains(&second)
}

pub fn is_machine_name(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= 63
        && !name.starts_with('-')
        && !name.ends_with('-')
        && name.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-')
}

pub async fn local_node() -> Result<Node> {
    let output = tokio::time::timeout(
        Duration::from_secs(3),
        tokio::process::Command::new("tailscale")
            .args(["status", "--json", "--peers=false"])
            .kill_on_drop(true)
            .output(),
    )
    .await
    .context("Tailscale status timed out")?
    .context("could not run tailscale status")?;
    ensure!(output.status.success(), "could not read Tailscale status");
    let status: Status = serde_json::from_slice(&output.stdout)?;
    ensure!(
        status.backend_state == "Running",
        "Tailscale is not connected"
    );
    let node = status.node.context("Tailscale did not report this node")?;
    let ip = node
        .ips
        .iter()
        .filter_map(|ip| ip.parse().ok())
        .find(|ip| is_tailnet_ipv4(*ip))
        .context("this Tailscale node has no IPv4 address")?;
    let name = status
        .current_tailnet
        .filter(|tailnet| tailnet.magic_dns_enabled)
        .and_then(|_| node.dns_name.split('.').next())
        .filter(|name| is_machine_name(name))
        .map(str::to_owned);
    Ok(Node { ip, name })
}

pub fn private_address(ip: Ipv4Addr) -> bool {
    ip.is_private() || ip.is_loopback() || is_tailnet_ipv4(ip)
}

pub async fn resolve(ip: Option<Ipv4Addr>) -> Result<Node> {
    if let Some(ip) = ip {
        ensure!(
            private_address(ip),
            "choose a private LAN, VPN or loopback IPv4 address"
        );
        Ok(Node { ip, name: None })
    } else {
        local_node().await
    }
}
