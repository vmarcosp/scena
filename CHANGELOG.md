# Changelog

## v0.3.0

- Run `scena threads list REVIEW_ID --json` to read every comment and reply in a local or hosted review. The list includes resolved threads and comments posted without **Send to agent**.
- Run `npx skills add vmarcosp/scena` to install the public Scena skill on its own. The QA and release skills stay in the repository for maintainers.

Run `scena update` to upgrade the binary. Reopen any active reviews after the server restarts.

## v0.2.0

- Reviews fill the viewport on desktop and mobile. Collapse the toolbar to a chevron centered along the bottom edge.
- Choose **Comment** to select a target. Choose it again or press Escape to return to the artifact controls.
- Use **Preview options** to change the controls theme or check the revision on any screen.
- Invoke the Scena skill with `--taste` to use the Paper visual style in an artifact.

Run `scena update` to upgrade. Reopen any active reviews after the server restarts.

## v0.1.1

- Desktop reviews give the artifact the full viewport. Browse, Comment, and Threads float at the bottom.
- The Inbox and conversations float over the artifact. Opening them keeps the artifact's size and scroll position.
- Preview options holds the review theme and the current revision on desktop.

## v0.1.0

First public release of Scena. Download the CLI for Linux or macOS on x86-64 or ARM64.

- Open a local HTML artifact and review it in the browser. The preview refreshes when you save.
- Comment on an element or text passage. Give your coding agent the thread reference so it can read the feedback.
- Reopen reviews and resolve threads. Your HTML file stays portable outside Scena.
- Invite a guest to review over a tunnel, or publish to a Scena server on a private network.
- Install the optional Scena skill to get interactive and document HTML starters.
