---
name: scena-qa
description: Test Scena review flows in a real browser. Use for reproducing a UI bug, checking a fix, or validating a new review flow with a generated HTML artifact.
metadata:
  internal: "true"
---

# Scena QA

## Start a run

Use only Playwright MCP for browser checks. If the tools are unavailable, stop
and tell the user that QA is blocked. If MCP cannot open the review or run a
check, stop the browser run, clean up, and report the error and unverified steps.

Run from the repository root. Build the web assets and the local binary once,
then rebuild after changes to either part. Use the checkout's binary for the test.

```sh
npm --prefix web ci
npm --prefix web run build
cargo build --locked --target-dir target

mkdir -p .qa
qa_run=$(mktemp -d "$PWD/.qa/run.XXXXXXXX")
mkdir -m 700 "$qa_run/profile"
mkdir "$qa_run/artifacts" "$qa_run/evidence"
export SCENA_PROFILE="$qa_run/profile"
export PATH="$PWD/target/debug:$PATH"
```

Tool calls can start fresh shells. Keep the absolute run path and pass the same
`SCENA_PROFILE` on every Scena command. Parallel runs need separate profiles and
artifact copies. If you rebuild, stop the old owner with that run's profile
before reopening, so the test uses the new binary.

Generate a standalone HTML artifact using [the Scena skill](../scena/SKILL.md)
and put it in `artifacts/`. Pick content and interactions that exercise the
requested flow. For a quick baseline, copy `tests/fixtures/proposal.html`.

```sh
cp tests/fixtures/proposal.html "$qa_run/artifacts/proposal.html"
SCENA_PROFILE="$qa_run/profile" ./target/debug/scena open "$qa_run/artifacts/proposal.html" --no-browser
```

## Test in the browser

Follow [Open the served review in a browser tool](../../../docs/misc/howto-preview-in-browser-tools.md).
Use Playwright MCP `browser_tabs` with `action: "new"` and a unique `isolatedContext` for this run.
Wait for the preview status to show **Ready** before interacting.

Use page snapshots to find controls and click, type, or select text as a
reviewer would. Check the visible result after each step. Use the review shell
to post and reveal comments.
For live revision checks, save an edit to the source HTML and watch the UI
update. For a first-use or persistence check, distinguish a fresh browser
context from reopening in the same context.

## Investigate and rerun

Record the artifact path, review or thread ID, steps, expected and actual result,
and browser or viewport details relevant to the case in `evidence/`. Save a
screenshot, console errors, or failed requests when they help explain the result.
Keep the launcher and any owner credentials out of reports.

For a requested fix, reproduce the failure, inspect the evidence, make the edit,
and replay the same steps. Use a fresh profile and browser context when the
result depends on first-use state. Report which flows passed and which remain open.

## Finish or reset

Close the run's browser tabs and stop its owner with
`SCENA_PROFILE="$qa_run/profile" "$PWD/target/debug/scena" stop`. Stop keeps the
database and launchers for investigation. Keep the run if someone needs that
evidence. To discard it, remove only that run's directory under `.qa/` after its
owner has stopped. Start another run for a clean profile and browser context.
