use crate::{
    service::hosted_auth::{
        READY_HOST_ROLE, READY_MODE, READY_VERSION, https_origin, inspect_oidc, secure_http,
    },
    store::hosted_auth::{inspect, inspect_backup},
};
use anyhow::{Result, ensure};
use clap::Args;
use reqwest::{Client, Response, StatusCode, header};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use url::Url;
use uuid::Uuid;

#[derive(Args)]
pub struct Doctor {
    /// Check the private database as the user running the server.
    #[arg(long, required_unless_present_any = ["public_url", "backup"])]
    data_dir: Option<PathBuf>,
    /// Check the HTTPS app host.
    #[arg(long, requires = "preview_origin")]
    public_url: Option<String>,
    /// Check the separate HTTPS preview host.
    #[arg(long, requires = "public_url")]
    preview_origin: Option<String>,
    /// Verify a hosted SQLite backup without restoring it.
    #[arg(long, value_name = "SNAPSHOT")]
    backup: Option<PathBuf>,
    /// Check provider discovery and print callback URLs from a server configuration.
    #[arg(long, requires = "public_url")]
    auth_config: Option<PathBuf>,
    /// Receive a review event using the saved CLI login for this exact app origin.
    #[arg(long, requires = "public_url")]
    review: Option<Uuid>,
    /// Emit a machine-readable report. Failed checks still exit nonzero.
    #[arg(long)]
    json: bool,
}

#[derive(Serialize)]
struct Check {
    name: &'static str,
    status: Status,
    message: String,
}

#[derive(Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
enum Status {
    Pass,
    Warn,
    Fail,
}

impl Status {
    fn label(self) -> &'static str {
        match self {
            Self::Pass => "pass",
            Self::Warn => "warn",
            Self::Fail => "fail",
        }
    }
}

impl Check {
    fn new(name: &'static str, status: Status, message: impl Into<String>) -> Self {
        Self {
            name,
            status,
            message: message.into(),
        }
    }

    fn test(name: &'static str, passed: bool, detail: &str, fix: &str) -> Self {
        if passed {
            Self::new(name, Status::Pass, detail)
        } else {
            Self::new(name, Status::Fail, fix)
        }
    }
}

pub async fn run(args: Doctor) -> Result<()> {
    let mut checks = Vec::new();
    if let Some(directory) = &args.data_dir {
        match inspect(directory).await {
            Ok(storage) => {
                checks.push(Check::new(
                    "storage",
                    Status::Pass,
                    "Private database with the authenticated storage marker.",
                ));
                let administrator = match storage.administrator {
                    Some(true) => {
                        Check::new("administrator", Status::Pass, "Administrator assigned.")
                    }
                    Some(false) => Check::new(
                        "administrator",
                        Status::Warn,
                        "Run scena hosted bootstrap on the server and finish /auth/bootstrap.",
                    ),
                    None => Check::new(
                        "administrator",
                        Status::Fail,
                        "Check that the hosted user table is present and readable.",
                    ),
                };
                checks.push(administrator);
                checks.push(Check::test(
                    "sqlite_integrity",
                    storage.integrity,
                    "SQLite quick check passed.",
                    "Check SQLite integrity and recover from a verified backup if needed.",
                ));
                checks.push(Check::test(
                    "sqlite_foreign_keys",
                    storage.foreign_keys,
                    "SQLite foreign key check passed.",
                    "Check for missing referenced rows and recover from a verified backup if needed.",
                ));
            }
            Err(error) => checks.push(Check::new("storage", Status::Fail, error.to_string())),
        }
    }
    if let (Some(app), Some(preview)) = (&args.public_url, &args.preview_origin) {
        remote_checks(app, preview, &args, &mut checks).await;
    }
    match &args.backup {
        Some(path) => checks.push(match inspect_backup(path).await {
            Ok(()) => Check::new(
                "backup",
                Status::Pass,
                "Hosted SQLite snapshot passed integrity and foreign key checks.",
            ),
            Err(error) => Check::new("backup", Status::Fail, error.to_string()),
        }),
        None => checks.push(Check::new(
            "backup",
            Status::Warn,
            "Supply a SQLite snapshot with --backup to check it.",
        )),
    }
    let ok = checks.iter().all(|check| check.status != Status::Fail);
    if args.json {
        println!("{}", serde_json::json!({"ok": ok, "checks": checks}));
    } else {
        for check in checks {
            println!(
                "{}  {}  {}",
                check.status.label(),
                check.name,
                check.message
            );
        }
    }
    ensure!(ok, "hosted diagnostics failed");
    Ok(())
}

async fn remote_checks(app: &str, preview: &str, args: &Doctor, checks: &mut Vec<Check>) {
    let (app, preview) = match (https_origin(app), https_origin(preview)) {
        (Ok(app), Ok(preview)) if app.host() != preview.host() => (app, preview),
        _ => {
            checks.push(Check::new(
                "origins",
                Status::Fail,
                "Use two distinct HTTPS hosts without credentials, paths, queries or fragments.",
            ));
            return;
        }
    };
    if let Some(path) = &args.auth_config {
        match inspect_oidc(path, &app).await {
            Ok(callbacks) => {
                for callback in callbacks {
                    checks.push(Check::new(
                        "oidc_discovery",
                        Status::Pass,
                        format!("OIDC discovery passed. Callback URL {callback}"),
                    ));
                }
            }
            Err(error) => checks.push(Check::new(
                "oidc_discovery",
                Status::Fail,
                error.to_string(),
            )),
        }
    }
    let ca = std::env::var_os("SSL_CERT_FILE").map(PathBuf::from);
    let Ok(client) = secure_http(ca.as_deref()) else {
        checks.push(Check::new(
            "tls",
            Status::Fail,
            "Check SSL_CERT_FILE and its PEM certificates.",
        ));
        return;
    };
    let (app_ready, preview_ready, providers, isolated) = tokio::join!(
        readiness(&client, &app, "app"),
        readiness(&client, &preview, "preview"),
        app_session(&client, &app),
        preview_isolation(&client, &preview)
    );
    checks.push(app_ready.check("app_ready"));
    checks.push(preview_ready.check("preview_ready"));
    checks.push(version_check(&app_ready, &preview_ready));
    checks.push(Check::test(
        "app_session",
        providers,
        "The app host exposes an anonymous session with an OIDC provider.",
        "Preserve the app Host header and configure an OIDC provider.",
    ));
    checks.push(Check::test(
        "preview_isolation",
        isolated,
        "The preview host rejects the app session API.",
        "The preview host must reject app API requests with 404. Check Host forwarding.",
    ));
    if let Some(review) = args.review {
        checks.push(review_stream(&client, &app, review).await);
    }
}

enum Readiness {
    Verified(String),
    Legacy,
    Failed(&'static str),
}

impl Readiness {
    fn check(&self, name: &'static str) -> Check {
        match self {
            Self::Verified(_) => Check::new(name, Status::Pass, "Authenticated host is ready."),
            Self::Legacy => Check::new(
                name,
                Status::Warn,
                "Host returned the legacy readiness body. Upgrade Scena to verify its host role.",
            ),
            Self::Failed(message) => Check::new(name, Status::Fail, *message),
        }
    }
}

async fn readiness(client: &Client, origin: &Url, role: &str) -> Readiness {
    let Ok(response) = client.get(endpoint(origin, "/readyz")).send().await else {
        return Readiness::Failed("Check DNS, TLS and connectivity to /readyz.");
    };
    if response.status() != StatusCode::OK {
        return Readiness::Failed("Check Host forwarding, /readyz and the authenticated database.");
    }
    let headers = response.headers();
    let readiness = if [READY_MODE, READY_HOST_ROLE, READY_VERSION]
        .iter()
        .all(|name| !headers.contains_key(*name))
    {
        Readiness::Legacy
    } else {
        match (
            single_header(headers, READY_MODE),
            single_header(headers, READY_HOST_ROLE),
            single_header(headers, READY_VERSION),
        ) {
            (Some("authenticated"), Some(actual_role), Some(version))
                if actual_role == role && valid_version_header(version) =>
            {
                Readiness::Verified(version.to_owned())
            }
            _ => {
                return Readiness::Failed(
                    "Check Host forwarding and preserve Scena mode, host role and version headers.",
                );
            }
        }
    };
    if read_body(response, 16).await.as_deref() != Some(b"ready") {
        return Readiness::Failed("Check that /readyz reaches the authenticated Scena server.");
    }
    readiness
}

fn single_header<'a>(headers: &'a header::HeaderMap, name: &str) -> Option<&'a str> {
    let mut values = headers.get_all(name).iter();
    let first = values.next()?.to_str().ok()?;
    values.next().is_none().then_some(first)
}

fn valid_version_header(version: &str) -> bool {
    !version.is_empty()
        && version.len() <= 80
        && version
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b".+-".contains(&b))
}

fn version_check(app: &Readiness, preview: &Readiness) -> Check {
    let expected = env!("CARGO_PKG_VERSION");
    let mut mismatches = Vec::new();
    for (host, readiness) in [("app", app), ("preview", preview)] {
        if let Readiness::Verified(found) = readiness
            && found != expected
        {
            mismatches.push(format!("{host} reports {found}"));
        }
    }
    if !mismatches.is_empty() {
        let observed = mismatches.join(", ");
        return Check::new(
            "remote_version",
            Status::Fail,
            format!(
                "Doctor expects Scena {expected}. The {observed}. Use matching CLI and server versions."
            ),
        );
    }
    if matches!(
        (app, preview),
        (Readiness::Verified(_), Readiness::Verified(_))
    ) {
        Check::new(
            "remote_version",
            Status::Pass,
            format!("Both hosts report Scena {expected}."),
        )
    } else {
        Check::new(
            "remote_version",
            Status::Warn,
            "At least one host did not supply a verified server version.",
        )
    }
}

#[derive(Deserialize)]
struct AnonymousSession {
    authenticated: bool,
    providers: Vec<ProviderOption>,
}

#[derive(Deserialize)]
struct ProviderOption {
    id: String,
    login_url: String,
}

async fn app_session(client: &Client, app: &Url) -> bool {
    let Ok(response) = client.get(endpoint(app, "/api/auth/session")).send().await else {
        return false;
    };
    if response.status() != StatusCode::OK {
        return false;
    }
    let Some(body) = read_body(response, 32 * 1024).await else {
        return false;
    };
    let Ok(session) = serde_json::from_slice::<AnonymousSession>(&body) else {
        return false;
    };
    !session.authenticated
        && !session.providers.is_empty()
        && session.providers.iter().all(|provider| {
            !provider.id.is_empty() && provider.login_url == format!("/auth/login/{}", provider.id)
        })
}

async fn preview_isolation(client: &Client, preview: &Url) -> bool {
    matches!(
        client.get(endpoint(preview, "/api/auth/session")).send().await,
        Ok(response) if response.status() == StatusCode::NOT_FOUND
    )
}

async fn read_body(mut response: Response, limit: usize) -> Option<Vec<u8>> {
    let mut body = Vec::new();
    while let Some(chunk) = response.chunk().await.ok()? {
        if body.len().saturating_add(chunk.len()) > limit {
            return None;
        }
        body.extend_from_slice(&chunk);
    }
    Some(body)
}

fn endpoint(origin: &Url, path: &str) -> Url {
    let mut url = origin.clone();
    url.set_path(path);
    url
}

async fn review_stream(client: &Client, app: &Url, review: Uuid) -> Check {
    let credential = crate::owner::existing_profile()
        .and_then(|profile| crate::hosted_cli::read_credential(&profile, app.as_str()));
    let Ok(Some(token)) = credential else {
        return Check::new(
            "review_stream",
            Status::Fail,
            "Run scena auth login for this exact app origin in the current Scena profile.",
        );
    };
    Check::test(
        "review_stream",
        receive_review_event(client, app, review, &token).await,
        "Received a review refresh event from the app host.",
        "Check review access and the reverse proxy's SSE buffering and timeouts.",
    )
}

async fn receive_review_event(client: &Client, app: &Url, review: Uuid, token: &str) -> bool {
    let Ok(mut response) = client
        .get(endpoint(app, &format!("/api/reviews/{review}/events")))
        .header(header::ACCEPT, "text/event-stream")
        .bearer_auth(token)
        .send()
        .await
    else {
        return false;
    };
    if response.status() != StatusCode::OK
        || !single_header(response.headers(), "content-type").is_some_and(|content_type| {
            content_type
                .split(';')
                .next()
                .is_some_and(|mime| mime.trim().eq_ignore_ascii_case("text/event-stream"))
        })
    {
        return false;
    }
    let mut bytes = Vec::new();
    while let Ok(Some(chunk)) = response.chunk().await {
        if bytes.len().saturating_add(chunk.len()) > 8192 {
            return false;
        }
        bytes.extend_from_slice(&chunk);
        if has_refresh_event(&bytes) {
            return true;
        }
    }
    false
}

fn has_refresh_event(bytes: &[u8]) -> bool {
    let mut lines = bytes.split(|byte| *byte == b'\n').peekable();
    let mut event = b"message".as_slice();
    let mut refresh = false;
    while let Some(line) = lines.next() {
        if lines.peek().is_none() {
            break;
        }
        let line = line.strip_suffix(b"\r").unwrap_or(line);
        if line.is_empty() {
            if refresh && matches!(event, b"message" | b"access") {
                return true;
            }
            event = b"message";
            refresh = false;
        } else if let Some(value) = line.strip_prefix(b"event:") {
            event = value.strip_prefix(b" ").unwrap_or(value);
        } else if let Some(value) = line.strip_prefix(b"data:") {
            refresh = value.strip_prefix(b" ").unwrap_or(value) == b"refresh";
        }
    }
    false
}

#[cfg(test)]
mod tests;
