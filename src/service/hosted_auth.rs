mod oidc;

use crate::store::{
    Store,
    hosted_auth::{
        self, BROWSER_TTL, CredentialKind, HostedUser, LOGIN_TTL, Principal, random_token,
        valid_token,
    },
};
use anyhow::{Context, Result, ensure};
use axum::{
    Form, Json, Router,
    extract::{DefaultBodyLimit, OriginalUri, Path, Query, Request, State},
    http::{HeaderMap, HeaderValue, Method, StatusCode, header},
    middleware::{self, Next},
    response::{Html, IntoResponse, Redirect, Response},
    routing::{get, post},
};
use oidc::Provider;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use subtle::ConstantTimeEq;
use tokio::net::TcpListener;
use url::Url;

pub(crate) use oidc::secure_http;

const SESSION_COOKIE: &str = "__Host-scena-session";
const LOGIN_COOKIE: &str = "__Host-scena-login";
const CLI_COOKIE: &str = "__Host-scena-cli";
const CLI_CALLBACK_PATH: &str = "/auth/callback";
const CSRF_HEADER: &str = "x-scena-csrf";
const PREVIEW_CSP: &str = "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; media-src data:; connect-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'";

pub(crate) struct HostedAuth {
    pub(crate) store: Store,
    pub(crate) shutdown: tokio::sync::watch::Sender<bool>,
    pub(crate) app_origin: String,
    pub(crate) preview_origin: String,
    app_authority: String,
    preview_authority: String,
    shell_csp: HeaderValue,
    preview_csp: HeaderValue,
    providers: Vec<Provider>,
}

impl HostedAuth {
    pub(crate) async fn new(
        store: Store,
        public_url: &str,
        preview_url: &str,
        config: &std::path::Path,
    ) -> Result<Self> {
        let mut app = Self::build(store, public_url, preview_url, Vec::new())?;
        app.providers = Provider::load(config, &app.app_origin).await?;
        Ok(app)
    }

    fn build(
        store: Store,
        public_url: &str,
        preview_url: &str,
        providers: Vec<Provider>,
    ) -> Result<Self> {
        let app = https_origin(public_url)?;
        let preview = https_origin(preview_url)?;
        ensure!(
            app.host() != preview.host(),
            "authenticated app and preview origins require different hosts"
        );
        let app_origin = app.origin().ascii_serialization();
        let preview_origin = preview.origin().ascii_serialization();
        let shell_csp = format!("default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; frame-src {preview_origin}; base-uri 'none'; form-action 'self'; frame-ancestors 'none'").parse()?;
        let preview_csp = format!("{PREVIEW_CSP}; frame-ancestors {app_origin}").parse()?;
        Ok(Self {
            store,
            shutdown: tokio::sync::watch::channel(false).0,
            providers,
            shell_csp,
            preview_csp,
            app_authority: authority(&app),
            preview_authority: authority(&preview),
            app_origin,
            preview_origin,
        })
    }

    #[cfg(test)]
    pub(crate) fn test_app(store: Store, public_url: &str, preview_url: &str) -> Result<Arc<Self>> {
        Ok(Arc::new(Self::build(
            store,
            public_url,
            preview_url,
            Vec::new(),
        )?))
    }

    pub(crate) async fn authenticate(
        &self,
        headers: &HeaderMap,
    ) -> Result<Option<Principal>, sqlx::Error> {
        if headers.contains_key(header::AUTHORIZATION) {
            let token = header_value(headers, header::AUTHORIZATION.as_str())
                .and_then(|value| value.strip_prefix("Bearer "));
            if let Some(token) = token.filter(|_| cookie(headers, SESSION_COOKIE).is_none()) {
                return self.store.hosted_principal(token, false).await;
            }
            return Ok(None);
        }
        match cookie(headers, SESSION_COOKIE) {
            Some(token) => self.store.hosted_principal(token, true).await,
            None => Ok(None),
        }
    }

    pub(crate) fn verify_browser_write(&self, headers: &HeaderMap, principal: &Principal) -> bool {
        self.verify_browser_form(
            headers,
            principal,
            header_value(headers, CSRF_HEADER).unwrap_or(""),
        )
    }

    fn verify_browser_form(&self, headers: &HeaderMap, principal: &Principal, csrf: &str) -> bool {
        principal.kind == CredentialKind::Browser
            && self.same_origin(headers)
            && principal
                .csrf_token()
                .is_some_and(|expected| constant_eq(expected, csrf))
    }

    fn same_origin(&self, headers: &HeaderMap) -> bool {
        header_value(headers, header::ORIGIN.as_str()) == Some(self.app_origin.as_str())
    }

    fn provider(&self, id: &str) -> Option<&Provider> {
        self.providers.iter().find(|provider| provider.id == id)
    }
}

pub(crate) fn https_origin(raw: &str) -> Result<Url> {
    let url = Url::parse(raw).map_err(|_| anyhow::anyhow!("invalid hosted origin URL"))?;
    ensure!(
        url.scheme() == "https"
            && url.host().is_some()
            && url.username().is_empty()
            && url.password().is_none()
            && url.path() == "/"
            && url.query().is_none()
            && url.fragment().is_none(),
        "authenticated mode requires an HTTPS origin without credentials, path, query, or fragment"
    );
    Ok(url)
}

fn authority(url: &Url) -> String {
    let host = url.host().unwrap();
    match url.port() {
        Some(port) => format!("{host}:{port}"),
        None => host.to_string(),
    }
}

fn header_value<'a>(headers: &'a HeaderMap, name: &str) -> Option<&'a str> {
    let mut values = headers.get_all(name).iter();
    let value = values.next()?.to_str().ok()?;
    values.next().is_none().then_some(value)
}

fn cookie<'a>(headers: &'a HeaderMap, name: &str) -> Option<&'a str> {
    let mut values = headers
        .get_all(header::COOKIE)
        .iter()
        .filter_map(|line| line.to_str().ok())
        .flat_map(|line| line.split(';'))
        .filter_map(|part| part.trim().split_once('='))
        .filter_map(|(key, value)| (key == name).then_some(value));
    let value = values.next()?;
    (values.next().is_none() && valid_token(value)).then_some(value)
}

fn set_cookie(response: &mut Response, name: &str, value: &str, ttl: i64) {
    response.headers_mut().append(
        header::SET_COOKIE,
        format!("{name}={value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age={ttl}")
            .parse()
            .expect("validated cookie value"),
    );
}

fn constant_eq(expected: &str, actual: &str) -> bool {
    bool::from(expected.as_bytes().ct_eq(actual.as_bytes()))
}

pub async fn serve_authenticated(
    listen: &str,
    directory: &std::path::Path,
    public_url: &str,
    preview_origin: &str,
    config: &std::path::Path,
) -> Result<()> {
    let _lock = hosted_auth::lock_volume(directory, false)?;
    let store = Store::open_protected(directory).await?;
    store.init_access().await?;
    let app = Arc::new(HostedAuth::new(store, public_url, preview_origin, config).await?);
    let listener = TcpListener::bind(listen)
        .await
        .with_context(|| format!("binding authenticated listener on {listen}"))?;
    let mut terminate = tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())?;
    let private = super::hosted_access::router(app.clone());
    let shutdown = app.shutdown.clone();
    axum::serve(listener, protected_router(app, private))
        .with_graceful_shutdown(async move {
            tokio::select! {
                _ = tokio::signal::ctrl_c() => (),
                _ = terminate.recv() => (),
            }
            shutdown.send_replace(true);
        })
        .await?;
    Ok(())
}

pub(crate) fn protected_router(app: Arc<HostedAuth>, private: Router) -> Router {
    auth_router(app.clone())
        .merge(private)
        .layer(middleware::from_fn_with_state(app, admission))
}

pub(crate) fn auth_router(app: Arc<HostedAuth>) -> Router {
    Router::new()
        .route("/healthz", get(async || "ok"))
        .route("/assets/{name}", get(super::asset))
        .route("/", get(shell))
        .route("/reviews/{id}", get(shell))
        .route("/auth/login/{provider}", get(browser_start))
        .route("/auth/callback/{provider}", get(callback))
        .route(
            "/auth/bootstrap",
            get(bootstrap_page).post(bootstrap_submit),
        )
        .route("/auth/logout", post(browser_logout))
        .route("/auth/cli/{flow}", get(cli_page).post(cli_authorize))
        .route("/api/auth/session", get(session))
        .route("/api/auth/logout", post(logout))
        .route("/api/auth/cli/start", post(cli_start))
        .route("/api/auth/cli/exchange", post(cli_exchange))
        .layer(DefaultBodyLimit::max(4096))
        .with_state(app)
}

async fn admission(State(app): State<Arc<HostedAuth>>, request: Request, next: Next) -> Response {
    let (parts, body) = request.into_parts();
    let path = parts.uri.path();
    let host = header_value(&parts.headers, header::HOST.as_str());
    let matches = |authority: &str| {
        host.is_some_and(|host| host.eq_ignore_ascii_case(authority))
            && parts
                .uri
                .authority()
                .is_none_or(|value| value.as_str().eq_ignore_ascii_case(authority))
    };
    let csp = if parts.method == Method::GET && path == "/healthz" {
        &app.shell_csp
    } else if matches(&app.preview_authority) {
        if parts.method != Method::GET || !path.starts_with("/preview/") {
            return StatusCode::NOT_FOUND.into_response();
        }
        &app.preview_csp
    } else if matches(&app.app_authority) {
        if path.starts_with("/preview/") {
            return StatusCode::NOT_FOUND.into_response();
        }
        if !parts.method.is_safe() && !path.starts_with("/auth/") && !path.starts_with("/api/auth/")
        {
            match app.authenticate(&parts.headers).await {
                Ok(Some(principal))
                    if principal.kind == CredentialKind::Browser
                        && !app.verify_browser_write(&parts.headers, &principal) =>
                {
                    return StatusCode::FORBIDDEN.into_response();
                }
                Err(_) => return StatusCode::INTERNAL_SERVER_ERROR.into_response(),
                _ => {}
            }
        }
        &app.shell_csp
    } else {
        return StatusCode::FORBIDDEN.into_response();
    };
    let mut response = next.run(Request::from_parts(parts, body)).await;
    let headers = response.headers_mut();
    headers.insert(
        "x-content-type-options",
        HeaderValue::from_static("nosniff"),
    );
    headers.insert("referrer-policy", HeaderValue::from_static("no-referrer"));
    headers.insert("cache-control", HeaderValue::from_static("no-store"));
    headers
        .entry("content-security-policy")
        .or_insert_with(|| csp.clone());
    response
}

#[derive(Serialize)]
struct ProviderOption {
    id: String,
    label: String,
    login_url: String,
}

#[derive(Serialize)]
struct Session {
    authenticated: bool,
    providers: Vec<ProviderOption>,
    user: Option<HostedUser>,
    csrf_token: Option<String>,
    expires_at: Option<i64>,
    credential_id: Option<String>,
}

async fn session(
    State(app): State<Arc<HostedAuth>>,
    headers: HeaderMap,
) -> Result<Json<Session>, StatusCode> {
    let principal = app
        .authenticate(&headers)
        .await
        .map_err(internal)?
        .filter(|principal| principal.kind != CredentialKind::Automation);
    let user = match &principal {
        Some(principal) => Some(
            app.store
                .hosted_user(&principal.user_id)
                .await
                .map_err(internal)?,
        ),
        None => None,
    };
    let providers = app
        .providers
        .iter()
        .map(|provider| ProviderOption {
            id: provider.id.clone(),
            label: provider.label.clone(),
            login_url: format!("/auth/login/{}", provider.id),
        })
        .collect();
    Ok(Json(Session {
        authenticated: principal.is_some(),
        providers,
        user,
        csrf_token: principal
            .as_ref()
            .and_then(Principal::csrf_token)
            .map(str::to_owned),
        expires_at: principal.as_ref().map(|principal| principal.expires_at),
        credential_id: principal.map(|principal| principal.credential_id),
    }))
}

async fn shell(
    State(app): State<Arc<HostedAuth>>,
    OriginalUri(uri): OriginalUri,
    headers: HeaderMap,
) -> Result<Html<String>, StatusCode> {
    let principal = app.authenticate(&headers).await.map_err(internal)?;
    if let Some(principal) = principal.filter(|principal| principal.kind == CredentialKind::Browser)
    {
        let csrf = principal.csrf_token().unwrap_or_default();
        return Ok(page(
            &app,
            "Review sign-in",
            &format!(
                "<p>You are signed in.</p><p><a href=\"/auth/bootstrap\">Set up the instance administrator</a></p><form method=\"post\" action=\"/auth/logout\"><input type=\"hidden\" name=\"csrf\" value=\"{csrf}\"><button>Sign out</button></form>"
            ),
        ));
    }
    let return_to = safe_return(uri.path_and_query().map(|path| path.as_str()));
    Ok(login_page(&app, &return_to, "Sign in to Scena"))
}

fn page(app: &HostedAuth, title: &str, content: &str) -> Html<String> {
    Html(format!(
        "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><meta name=\"scena-access\" content=\"authenticated\"><meta name=\"scena-preview-origin\" content=\"{}\"><title>{title}</title></head><body><main><h1>{title}</h1>{content}</main></body></html>",
        app.preview_origin
    ))
}

fn escape(value: &str) -> String {
    value
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

fn safe_return(value: Option<&str>) -> String {
    let Some(value) = value else {
        return "/".into();
    };
    let path = value.split(['?', '#']).next().unwrap_or_default();
    if value.len() > 2048 || value.chars().any(char::is_control) || value.contains('\\') {
        return "/".into();
    }
    if path == "/"
        || path.strip_prefix("/reviews/").is_some_and(|id| {
            !id.is_empty()
                && id
                    .bytes()
                    .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-' || byte == b'_')
        })
    {
        return value.to_owned();
    }
    "/".into()
}

fn login_page(app: &HostedAuth, return_to: &str, title: &str) -> Html<String> {
    let options = app
        .providers
        .iter()
        .map(|provider| {
            let query = url::form_urlencoded::Serializer::new(String::new())
                .append_pair("return_to", return_to)
                .finish();
            format!(
                "<p><a href=\"/auth/login/{}?{}\">{}</a></p>",
                provider.id,
                escape(&query),
                escape(&provider.label)
            )
        })
        .collect::<String>();
    page(app, title, &options)
}

#[derive(Deserialize)]
struct ReturnPath {
    return_to: Option<String>,
}

async fn browser_start(
    State(app): State<Arc<HostedAuth>>,
    Path(provider): Path<String>,
    Query(path): Query<ReturnPath>,
) -> Result<Response, StatusCode> {
    start_login(
        &app,
        &provider,
        safe_return(path.return_to.as_deref()),
        None,
    )
    .await
}

async fn start_login(
    app: &HostedAuth,
    id: &str,
    return_to: String,
    cli_flow: Option<String>,
) -> Result<Response, StatusCode> {
    let provider = app.provider(id).ok_or(StatusCode::NOT_FOUND)?;
    let browser = random_token().map_err(internal)?;
    let (url, state, login) = provider.authorize(return_to, cli_flow).await;
    app.store
        .create_oidc_login(state.secret(), &browser, id, &login)
        .await
        .map_err(internal)?;
    let mut response = Redirect::to(url.as_str()).into_response();
    set_cookie(&mut response, LOGIN_COOKIE, &browser, LOGIN_TTL);
    Ok(response)
}

#[derive(Deserialize)]
struct ProviderCallback {
    state: Option<String>,
    code: Option<String>,
    error: Option<String>,
    iss: Option<String>,
}

async fn callback(
    State(app): State<Arc<HostedAuth>>,
    Path(id): Path<String>,
    Query(callback): Query<ProviderCallback>,
    headers: HeaderMap,
) -> Response {
    match finish_login(&app, &id, callback, &headers).await {
        Ok(mut response) => {
            set_cookie(&mut response, LOGIN_COOKIE, "", 0);
            response
        }
        Err((status, path)) => {
            let title = "Sign-in failed. Try again";
            let html = match path.as_deref() {
                Some(path) if path.starts_with("/auth/cli/") => page(
                    &app,
                    title,
                    &format!(
                        "<p><a href=\"{}\">Return to CLI sign-in</a></p>",
                        escape(path)
                    ),
                ),
                path => login_page(&app, path.unwrap_or("/"), title),
            };
            let mut response = (status, html).into_response();
            if path.is_some() {
                set_cookie(&mut response, LOGIN_COOKIE, "", 0);
            }
            response
        }
    }
}

async fn finish_login(
    app: &HostedAuth,
    id: &str,
    callback: ProviderCallback,
    headers: &HeaderMap,
) -> Result<Response, (StatusCode, Option<String>)> {
    let invalid = || (StatusCode::BAD_REQUEST, None);
    let provider = app.provider(id).ok_or_else(invalid)?;
    let state = callback
        .state
        .as_deref()
        .filter(|state| state.len() <= 256)
        .ok_or_else(invalid)?;
    let browser = cookie(headers, LOGIN_COOKIE).ok_or_else(invalid)?;
    let login = app
        .store
        .take_oidc_login(state, browser, id)
        .await
        .map_err(|_| (StatusCode::INTERNAL_SERVER_ERROR, None))?
        .ok_or_else(invalid)?;
    let return_to = login.return_to;
    let reject = || (StatusCode::BAD_REQUEST, Some(return_to.clone()));
    if callback.error.is_some() || !provider.accepts_response_issuer(callback.iss.as_deref()) {
        return Err(reject());
    }
    let code = callback
        .code
        .filter(|code| !code.is_empty() && code.len() <= 4096)
        .ok_or_else(reject)?;
    let identity = provider
        .identity(code, login.nonce, login.verifier)
        .await
        .map_err(|_| reject())?;
    let completion = app
        .store
        .complete_oidc_login(
            identity,
            login.cli_flow.as_deref(),
            cookie(headers, SESSION_COOKIE),
        )
        .await
        .map_err(|_| (StatusCode::INTERNAL_SERVER_ERROR, Some(return_to.clone())))?
        .ok_or_else(reject)?;
    if let Some((destination, code)) = completion.cli_redirect {
        let mut destination = loopback_callback(&destination).ok_or_else(reject)?;
        destination
            .query_pairs_mut()
            .append_pair("code", &code)
            .append_pair("flow", login.cli_flow.as_deref().unwrap());
        return Ok(Redirect::to(destination.as_str()).into_response());
    }
    let mut response = Redirect::to(&return_to).into_response();
    if let Some(token) = completion.browser_token {
        set_cookie(&mut response, SESSION_COOKIE, &token, BROWSER_TTL);
    }
    Ok(response)
}

fn internal<E>(_: E) -> StatusCode {
    StatusCode::INTERNAL_SERVER_ERROR
}

async fn logout(
    State(app): State<Arc<HostedAuth>>,
    headers: HeaderMap,
) -> Result<Response, StatusCode> {
    let principal = app
        .authenticate(&headers)
        .await
        .map_err(internal)?
        .ok_or(StatusCode::UNAUTHORIZED)?;
    if principal.kind == CredentialKind::Automation
        || (principal.kind == CredentialKind::Browser
            && !app.verify_browser_write(&headers, &principal))
        || (principal.kind == CredentialKind::Cli && headers.contains_key(header::ORIGIN))
    {
        return Err(StatusCode::FORBIDDEN);
    }
    app.store
        .revoke_credential(&principal.credential_id)
        .await
        .map_err(internal)?;
    let mut response = StatusCode::NO_CONTENT.into_response();
    if principal.kind == CredentialKind::Browser {
        set_cookie(&mut response, SESSION_COOKIE, "", 0);
    }
    Ok(response)
}

#[derive(Deserialize)]
struct CsrfForm {
    csrf: String,
}

async fn browser_logout(
    State(app): State<Arc<HostedAuth>>,
    headers: HeaderMap,
    Form(form): Form<CsrfForm>,
) -> Result<Response, StatusCode> {
    let principal = app
        .authenticate(&headers)
        .await
        .map_err(internal)?
        .ok_or(StatusCode::UNAUTHORIZED)?;
    if !app.verify_browser_form(&headers, &principal, &form.csrf) {
        return Err(StatusCode::FORBIDDEN);
    }
    app.store
        .revoke_credential(&principal.credential_id)
        .await
        .map_err(internal)?;
    let mut response = Redirect::to("/").into_response();
    set_cookie(&mut response, SESSION_COOKIE, "", 0);
    Ok(response)
}

async fn bootstrap_page(
    State(app): State<Arc<HostedAuth>>,
    headers: HeaderMap,
) -> Result<Html<String>, StatusCode> {
    let principal = app
        .authenticate(&headers)
        .await
        .map_err(internal)?
        .ok_or(StatusCode::UNAUTHORIZED)?;
    let csrf = principal.csrf_token().ok_or(StatusCode::FORBIDDEN)?;
    Ok(page(
        &app,
        "Set up the instance administrator",
        &format!(
            "<form method=\"post\"><input type=\"hidden\" name=\"csrf\" value=\"{csrf}\"><label>Bootstrap code <input type=\"password\" name=\"token\" required autocomplete=\"off\"></label><button>Confirm</button></form>"
        ),
    ))
}

#[derive(Deserialize)]
struct BootstrapForm {
    csrf: String,
    token: String,
}

async fn bootstrap_submit(
    State(app): State<Arc<HostedAuth>>,
    headers: HeaderMap,
    Form(form): Form<BootstrapForm>,
) -> Result<Html<String>, StatusCode> {
    let principal = app
        .authenticate(&headers)
        .await
        .map_err(internal)?
        .ok_or(StatusCode::UNAUTHORIZED)?;
    if !app.verify_browser_form(&headers, &principal, &form.csrf) {
        return Err(StatusCode::FORBIDDEN);
    }
    if !valid_token(&form.token)
        || !app
            .store
            .redeem_bootstrap(&principal, &form.token)
            .await
            .map_err(internal)?
    {
        return Err(StatusCode::BAD_REQUEST);
    }
    Ok(page(
        &app,
        "Administrator assigned",
        "<p><a href=\"/\">Return to Scena</a></p>",
    ))
}

pub(crate) fn loopback_callback(raw: &str) -> Option<Url> {
    let url = Url::parse(raw).ok()?;
    (url.scheme() == "http"
        && url.host_str() == Some("127.0.0.1")
        && url.port().is_some_and(|port| port > 0)
        && url.path() == CLI_CALLBACK_PATH
        && url.username().is_empty()
        && url.password().is_none()
        && url.query().is_none()
        && url.fragment().is_none()
        && url.as_str() == raw)
        .then_some(url)
}

#[derive(Deserialize)]
struct CliStart {
    callback: String,
    challenge: String,
}

#[derive(Serialize)]
struct CliStartResult {
    flow: String,
}

async fn cli_start(
    State(app): State<Arc<HostedAuth>>,
    headers: HeaderMap,
    Json(input): Json<CliStart>,
) -> Result<Json<CliStartResult>, StatusCode> {
    if headers.contains_key(header::ORIGIN)
        || !valid_token(&input.challenge)
        || loopback_callback(&input.callback).is_none()
    {
        return Err(StatusCode::BAD_REQUEST);
    }
    let flow = app
        .store
        .create_cli_login(&input.callback, &input.challenge)
        .await
        .map_err(internal)?;
    Ok(Json(CliStartResult { flow }))
}

async fn cli_page(
    State(app): State<Arc<HostedAuth>>,
    Path(flow): Path<String>,
) -> Result<Response, StatusCode> {
    if !valid_token(&flow) || !app.store.cli_login_pending(&flow).await.map_err(internal)? {
        return Err(StatusCode::NOT_FOUND);
    }
    let csrf = random_token().map_err(internal)?;
    let options = app
        .providers
        .iter()
        .map(|provider| {
            format!(
                "<p><button type=\"submit\" name=\"provider\" value=\"{}\">{}</button></p>",
                provider.id,
                escape(&provider.label)
            )
        })
        .collect::<String>();
    let mut response = page(&app, "Sign in to the Scena CLI", &format!("<p>Continue if you started this sign-in from your terminal.</p><form method=\"post\"><input type=\"hidden\" name=\"csrf\" value=\"{csrf}\">{options}</form>")).into_response();
    // Chromium applies form-action to the redirect after the CLI consent form.
    let form_origins = app
        .providers
        .iter()
        .map(|provider| provider.authorization_origin.as_str())
        .collect::<Vec<_>>()
        .join(" ");
    let policy = app.shell_csp.to_str().expect("shell CSP is ASCII").replace(
        "form-action 'self'",
        &format!("form-action 'self' {form_origins}"),
    );
    response.headers_mut().insert(
        "content-security-policy",
        policy.parse().expect("validated form origins"),
    );
    set_cookie(&mut response, CLI_COOKIE, &csrf, LOGIN_TTL);
    Ok(response)
}

#[derive(Deserialize)]
struct CliAuthForm {
    csrf: String,
    provider: String,
}

async fn cli_authorize(
    State(app): State<Arc<HostedAuth>>,
    Path(flow): Path<String>,
    headers: HeaderMap,
    Form(form): Form<CliAuthForm>,
) -> Result<Response, StatusCode> {
    if !app.same_origin(&headers)
        || !cookie(&headers, CLI_COOKIE).is_some_and(|expected| constant_eq(expected, &form.csrf))
    {
        return Err(StatusCode::FORBIDDEN);
    }
    if !valid_token(&flow) || !app.store.cli_login_pending(&flow).await.map_err(internal)? {
        return Err(StatusCode::NOT_FOUND);
    }
    let mut response = start_login(
        &app,
        &form.provider,
        format!("/auth/cli/{flow}"),
        Some(flow),
    )
    .await?;
    set_cookie(&mut response, CLI_COOKIE, "", 0);
    Ok(response)
}

#[derive(Deserialize)]
struct CliExchange {
    flow: String,
    code: String,
    verifier: String,
}

#[derive(Serialize)]
struct CliCredential {
    token: String,
}

async fn cli_exchange(
    State(app): State<Arc<HostedAuth>>,
    headers: HeaderMap,
    Json(input): Json<CliExchange>,
) -> Result<Json<CliCredential>, StatusCode> {
    if headers.contains_key(header::ORIGIN)
        || ![&input.flow, &input.code, &input.verifier]
            .into_iter()
            .all(|value| valid_token(value))
    {
        return Err(StatusCode::BAD_REQUEST);
    }
    let token = app
        .store
        .exchange_cli_login(&input.flow, &input.code, &input.verifier)
        .await
        .map_err(internal)?
        .ok_or(StatusCode::UNAUTHORIZED)?;
    Ok(Json(CliCredential { token }))
}
