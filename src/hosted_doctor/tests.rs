use super::*;
use axum::{
    Router,
    http::HeaderMap,
    response::{IntoResponse, Redirect},
    routing::get,
};
use std::sync::{
    Arc,
    atomic::{AtomicBool, Ordering},
};

async fn serve(router: Router) -> (Url, tokio::task::JoinHandle<()>) {
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let origin = Url::parse(&format!("http://{}", listener.local_addr().unwrap())).unwrap();
    (
        origin,
        tokio::spawn(async move {
            axum::serve(listener, router).await.unwrap();
        }),
    )
}

#[tokio::test]
async fn validates_readiness_role_version_body_and_legacy_response() {
    secure_http(None).unwrap();
    let client = Client::builder().no_proxy().build().unwrap();
    let responses = [
        (
            "app",
            Some("app"),
            Some(env!("CARGO_PKG_VERSION")),
            "ready",
            Status::Pass,
        ),
        ("legacy", None, None, "ready", Status::Warn),
        (
            "wrong_role",
            Some("preview"),
            Some(env!("CARGO_PKG_VERSION")),
            "ready",
            Status::Fail,
        ),
        ("partial", Some("app"), None, "ready", Status::Fail),
        (
            "wrong_body",
            Some("app"),
            Some(env!("CARGO_PKG_VERSION")),
            "<html>",
            Status::Fail,
        ),
        (
            "different_version",
            Some("app"),
            Some("9.9.9"),
            "ready",
            Status::Pass,
        ),
    ];
    for (name, role, version, body, status) in responses {
        let router = Router::new().route(
            "/readyz",
            get(move || async move {
                let mut response = body.into_response();
                let headers = response.headers_mut();
                if let Some(role) = role {
                    headers.insert(READY_MODE, "authenticated".parse().unwrap());
                    headers.insert(READY_HOST_ROLE, role.parse().unwrap());
                }
                if let Some(version) = version {
                    headers.insert(READY_VERSION, version.parse().unwrap());
                }
                response
            }),
        );
        let (origin, server) = serve(router).await;
        let app = readiness(&client, &origin, "app", "authenticated").await;
        server.abort();
        assert!(app.check("app_ready").status == status, "{name}");
        let preview = Readiness::Verified(env!("CARGO_PKG_VERSION").to_owned());
        if name == "different_version" {
            assert!(version_check(&app, &preview).status == Status::Fail);
        }
    }
}

#[tokio::test]
async fn authenticates_only_the_app_event_request_and_does_not_follow_redirects() {
    let review = Uuid::new_v4();
    let path = format!("/api/reviews/{review}/events");
    let redirected = Arc::new(AtomicBool::new(false));
    let saw_redirect = redirected.clone();
    let (elsewhere, elsewhere_server) = serve(Router::new().route(
        "/redirect",
        get(move || async move {
            saw_redirect.store(true, Ordering::Relaxed);
            "unexpected"
        }),
    ))
    .await;
    let location = endpoint(&elsewhere, "/redirect").to_string();
    let (app, app_server) = serve(Router::new().route(
        &path,
        get(move |headers: HeaderMap| async move {
            match headers
                .get(header::AUTHORIZATION)
                .and_then(|raw| raw.to_str().ok())
            {
                Some("Bearer accepted") => (
                    [(header::CONTENT_TYPE, "text/event-stream")],
                    axum::body::Body::from_stream(
                        futures_util::stream::iter([
                            Ok::<_, std::io::Error>(": keepalive\r\n\r\ndata: ref"),
                            Ok("resh\r\n\r\n"),
                        ])
                        .chain(futures_util::stream::pending::<Result<&str, std::io::Error>>()),
                    ),
                )
                    .into_response(),
                Some("Bearer redirected") => Redirect::temporary(&location).into_response(),
                _ => StatusCode::UNAUTHORIZED.into_response(),
            }
        }),
    ))
    .await;
    use futures_util::StreamExt;
    secure_http(None).unwrap();
    let client = Client::builder()
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(std::time::Duration::from_secs(2))
        .build()
        .unwrap();
    assert!(receive_review_event(&client, &app, review, "accepted").await);
    assert!(!receive_review_event(&client, &app, review, "denied").await);
    assert!(!receive_review_event(&client, &app, review, "redirected").await);
    assert!(!redirected.load(Ordering::Relaxed));
    app_server.abort();
    elsewhere_server.abort();
}

#[test]
fn requires_a_complete_refresh_from_an_active_stream() {
    assert!(!has_refresh_event(b"data: refresh"));
    assert!(!has_refresh_event(b"data: refresh\n"));
    assert!(!has_refresh_event(b"event: revoked\ndata: refresh\n\n"));
    assert!(!has_refresh_event(b": comment\n\n"));
    assert!(has_refresh_event(b"data: refresh\n\n"));
    assert!(has_refresh_event(b"event: access\r\ndata: refresh\r\n\r\n"));
}

#[tokio::test]
async fn private_doctor_requires_both_host_roles_and_preview_isolation() {
    fn router(role: &'static str, reviews: StatusCode) -> Router {
        Router::new()
            .route(
                "/readyz",
                get(move || async move {
                    (
                        [
                            (READY_MODE, "private"),
                            (READY_HOST_ROLE, role),
                            (READY_VERSION, env!("CARGO_PKG_VERSION")),
                        ],
                        "ready",
                    )
                }),
            )
            .route("/api/reviews", get(move || async move { reviews }))
    }
    let (app, app_server) = serve(router("app", StatusCode::OK)).await;
    let (preview, preview_server) = serve(router("preview", StatusCode::NOT_FOUND)).await;
    let (leaky, leaky_server) = serve(router("preview", StatusCode::OK)).await;
    let app = app.port().unwrap();
    let preview = preview.port().unwrap();
    for (first, second, expected) in [
        (app, preview, vec![]),
        (
            preview,
            app,
            vec!["app_ready", "preview_ready", "preview_isolation"],
        ),
        (app, leaky.port().unwrap(), vec!["preview_isolation"]),
        (app, app, vec!["origins"]),
    ] {
        let mut checks = Vec::new();
        private_checks(std::net::Ipv4Addr::LOCALHOST, first, second, &mut checks).await;
        let failures: Vec<_> = checks
            .iter()
            .filter(|c| c.status == Status::Fail)
            .map(|c| c.name)
            .collect();
        assert_eq!(failures, expected);
    }
    app_server.abort();
    preview_server.abort();
    leaky_server.abort();
}
