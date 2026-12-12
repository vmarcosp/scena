# Architecture

Scena keeps your HTML separate from the review. You can open the file in a browser without Scena.

## Local reviews

Your editor or agent saves the file. Scena watches for changes, refreshes the preview, and stores threads in the [local profile](/docs/profiles/).

<!-- loop -->

## Published reviews

[Publishing](/docs/publishing/) sends a copy to the server. Publish again with the same review ID to keep the URL and conversation. Local threads stay on your machine.

<!-- hosted -->

The app handles access and comments. A sandboxed frame loads the artifact from a separate origin. See [self-hosting](/docs/self-hosting/) for the proxy settings.
