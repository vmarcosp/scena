<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/assets/scena-lockup-dark.svg">
    <img src="docs/brand/assets/scena-lockup-light.svg" alt="Scena" width="260">
  </picture>
</p>

<p align="center">
  Make and review portable HTML artifacts with your coding agent.
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#start-a-review">Try the example</a> ·
  <a href="docs/readme.md">Documentation</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

![The River Returns, an illustrated riverfront proposal open in Scena with a review comment on the floodable steps.](docs/examples/the-river-returns-review.webp)

Open a proposal, prototype, or dashboard in Scena and use it in the browser.
Select a passage or control, leave a comment, and give your agent the thread reference.
Scena refreshes the open review when the file changes.

Reviews run on your machine by default. The artifact stays a standalone HTML file
you can open in a browser, send to someone, or commit to Git.
Scena is experimental. Commands and storage formats may change.

## Install

Scena ships prebuilt binaries for Linux and macOS on x86-64 and ARM64.
Install the CLI and the agent skill together:

```sh
curl -fsSL https://raw.githubusercontent.com/vmarcosp/scena/main/install.sh | bash -s -- --with-skill
```

For the CLI alone:

```sh
curl -fsSL https://raw.githubusercontent.com/vmarcosp/scena/main/install.sh | bash
```

The binary goes in `~/.local/bin`. With `--with-skill`, the skill goes in
`~/.agents/skills/scena`. Add `~/.local/bin` to `PATH` if prompted.
See the [installation guide](docs/misc/howto-install.md) for platform requirements and skill options.

## Start a review

Open an HTML file you already have, or download the riverfront proposal above:

```sh
curl -fsSLO https://raw.githubusercontent.com/vmarcosp/scena/main/docs/examples/the-river-returns.html
scena open ./the-river-returns.html
```

Try the controls in the artifact. Choose **Comment** in the review toolbar
and select a target. Copy the thread reference and send it to your agent
with the change you want. Restart your agent after installing the Scena skill
so it can look up the thread.

Run `scena update` to update the CLI. The command restarts a running local
review server for the current profile. Reopen your reviews after the restart.

[Local reviews](docs/misc/howto-local-review.md) ·
[Hosted reviews](docs/misc/howto-hosted-review.md) ·
[MIT license](LICENSE)
