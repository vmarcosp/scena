---
name: Scena Margin
description: The light and dark review interface for Scena.
colors:
  frame: "#eee2d3"
  panel: "#f7efe2"
  field: "#fffbf5"
  border: "#d9c6b5"
  field-border: "#a78a74"
  ink: "#35231b"
  muted: "#715748"
  action: "#593628"
  on-action: "#fff8ed"
  active: "#ecdece"
  focus: "#8d4a27"
  dark-frame: "#1d140f"
  dark-panel: "#2b1e17"
  dark-field: "#231811"
  dark-border: "#49372c"
  dark-field-border: "#99765e"
  dark-ink: "#f7efe2"
  dark-muted: "#cbb3a0"
  dark-action: "#f1c8a4"
  dark-on-action: "#352117"
  dark-active: "#39281e"
  dark-focus: "#f1b88a"
  inspect-outline: "#3079ef"
  inspect-fill: "#4388fc22"
  inspect-label: "#164fae"
  inspect-label-ink: "#ffffff"
typography:
  heading:
    fontFamily: "Fraunces, Georgia, serif"
    fontSize: "2.125rem"
    fontWeight: 550
    lineHeight: 1.05
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Instrument Sans, system-ui, sans-serif"
    fontSize: "1rem"
    lineHeight: 1.5
  control:
    fontFamily: "Instrument Sans, system-ui, sans-serif"
    fontSize: "0.875rem"
    lineHeight: 1.42
  conversation:
    fontFamily: "Instrument Sans, system-ui, sans-serif"
    fontSize: "0.9375rem"
    lineHeight: 1.44
  quote:
    fontFamily: "Instrument Sans, system-ui, sans-serif"
    fontSize: "0.875rem"
  metadata:
    fontFamily: "Instrument Sans, system-ui, sans-serif"
    fontSize: "0.75rem"
rounded:
  control: "9px"
  surface: "13px"
  phone-drawer: "14px"
spacing:
  desktop-toolbar-bottom: "20px"
  desktop-panel-right: "22px"
  desktop-panel-bottom: "84px"
  drawer-padding: "16px"
components:
  button:
    textColor: "{colors.ink}"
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

# Design System: Scena Margin

## Overview

On desktop, the artifact fills the viewport. The reviewer can open a thread or write a comment in a panel at the lower right. A narrow viewport uses a bottom drawer.

The [original Margin prototype](docs/design/review-directions.html) shows the two palettes. See the [brandbook](docs/brand/readme.md) for logo use and the [review interface](docs/product/review-ui.md) for behavior.

## Colors

Cream and Espresso define the light interface. Warm browns and Cream define the dark interface. Apply the tokens in [theme.css](web/src/theme.css) to the review, hosted catalog, and access dialogs. The theme follows the system until the reviewer chooses a theme. Desktop places this choice in **Preview options**. Keep the artifact's color scheme independent of that choice.

Use a blue outline, translucent fill, dark inset edge, and blue target label for Inspect. Give a verified passage a blue underline and a translucent fill while its desktop thread is open. Use the same colors in both themes so the marks read over light and dark artifacts. Use the shell's warm colors for pins, buttons, filters, and keyboard focus.

## Typography

Use Instrument Sans for 18 px desktop panel headings, 14 px controls, 15 px conversation text, and 12 px metadata. Use Fraunces for mobile panel, review dialog, and catalog headings. Forms use 16 px text. The bundled logo contains the only Recoleta lettering.

## Layout

Let the desktop artifact fill the viewport from edge to edge. Center the toolbar 20 px from the bottom. Place the 342 px panel 22 px from the right and 84 px from the bottom. Allow space for safe-area insets and scroll long conversations inside the panel.

At 850 px or less, keep the brand bar, preview header, and full-width artifact. Open the modal at 80% of the available viewport height, with 14 px top corners and a dimmed backdrop. Let the reviewer expand it. Fit it to the visible viewport when the software keyboard opens. Use the same drawer in short, coarse-pointer layouts.

Opening the desktop panel preserves the artifact’s viewport, scroll position, and interaction state. Measure outlines, pins, and selection actions in preview-local coordinates. Keep them clear of controls that overlap the preview.

## Elevation & Depth

Use a short shadow for the floating toolbar, desktop panel, menus, and selection action. Add a dimmed backdrop behind the phone drawer and name dialog.

## Shapes

Use rounded controls and circular pins. Use 13 px corners on the desktop toolbar and panel.

## Components

Use Lucide for review icons. Set the default icon size to 18 px with a 1.55 px stroke.

Keep **Browse**, **Comment**, **Threads**, and **Preview options** visible in the desktop toolbar. Keep the mobile toolbar collapsible. Use a 44 px hit area for each toolbar control. **Comment** turns on Inspect. Draw the label near the best target and place the **Comment** action next to a text selection. Preserve native selection, including touch handles, and offer **Pick text** as a fallback.

Show numbered pins for open threads with visible targets. Use a dashed ring for an approximate location. The Inbox provides search and the **Open** and **Resolved** filters. An underline identifies the selected filter.

Show the current attachment above the conversation. Show the original label or quote below it when the text differs. Set a quote inside a tinted box with a full border so it stays easy to distinguish from messages. The reply composer stays at the bottom where room allows. Put **Resolve** or **Reopen** and the thread menu in the header. Give **Post reply** its own row and keep it in place while disabled.

When the reviewer reveals a target, close the drawer and offer **Back to thread**. Restore focus to the visible toolbar control or the pin that opened the drawer. Display name and thread menus use the same palette and motion as the Inbox.

### Motion

Use 180 ms for hover feedback and 70 ms for a press. Expand the mobile toolbar over 220 ms and collapse it over 140 ms. Fade the panel and conversation content independently. Use the measured rectangle immediately for locked targets, scrolling, and resizing. Allow up to 230 ms of travel between hover targets. Respect reduced motion.
