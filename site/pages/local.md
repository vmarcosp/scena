# Local-first reviews

Keep the working HTML in your project. Scena runs the review on your machine and stores the conversation in your local profile.

## Open your project

```sh
scena open ./index.html
```

Try a control in the browser, then save a change in your editor. Scena refreshes the preview in place. Use **Comment** to mark the part you want to change.

<!-- loop -->

## What stays on your machine

The HTML contains the artifact itself. Scena keeps review data, including revisions and comments, in [your profile](/docs/profiles/). A teammate who opens a copy of the HTML sees the artifact without the review history.

You can use a self-contained artifact offline. Your coding agent may still need a network connection. Check what your agent sends to its provider before sharing private material.

## Continue a review

```sh
scena list
scena open --review REVIEW_ID
```

Replace `REVIEW_ID` with the ID from the list. Use the same profile you started with. If you set `SCENA_REMOTE` for a hosted instance, run `unset SCENA_REMOTE` before working locally.

## Invite someone

[Share a temporary link](/docs/sharing/) while the review is running, or [publish the HTML](/docs/publishing/) to an instance you run. Publishing starts a hosted conversation. Local comments stay in your profile.

## Run without a desktop

Use `scena open ./index.html --no-browser` to print the review information without launching a browser. The HTTP review link opens a read-only view. Keep the private launcher on the owner's machine. For another device, use [the sharing guide](/docs/sharing/).
