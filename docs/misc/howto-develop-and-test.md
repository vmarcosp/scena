# How to develop and test Scena

Use [`$scena-qa`](../../.agents/skills/scena-qa/SKILL.md) from the repository root to
generate an artifact and open its authorized HTTP review URL in Playwright MCP.
[`$scena`](../../.agents/skills/scena/SKILL.md) is already available as a project skill.
The installer uses the same skill with `--with-skill`. The `skills/scena` symlink also supports the Linux archive.

See [review storage](howto-local-review.md#review-storage) for profile contents.

QA puts artifacts, a private profile, and browser evidence under an ignored
`.qa/run.*` directory. Stop the owner with that profile before deleting the run.
Keep the run if you need to reopen the review or inspect its evidence. A new run
and a fresh browser context reset both Scena and browser state.

## Browser smoke test

Run all commands from the repository root. The test opens the built Scena binary's `file://`
launcher with a fresh profile. It checks browsing, posting a comment from Inspect,
and revealing its target.

```sh
npm --prefix web ci
npm --prefix web exec -- playwright install chromium
npm --prefix web run build
cargo build --locked --target-dir target
npm --prefix web run test:e2e
```

With Tailscale connected, also run `SCENA_TEST_TAILNET=1 npm --prefix web run test:e2e`.
The Tailscale test uses the host's private IP and opens separate author and reader sessions.

## Architecture and review mockups

Open [the architecture proposal](../architecture/index.html) or
[the visual studies](../architecture/visual/index.html) directly in your browser.

## Rust tests

Build the browser interface first, then run the CLI and service tests:

```sh
npm --prefix web ci
npm --prefix web run build
cargo test --locked
```
