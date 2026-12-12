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
  <a href="#start-a-review">Start a review</a> ·
  <a href="https://scena.marcos.id/">Website</a> ·
  <a href="https://scena.marcos.id/docs/">Documentation</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

Open a proposal, prototype, or dashboard in Scena and use it in the browser.
Select a passage or control, leave a comment, and give your agent the thread reference.
Scena refreshes the open review when the file changes.

![The River Returns example open in Scena, with the review toolbar visible](docs/assets/the-river-returns-review.webp)

Reviews run on your machine by default. The artifact stays a standalone HTML file
you can open in a browser, send to someone, or commit to Git.
To keep reviews online, [deploy a team instance](docs/misc/howto-self-host.md).
Scena is experimental. Commands and storage formats may change.

## Install

Scena ships prebuilt binaries for Linux and macOS on x86-64 and ARM64.
Install the CLI and the agent skill together.

```sh
curl -fsSL https://raw.githubusercontent.com/vmarcosp/scena/main/install.sh | bash -s -- --with-skill
```

To install the CLI on its own, run the installer without `--with-skill`.

```sh
curl -fsSL https://raw.githubusercontent.com/vmarcosp/scena/main/install.sh | bash
```

For [verified installs](docs/misc/howto-install.md#verify-the-release-workflow), add `--verify-provenance` with GitHub CLI installed and authenticated.

The binary goes in `~/.local/bin`. With `--with-skill`, the skill goes in
`~/.agents/skills/scena`. Add `~/.local/bin` to `PATH` if prompted.

If you manage skills with the Skills CLI, install `scena` there.

```sh
npx skills add vmarcosp/scena --skill scena
```

Restart your agent to load the skill.
[Platform requirements and skill options](docs/misc/howto-install.md)

## Start a review

Ask your coding agent “Use `$scena` to open a sample review on this computer.”
For your own HTML, give it the file path and say who needs to open the review.
The Scena skill gives the agent the commands to reach the first review. It can
also [install the CLI](docs/misc/howto-install.md) if you installed only the skill.

To choose where the review runs yourself, open the terminal wizard.

```sh
scena start
```

The wizard uses a built-in sample. Pass a path, such as
`scena start ./proposal.html`, to review a file. Choose this computer, a private LAN or VPN link, or a hosted
instance. A hosted instance keeps reviews online while your computer is off.

In the review, choose **Comment** and select a target. Copy the thread reference
and send it to your agent with the change you want. Use the bottom chevron to
expand the toolbar if it is collapsed.

Run `scena update` to update the CLI. The command restarts a running local
review server for the current profile. Reopen your reviews after the restart.

[Choose where to review](docs/misc/howto-start.md) ·
[Local reviews](docs/misc/howto-local-review.md) ·
[Deploy a team instance](docs/misc/howto-self-host.md) ·
[Repository documentation](docs/readme.md) ·
[MIT license](LICENSE)
