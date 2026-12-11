---
name: Scena Amber
description: The Amber design for the Scena review interface.
colors:
  frame: "#0b0a09"
  panel: "#12110f"
  field: "#0b0a08"
  border: "#3d372c"
  field-border: "#706459"
  focus: "#e0ce8f"
  text: "#faf9fc"
  muted: "#c0b9aa"
  action: "#f3f2f4"
  on-action: "#161619"
  hover: "#27231b"
  active: "#302a21"
  pressed: "#40372a"
  disabled: "#a39a89"
  disabled-action: "#b5b5ba"
  on-disabled-action: "#47474b"
  avatar: "#302a21"
  avatar-alt: "#352d1e"
  accent: "#e0ce8f"
  outline: "#a98a39"
  accent-ink: "#29230f"
  selection-fill: "#e0ce8f24"
  scrim: "#08080b77"
typography:
  body:
    fontFamily: "Instrument Sans, system-ui, sans-serif"
    fontSize: "1rem"
    lineHeight: 1.4
  control:
    fontFamily: "Instrument Sans, system-ui, sans-serif"
    fontSize: "0.8125rem"
    lineHeight: 1.42
  conversation:
    fontFamily: "Instrument Sans, system-ui, sans-serif"
    fontSize: "0.875rem"
    lineHeight: 1.43
  excerpt:
    fontFamily: "Instrument Sans, system-ui, sans-serif"
    fontSize: "0.75rem"
    lineHeight: 1.35
  quote:
    fontFamily: "Instrument Sans, system-ui, sans-serif"
    fontSize: "0.8rem"
  tooltip:
    fontFamily: "Instrument Sans, system-ui, sans-serif"
    fontSize: "0.75rem"
    lineHeight: 1.25
  metadata:
    fontFamily: "Instrument Sans, system-ui, sans-serif"
    fontSize: "0.6875rem"
rounded:
  control: "3px"
  surface: "5px"
  phone-drawer: "8px"
spacing:
  control-gap: "2px"
  toolbar-gap: "6px"
  drawer-padding: "11px"
components:
  button:
    textColor: "{colors.action}"
    rounded: "{rounded.control}"
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "{colors.on-action}"
    rounded: "{rounded.control}"
  comment-field:
    backgroundColor: "{colors.field}"
    rounded: "{rounded.control}"
  review-toolbar:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.surface}"
  thread-panel:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.surface}"
---

# Design System: Scena Amber

## Overview

Amber styles the review controls. The artifact fills the viewport and controls its own type, colors, layout, and color scheme.

The [Scena brandbook](docs/brand/readme.md) defines the signature, brand palette, and typography for branded materials.

Use the toolbar to inspect the artifact or open the Inbox. Pins and Inbox rows open the same conversation. [Decision](docs/architecture/adr/0007-neutral-inbox-review-interface.md) · [Review behavior](docs/product/review-ui.md)

## Colors

Use warm black for the frame and panels. Keep primary actions near-white. Use amber for focus, Inspect outlines, labels, and active pins. The Inspect fill uses 14% opacity. Pair the outer stroke with a dark inset stroke for light and dark artifacts.

## Typography

Use the bundled Instrument Sans for the shell. Set the toolbar, composer fields, submit buttons, and messages at 14 px. Use 12 px for Inbox excerpts and smaller text for timestamps and pin numbers.

## Layout

Center the toolbar against the bottom edge of the viewport in both states. On desktop, open the drawer above it. On phones, open a modal drawer at 80% of the visible viewport with an option to expand it.

Leave room for safe-area insets. When the software keyboard opens, use the available viewport and let the drawer scroll to reach the submit action.

## Elevation & Depth

Use a warm gradient near the top edge of the toolbar and drawer. Keep the rest of each surface close to black. Give the floating panels a short shadow. Keep the phone drawer over a dim backdrop with a 4 px blur. The display name dialog uses a 5 px blur.

## Shapes

Use 3 px corners for controls, fields, labels, and pins. Use 5 px for the preview and floating panels. Round the top corners of the phone drawer to 8 px. Keep action targets at least 44 × 44 CSS px.

## Components

### Floating review controls

- The collapsed toolbar shows a small chevron centered against the bottom edge of the viewport. The face is 21 px tall inside a 48 × 44 px target. The chevron remains the rightmost control in the expanded bar. Give every icon button an accessible name and a visible focus state. Show its tooltip on fine-pointer hover and keyboard focus. Fade the tooltip over 140 ms.
- **Inspect** toggles between picking a target and using the artifact normally. Hover shows the best available target, its label, and a translucent fill. When the target changes, the highlight moves to the new box over 230 ms. Scroll, resize, and locked selections use the measured box immediately. Click, tap, or activate a focusable target to open the comment draft. Prefer a named control or meaningful text or region over a decorative child.
- In Inspect, keep native drag selection on a precise pointer. On touch, try the native selection handles and provide **Pick text** as a fallback. Show **Comment** with a speech bubble and plus icon beside a selected passage. Preserve normal activation outside Inspect.
- **Threads** opens the Inbox and shows the number of open threads. Keep the toolbar anchored as the desktop drawer opens above it. Move keyboard focus back to a visible control when a surface closes.

### Inbox and pins

Show open threads as numbered pins where their targets are visible. Keep pins clear of the toolbar and drawer. The Inbox provides search, Open and Resolved filters, and a stable way to reach a thread whose pin is off-screen. Close the drawer to read the artifact with pins still visible.

Open the conversation on its messages. Show the source quote when it adds context. Label author and agent messages. Keep the reply composer at the bottom. Stack the field and **Post reply** button. Keep the button in the same position when disabled. Align it to the right on desktop and use the full width on phones. Put **Resolve** or **Reopen** in the conversation header and offer Undo. Put **Show on artifact** and **Copy reference** in the overflow menu. Reveal the target with the drawer closed and offer **Back to thread**.

### Display name

On first use, offer an optional display name. Open the same dialog from **Preview options**. Keep focus in the dialog while open and return it to the toolbar on close. Leave the touch keyboard closed until the reviewer taps the field.

### Motion

Use 180 ms for control feedback and a 70 ms press. Expand the toolbar over 220 ms and collapse it over 140 ms. Fade its controls as the width changes. Fade in the desktop drawer. Raise the phone drawer 22 px as it fades in. When the reviewer opens a thread or returns to the Inbox, fade in the new content over 160 ms. The header and reply controls stay in place during the fade. Open the display name dialog over 220 ms and close it over 140 ms. The label follows the Inspect box as it moves. Use immediate state changes when the reviewer requests reduced motion.

## Do's and Don'ts

- Do let the artifact choose its own theme.
- Do verify focus and selection against light, dark, and visually dense artifacts.
