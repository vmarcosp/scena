use super::*;
use openidconnect::{
    AccessToken, AuthUrl, EmptyAdditionalProviderMetadata, EmptyExtraTokenFields, JsonWebKeySetUrl,
    ResponseTypes, TokenUrl,
    core::{
        CoreIdToken, CoreIdTokenClaims, CoreIdTokenFields, CoreResponseType,
        CoreSubjectIdentifierType, CoreTokenType,
    },
};
use serde_json::{Value, json};
use std::time::{SystemTime, UNIX_EPOCH};

const ISSUER: &str = "https://issuer.example.test";
const SECRET: &str = "scena-oidc-test-secret-only";

fn provider() -> Provider {
    let issuer = IssuerUrl::new(ISSUER.to_owned()).unwrap();
    let metadata = CoreProviderMetadata::new(
        issuer.clone(),
        AuthUrl::new(format!("{ISSUER}/authorize")).unwrap(),
        JsonWebKeySetUrl::new(format!("{ISSUER}/keys")).unwrap(),
        vec![ResponseTypes::new(vec![CoreResponseType::Code])],
        vec![CoreSubjectIdentifierType::Public],
        vec![CoreJwsSigningAlgorithm::HmacSha256],
        EmptyAdditionalProviderMetadata {},
    )
    .set_token_endpoint(Some(TokenUrl::new(format!("{ISSUER}/token")).unwrap()));
    Provider {
        id: "fixture".to_owned(),
        label: "Local test".to_owned(),
        issuer,
        client_id: ClientId::new("scena".to_owned()),
        secret: ClientSecret::new(SECRET.to_owned()),
        redirect: RedirectUrl::new("https://app.example.test/auth/callback/fixture".to_owned())
            .unwrap(),
        keys: RwLock::new(ProviderKeys {
            metadata,
            fetched_at: Instant::now(),
            attempted_at: None,
        }),
        auth_type: AuthType::BasicAuth,
        http: ProviderHttp(secure_http(None).unwrap()),
    }
}

fn token(claims: Value, key: &str, access: &str) -> CoreTokenResponse {
    let claims = serde_json::from_value::<CoreIdTokenClaims>(claims).unwrap();
    let id_token = CoreIdToken::new(
        claims,
        &CoreHmacKey::new(key.as_bytes()),
        CoreJwsSigningAlgorithm::HmacSha256,
        Some(&AccessToken::new("fixture-access-token".to_owned())),
        None,
    )
    .unwrap();
    CoreTokenResponse::new(
        AccessToken::new(access.to_owned()),
        CoreTokenType::Bearer,
        CoreIdTokenFields::new(Some(id_token), EmptyExtraTokenFields {}),
    )
}

#[test]
fn verifies_signed_claims_and_binds_only_verified_email() {
    let provider = provider();
    let client = provider.client(provider.keys.try_read().unwrap().metadata.clone());
    let nonce = Nonce::new("fixture-nonce".to_owned());
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_secs();
    let valid = json!({
        "iss": ISSUER, "sub": "stable-subject", "aud": "scena", "azp": "scena", "exp": now + 300,
        "iat": now, "nonce": "fixture-nonce", "email": "reviewer@example.test", "email_verified": true,
        "name": "Fixture User",
    });
    let access = "fixture-access-token";
    let identity = provider
        .verify_token(&client, &token(valid.clone(), SECRET, access), &nonce)
        .unwrap();
    assert_eq!(identity.issuer, ISSUER);
    assert_eq!(identity.subject, "stable-subject");
    assert_eq!(identity.email.as_deref(), Some("reviewer@example.test"));
    assert_eq!(identity.display_name, "Fixture User");

    let mut unverified = valid.clone();
    unverified["email_verified"] = json!(false);
    assert!(
        provider
            .verify_token(&client, &token(unverified, SECRET, access), &nonce)
            .unwrap()
            .email
            .is_none()
    );
    for (field, value) in [
        ("iss", json!("https://other.example.test")),
        ("aud", json!("another-client")),
        ("aud", json!(["scena", "other-client"])),
        ("azp", json!("another-client")),
        ("exp", json!(now - 20)),
        ("nonce", json!("substituted-nonce")),
    ] {
        let mut changed = valid.clone();
        changed[field] = value;
        assert!(
            provider
                .verify_token(&client, &token(changed, SECRET, access), &nonce)
                .is_err(),
            "accepted invalid {field}"
        );
    }
    assert!(
        provider
            .verify_token(&client, &token(valid.clone(), "wrong-key", access), &nonce)
            .is_err()
    );
    assert!(
        provider
            .verify_token(&client, &token(valid, SECRET, "wrong-access-token"), &nonce)
            .is_err()
    );
}

#[tokio::test]
async fn cli_consent_ends_the_form_navigation_before_sso_redirects() {
    use super::super::{HostedAuth, start_login};
    use crate::store::{Store, hosted_auth};
    let dir = tempfile::tempdir().unwrap();
    hosted_auth::init(dir.path()).await.unwrap();
    let app = HostedAuth::build(
        Store::open_protected(dir.path()).await.unwrap(),
        "https://app.example.test",
        "https://preview.example.test",
        vec![provider()],
    )
    .unwrap();
    let cli = start_login(&app, "fixture", "/".into(), Some("flow".into()))
        .await
        .ok()
        .unwrap();
    assert_eq!(cli.status(), 200);
    assert!(
        cli.headers()["refresh"]
            .to_str()
            .unwrap()
            .starts_with("0; url=https://issuer.example.test/authorize?")
    );
    assert!(!cli.headers().contains_key("location"));
    let browser = start_login(&app, "fixture", "/".into(), None)
        .await
        .ok()
        .unwrap();
    assert_eq!(browser.status(), 303);
    assert!(browser.headers().contains_key("location"));
}
