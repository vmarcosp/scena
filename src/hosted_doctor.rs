use crate::service::hosted_auth::{https_origin, secure_http};
use anyhow::{Result, ensure};
use clap::Args;
use serde::Serialize;
use std::path::PathBuf;

#[derive(Args)]
pub struct Doctor {
    /// Check the private database as the user running the server.
    #[arg(long, required_unless_present = "public_url")]
    data_dir: Option<PathBuf>,
    /// Check both HTTPS hosts from this machine without sending credentials.
    #[arg(long, requires = "preview_origin")]
    public_url: Option<String>,
    #[arg(long, requires = "public_url")]
    preview_origin: Option<String>,
    /// Emit a machine-readable report. Failed checks still exit nonzero.
    #[arg(long)]
    json: bool,
}

#[derive(Serialize)]
struct Check {
    name: &'static str,
    status: &'static str,
    message: &'static str,
}

impl Check {
    fn test(name: &'static str, passed: bool, fix: &'static str) -> Self {
        Self {
            name,
            status: if passed { "pass" } else { "fail" },
            message: if passed { "OK" } else { fix },
        }
    }
}

pub async fn run(args: Doctor) -> Result<()> {
    let mut checks = Vec::new();
    if let Some(directory) = args.data_dir {
        let result = crate::store::hosted_auth::inspect(&directory).await;
        checks.push(Check::test("storage", result.is_ok(),
            "Check ownership, permissions, authenticated storage mode and SQLite integrity as the service user."));
        if let Ok(admin) = result {
            checks.push(if admin {
                Check::test("administrator", true, "")
            } else {
                Check {
                    name: "administrator",
                    status: "warn",
                    message: "Run scena hosted bootstrap on the server and finish /auth/bootstrap.",
                }
            });
        }
    }
    if let (Some(app), Some(preview)) = (args.public_url, args.preview_origin) {
        remote_checks(&app, &preview, &mut checks).await;
    }
    let ok = checks.iter().all(|c| c.status != "fail");
    if args.json {
        println!("{}", serde_json::json!({"ok": ok, "checks": checks}));
    } else {
        for check in checks {
            println!("{}  {}  {}", check.status, check.name, check.message);
        }
    }
    ensure!(ok, "hosted diagnostics failed");
    Ok(())
}

async fn remote_checks(app: &str, preview: &str, checks: &mut Vec<Check>) {
    let (app, preview) =
        match (https_origin(app), https_origin(preview)) {
            (Ok(app), Ok(preview)) if app.host() != preview.host() => (app, preview),
            _ => {
                checks.push(Check::test("origins", false,
                "Use two distinct HTTPS hosts without credentials, paths, queries or fragments."));
                return;
            }
        };
    let ca = std::env::var_os("SSL_CERT_FILE").map(PathBuf::from);
    let Ok(client) = secure_http(ca.as_deref()) else {
        checks.push(Check::test(
            "tls",
            false,
            "Check SSL_CERT_FILE and its PEM certificates.",
        ));
        return;
    };
    for (name, url) in [("app_ready", &app), ("preview_ready", &preview)] {
        let response = client.get(format!("{}readyz", url)).send().await;
        checks.push(Check::test(
            name,
            matches!(response, Ok(r) if r.status() == 200),
            "Check DNS, TLS, /readyz, the database and the server version.",
        ));
    }
    let providers = async {
        let response = client
            .get(format!("{app}api/auth/session"))
            .send()
            .await
            .ok()?;
        if response.status() != 200 {
            return None;
        }
        let value = response.json::<serde_json::Value>().await.ok()?;
        Some(!value["providers"].as_array()?.is_empty() && value["authenticated"] == false)
    }
    .await;
    checks.push(Check::test(
        "app_session",
        providers == Some(true),
        "Preserve the app Host header and configure an OIDC provider.",
    ));
    let blocked = client
        .get(format!("{preview}api/auth/session"))
        .send()
        .await;
    checks.push(Check::test(
        "preview_isolation",
        matches!(blocked, Ok(r) if r.status() == 404),
        "The preview host must reject app API requests with 404. Check Host forwarding.",
    ));
}
