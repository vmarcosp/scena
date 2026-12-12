use std::process::Command;

fn hosted() -> Command {
    let mut cli = Command::new(env!("CARGO_BIN_EXE_scena"));
    cli.arg("hosted");
    cli
}

#[test]
fn doctor_reports_bootstrap_without_creating_or_changing_storage() {
    let root = tempfile::tempdir().unwrap();
    let dir = root.path().join("data");
    let doctor = || {
        hosted()
            .args(["doctor", "--json", "--data-dir"])
            .arg(&dir)
            .output()
            .unwrap()
    };
    let missing = doctor();
    assert!(!missing.status.success());
    assert_eq!(
        serde_json::from_slice::<serde_json::Value>(&missing.stdout).unwrap()["ok"],
        false
    );
    assert!(!dir.exists());
    for _ in 0..2 {
        assert!(
            hosted()
                .args(["init", "--data-dir"])
                .arg(&dir)
                .status()
                .unwrap()
                .success()
        );
    }
    let database = dir.join("reviews.sqlite3");
    let before = std::fs::read(&database).unwrap();
    let result = doctor();
    assert!(result.status.success());
    let json: serde_json::Value = serde_json::from_slice(&result.stdout).unwrap();
    assert_eq!(json["ok"], true);
    assert_eq!(json["checks"][1]["status"], "warn");
    assert_eq!(std::fs::read(database).unwrap(), before);
}

#[test]
fn diagnostics_require_a_complete_pair_of_distinct_https_hosts() {
    for args in [
        vec![],
        vec!["--public-url", "https://one.test"],
        vec!["--preview-origin", "https://two.test"],
        vec![
            "--public-url",
            "https://one.test",
            "--preview-origin",
            "https://one.test:9443",
        ],
        vec![
            "--public-url",
            "http://one.test",
            "--preview-origin",
            "https://two.test",
        ],
    ] {
        assert!(
            !hosted()
                .arg("doctor")
                .args(args)
                .output()
                .unwrap()
                .status
                .success()
        );
    }
}

#[test]
fn json_includes_configuration_failures_and_keeps_local_results() {
    let root = tempfile::tempdir().unwrap();
    for (preview, name) in [("https://one.test", "origins"), ("https://two.test", "tls")] {
        let output = hosted()
            .args([
                "doctor",
                "--json",
                "--public-url",
                "https://one.test",
                "--preview-origin",
                preview,
                "--data-dir",
            ])
            .arg(root.path())
            .env("SSL_CERT_FILE", root.path().join("missing.pem"))
            .output()
            .unwrap();
        assert!(!output.status.success());
        let json: serde_json::Value = serde_json::from_slice(&output.stdout).unwrap();
        assert_eq!(json["ok"], false);
        assert_eq!(json["checks"][0]["name"], "storage");
        assert_eq!(json["checks"][1]["name"], name);
        assert_eq!(json["checks"][1]["status"], "fail");
    }
}

#[test]
fn first_review_requires_one_explicit_destination() {
    for args in [
        vec![],
        vec!["--json"],
        vec![
            "--create-organization",
            "Example",
            "--organization",
            "6d74b6b5-70f7-46c1-9a16-364cad23f997",
        ],
    ] {
        let out = hosted()
            .arg("first-review")
            .args(args)
            .env_remove("SCENA_REMOTE")
            .output()
            .unwrap();
        assert_eq!(out.status.code(), Some(2));
    }
}
