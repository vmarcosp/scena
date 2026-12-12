# Test hosted login

Run this in a disposable authenticated instance with a generic OIDC issuer
and local test users. This is the first login acceptance run in
[Forge 2](howto-deliver-authenticated-self-hosting.md). Use the same
authorization-code callback, token verification, and session storage as a
Google-configured instance. Forge 2 adds the fixture setup and the commands
that launch it. Use distinct app and preview origins.

## Internal login cases

| Case | Expected result |
| --- | --- |
| Fresh browser opens a private review link | One configured provider button is shown. The original relative review URL survives the OIDC round trip. The unauthenticated response contains no review data. |
| Approved local account signs in | The server records the configured issuer and subject. Reload sees the same session. Unfinished artifact routes deny access in Forge 2. The UI opens authorized content as of Forge 4. |
| Another verified user signs in | The server establishes a separate session. Membership and artifact grants follow the authorization policy. |
| Wrong password or cancelled consent at the issuer | The browser remains signed out and can retry. |
| Expired or reused login transaction, mismatched state or invalid token | The callback fails without creating or extending a session. |
| Logout and replay against a protected route | The server refuses the old session. Another user in a separate browser context stays signed in. |
| CLI opens the browser and completes sign-in | The saved credential is scoped to that instance. Logout or operator revocation denies further authenticated commands. |

Add approved and denied browser/API paths to the above matrix with Forge 3
and 4. Revoke an active user's grant and check the preview, stream and CLI
together. Verify the configured Google callback and login during Forge 5.

## Prototype baseline

Chromium and Playwright MCP verified the approved prototype at 390 × 844 and
1440 × 940. The mobile flow used the keyboard to open the sign-in button,
checked the denied view and reload, sent a request, and signed out. The
desktop flow signed in again, approved the request from a second tab, then
reloaded and removed access while the original tab was still open.
The browser removed the protected preview after removal.

The prototype signs in a fixture user and stores requests and grants in the
browser. These results cover the interface. The real issuer and server
session cases above are release evidence from the implementation.
