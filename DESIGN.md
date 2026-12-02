---
name: Polymath
description: A practice playground for JavaScript and React, drawn as a notebook page.
colors:
  page-white: "oklch(1 0 0)"
  margin-paper: "oklch(0.985 0 0)"
  margin-grey: "oklch(0.97 0 0)"
  desk: "oklch(0.97 0 0)"
  rule-line: "oklch(0.922 0 0)"
  pencil-ring: "oklch(0.708 0 0)"
  graphite: "oklch(0.556 0 0)"
  ink-wash: "oklch(0.205 0 0)"
  iron-gall-ink: "oklch(0.145 0 0)"
  sealing-wax: "oklch(0.577 0.245 27.325)"
  night-desk: "oklch(0.115 0 0)"
  night-page: "oklch(0.145 0 0)"
  night-card: "oklch(0.205 0 0)"
  night-margin: "oklch(0.269 0 0)"
  night-rule: "oklch(1 0 0 / 10%)"
  night-graphite: "oklch(0.708 0 0)"
  night-ink: "oklch(0.985 0 0)"
  night-sealing-wax: "oklch(0.704 0.191 22.216)"
typography:
  title:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.43
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  body-strong:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.43
  label:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.33
  button:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8rem"
    fontWeight: 500
    lineHeight: 1.25
  code:
    fontFamily: "Geist Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: "24px"
rounded:
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "14px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "24px"
  3xl: "40px"
components:
  button-ghost:
    textColor: "{colors.iron-gall-ink}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    padding: "0 10px"
    height: "28px"
  button-ghost-hover:
    backgroundColor: "{colors.margin-grey}"
    textColor: "{colors.iron-gall-ink}"
  button-toggle-on:
    backgroundColor: "{colors.margin-grey}"
    textColor: "{colors.ink-wash}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    height: "28px"
  button-icon:
    textColor: "{colors.iron-gall-ink}"
    rounded: "{rounded.md}"
    size: "28px"
  count-pill:
    textColor: "{colors.iron-gall-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "0 6px"
  title-field:
    textColor: "{colors.iron-gall-ink}"
    typography: "{typography.body-strong}"
    height: "56px"
  sidebar-item:
    textColor: "{colors.iron-gall-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "36px"
  sidebar-item-active:
    backgroundColor: "{colors.margin-grey}"
    textColor: "{colors.ink-wash}"
    typography: "{typography.body-strong}"
  sidebar-group-label:
    textColor: "{colors.graphite}"
    typography: "{typography.label}"
    height: "32px"
  delete-confirm:
    textColor: "{colors.sealing-wax}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0 6px"
    height: "20px"
  pane-card:
    backgroundColor: "{colors.page-white}"
    rounded: "{rounded.xl}"
  pane-canvas:
    backgroundColor: "{colors.desk}"
    padding: "40px"
  code-editor:
    backgroundColor: "{colors.page-white}"
    typography: "{typography.code}"
    padding: "24px"
  header-bar:
    backgroundColor: "{colors.page-white}"
    height: "56px"
    padding: "0 16px"
---

# Design System: Polymath

## Overview

**Creative North Star: "The Notebook Page"**

Polymath borrows from Leonardo's notebooks: a pale page waiting for a sketch. The interface is the margin and the binding. The learner's snippet is the drawing, and it is the only thing on screen that carries color. Everything the app owns (sidebar, header, controls) is drawn in ink and graphite on white and grey paper, so the syntax-highlighted code and the rendered preview are where the eye lands.

The workspace is calm and sparse. One sidebar lists snippets. A thin header holds the title and three quiet actions. In the default centered layout, the preview and the editor sit as two softly lifted pages on a tinted desk, 600px wide by default, with grips that appear only when the pointer comes near. Controls stay quiet until touched: ghost buttons, actions that appear on hover, and confirmations that replace the control in place instead of opening a dialog.

The stained-glass Leonardo portrait (`src/app/icon.png`) is the identity mark. Besides the favicon and app icon, it appears once in the workspace: a 20px round seal beside the wordmark at the top of the sidebar. It is the only full-color image the app itself shows. Polymath deliberately rejects busy IDE chrome, gamified learning UI and the neon "hacker" developer aesthetic.

**Key Characteristics:**

- Grayscale chrome. The learner's code is the only color.
- Two paper cards on a tinted desk in the centered layout. Edge-to-edge in full width.
- Ghost controls that show their surface only on hover, focus or when pressed.
- One small type size (14px) for nearly everything, with weight carrying hierarchy.
- Full light and dark themes, with the preview following the active theme.

## Colors

A neutral paper-and-ink palette with zero chroma; the only hue the app owns is a sealing-wax red reserved for destruction and errors.

### Primary

- **Iron-Gall Ink** (iron-gall-ink): body text, titles and icons. The darkest mark on the page.
- **Ink Wash** (ink-wash): the primary fill for solid buttons and the text of active or pressed controls. One step lighter than the text ink.

### Neutral

- **Page White** (page-white): the main surface, the header bar, and the preview and editor cards.
- **Margin Paper** (margin-paper): the sidebar, a barely-off-white strip that sets the margin apart from the page.
- **Margin Grey** (margin-grey): hover and active fills for ghost buttons and sidebar items, and the pressed state of toggles.
- **Desk** (desk): the surface behind the two cards in the centered layout. A step darker than the pages so they read as lifted.
- **Rule Line** (rule-line): hairline borders, dividers, the header's bottom rule and resize grips at rest.
- **Pencil Ring** (pencil-ring): focus rings and the focused resize grip.
- **Graphite** (graphite): secondary text such as the "Snippets" group label and placeholders.

### Dark theme

Each role has a night counterpart: **Night Page** for the main surface, **Night Card** for the sidebar, cards and popovers, **Night Margin** for hover and active fills, **Night Rule** (white at 10%) for borders, **Night Graphite** for secondary text and **Night Ink** for text. **Night Desk** sits below Night Page, so in dark mode the cards still rise off a darker surface. The editor and the preview both use Night Card, so the two pages match in either theme.

### Tertiary

- **Sealing Wax** (sealing-wax; night-sealing-wax in dark): destructive confirmation text and invalid fields. The preview's own error panel and console warnings use a matching red family inside the iframe.

### Syntax palette

Code is highlighted with the GitHub Light and GitHub Dark palettes from `@tanstack/highlight`. They are defined as `--th-*` custom properties in `src/app/globals.css`, and keywords, strings, functions and types each have a fixed hue. This palette belongs to the learner's drawing, not to the chrome.

### Browser surfaces

Text selection is an Ink wash (foreground at 15%), never the browser's blue. Scrollbars are thin, with Rule Line thumbs on a transparent track, in the app and in the preview.

### Named Rules

**The Ink-Only Chrome Rule.** No hue appears in app chrome. If a control needs emphasis, use weight, a Margin Grey fill or Ink Wash, never a brand color.

**The Wax Seal Rule.** Sealing Wax red means "this destroys something or something failed". It never decorates.

## Typography

**Body Font:** Geist (via `next/font`, with ui-sans-serif and system-ui fallbacks)
**Mono Font:** Geist Mono (with ui-monospace, SFMono-Regular and Menlo fallbacks)

**Character:** A neutral grotesque paired with its own monospace. Geist is quiet enough to sit beside code without competing with it, and the shared design keeps the chrome and the editor in one voice.

### Hierarchy

- **Title** (600, 14px, tracking -0.025em): the "Polymath" wordmark in the sidebar header. The heaviest text in the app.
- **Body Strong** (500, 14px): the snippet title in the header and the active sidebar item.
- **Body** (400, 14px): sidebar items and general UI text.
- **Button** (500, 12.8px): the small header buttons (Share, Console).
- **Label** (500, 12px): the "Snippets" group label (in Graphite), the console count pill and the delete confirmation.
- **Code** (400, 13px with a 24px line): the editor and the highlighted layer under it. The generous line height gives code room to breathe like ruled paper.

### Named Rules

**The One Size Rule.** Chrome text is 14px or smaller. Hierarchy comes from weight (400 → 500 → 600) and color (Ink → Graphite), not from larger sizes. Nothing in the chrome is set bigger than the code.

## Layout

The app is a full-viewport shell (`h-svh`) with a 256px sidebar on the left and the workspace inset on the right. Below 768px the sidebar becomes an off-canvas sheet 288px wide, opened by the header's sidebar trigger.

The header is a 56px bar with 16px side padding and a hairline bottom rule. It holds the sidebar trigger, a borderless title field that fills the remaining width, then Share, Console and the layout toggle, spaced 12px apart.

The workspace has two layouts:

- **Centered** (default): the Desk with 40px padding on all sides (16px below 768px, where the width grips are hidden because the column already fills the screen). The preview and editor stack vertically in a column 600px wide by default. The width is adjustable by dragging the side grips or with the keyboard, and it is remembered. A 40px transparent gap between the cards is the vertical splitter. Each card starts at 50% and can go down to 10%.
- **Full width:** the cards lose their frame and fill the content area edge to edge, split by a hairline.

A playground is the layout above. A lesson scrolls like a conversation, oldest first, in the same column: the conversation on a card, then, once the tutor has proposed a challenge, the preview and editor as the newest block (up to 640px tall, with Submit code below them). The block steps aside while the tutor replies and returns below the reply. New content keeps the end in view unless the learner has scrolled up to read. The composer stays below the scrolling area, as a card the column's width (a strip with a hairline on top in full width). A lesson with no conversation yet shows "What do you want to learn?" on its card.

Spacing follows a 4px base. Common steps are 8px, 12px, 16px, 20px, 24px (inside the editor and preview) and 40px (around the desk and between the cards).

## Elevation & Depth

Depth is soft and physical: the two cards are pages lifted slightly off the desk. The lift is a hairline Rule Line border plus Page Lift, a tight contact shadow under a wide, soft ambient one, set against the Desk so the page separates from a darker surface. The shadow is defined per theme (`--page-shadow`) and is stronger in dark mode, where a light shadow would vanish. It never becomes a hard drop shadow or a glow. Everything else (header, sidebar, controls) is flat. It separates by tone and hairlines, not by shadow.

### Shadow Vocabulary

- **Page Lift** (`box-shadow: 0 1px 2px oklch(0 0 0 / 5%), 0 12px 32px -16px oklch(0 0 0 / 16%)`; dark: 40% and 60%): the preview and editor cards in the centered layout, as the `shadow-page` utility.

### Named Rules

**The Paper, Not Glass Rule.** Only the pages lift. Chrome sits flat on the paper, with no blur, no translucency and no glow.

## Shapes

Corners are gently rounded from a single 10px base radius (`--radius: 0.625rem`), scaled per element: 8px for buttons, sidebar items and menu actions, 10px for default buttons and inputs, and 14px for the two pane cards. The console count is a full pill. Resize grips are 4px-wide rounded bars, 40px tall. Borders are always 1px hairlines in Rule Line. In full-width layout the cards lose their radius and border entirely.

## Components

### Buttons

Quiet until touched: header actions are ghost buttons with no fill at rest.

- **Shape:** gently rounded (8px) at the small 28px size used in the header.
- **Ghost (default in chrome):** Ink text and a 14px icon, 10px horizontal padding. Hover adds a Margin Grey fill.
- **Toggle on:** the Console button switches to the secondary variant (Margin Grey fill) and sets `aria-pressed` while the console is open. A count pill (Ink at 10% fill, 12px tabular numbers) appears once anything has been logged.
- **Icon:** a 28px square ghost button for the layout toggle and the sidebar trigger.
- **Focus / Active:** a 3px Pencil Ring halo at 50% plus a Pencil Ring border. Pressing nudges the button down 1px.
- **Feedback in place:** Share swaps its label and icon to "Link copied" with a check for 2 seconds instead of showing a toast.

### Inputs / Fields

- **Snippet title:** a borderless, transparent field in the header (Body Strong), like a heading written on the page. It stays quiet until touched: hover adds a Margin Grey fill (8px radius), and focus keeps the fill and adds the standard 3px Pencil Ring halo.
- **Standard input** (shadcn): 32px tall, 10px radius, Rule Line border, transparent fill. On focus it shows a Pencil Ring border plus a 3px halo; invalid fields use Sealing Wax.

### Navigation (Sidebar)

- **Surface:** Margin Paper, separated from the page by a hairline.
- **Header:** the 20px round portrait seal and the "Polymath" wordmark in Title style, 10px apart, with 20px top and side padding.
- **Group:** the "Snippets" label in Graphite with a "+" action at its right edge.
- **Items:** 36px rows with 12px padding, a 16px icon (a file icon, or a share icon for snippets opened from a link) and the truncated title. Hover and active states use a Margin Grey fill; the active item is set in weight 500.
- **Delete:** a trash icon appears on hover at the row's right edge. The first click turns it into a red "Confirm" text button in place. Leaving with the pointer, blurring or pressing Escape cancels it.
- **Footer:** the theme toggle row cycles through Light, Dark and System, showing the current state's icon and label.

### Cards / Containers (Pane Cards)

- **Corner Style:** 14px radius in the centered layout; square in full width.
- **Background:** Page White (Night Card in dark) for both the preview and the editor.
- **Shadow Strategy:** Page Lift (see Elevation & Depth).
- **Border:** a 1px Rule Line hairline.
- **Internal Padding:** 24px in both the editor and the preview root.

### Code Editor (signature component)

A transparent textarea layered exactly over syntax-highlighted code. Text is Geist Mono at 13px with a 24px line height and 24px padding. The caret follows the theme's token color, and the selection is the app-wide Ink wash (foreground at 15%). Lines never wrap; the editor scrolls horizontally instead. Tab and Shift+Tab indent and outdent, Enter keeps the indentation, and Escape releases focus.

### Preview and Console

The preview is a sandboxed iframe that follows the app theme through `light-dark()`. It renders with system UI fonts and 24px padding. Errors appear as a red-tinted panel (8px radius, monospace 12px) inset 16px. The console slides up from the bottom (up to 40% of the height) as monospace 12px lines divided by hairlines. Warnings get an amber tint and errors a red tint. When empty it shows "No console output" in grey. When a snippet runs but exports no component, the preview says so in grey 13px text ("Nothing to render. Export a component as default, or open the console to see logs.") instead of staying blank. The preview background matches the card, and its scrollbars are thin and neutral like the app's.

### Lesson Thread and Composer

The lesson reads like notes on a page, not a chat: no bubbles and no avatars. Each step has a 12px Graphite label (You, Tutor, You submitted) over 14px text. Tutor replies render a small Markdown subset (paragraphs, lists, bold, italics, inline code on a Margin Grey fill, code blocks). Code blocks are read-only, highlighted like the editor, framed by a hairline with an 8px radius; the exercise block carries an "Exercise" caption. A submission adds a one-line summary of its run in Graphite. Code an exercise replaced folds away under "Your earlier code". While a reply streams it shows "Thinking…" in Graphite until its first words; failures are one line of Sealing Wax text.

The composer is a borderless textarea that grows with its text ("Ask the tutor…"; Enter sends, Shift+Enter breaks the line), with a ghost model picker on the left and Ask (solid) on the right. Stop replaces it while a reply streams. Lessons show a graduation cap in the sidebar instead of the file icon.

### Resize Grips

The side grips are 4px × 40px rounded bars in Rule Line, invisible until hover, focus or drag, then fading in with an opacity transition. When focused they switch to Pencil Ring. They are keyboard-operable ARIA splitters.

## Do's and Don'ts

### Do:

- **Do** keep all chrome in the zero-chroma neutrals. The syntax palette and the learner's preview are the only sources of color.
- **Do** carry hierarchy with weight (400/500/600) at 14px rather than with larger sizes.
- **Do** keep controls ghosted at rest, and reveal secondary actions (delete, grips) on hover and focus, always with a keyboard path.
- **Do** confirm destructive actions in place (the trash icon becomes "Confirm"), and give feedback in place (Share becomes "Link copied").
- **Do** lift only the preview and editor cards, with soft, low-contrast shadows on the Desk.
- **Do** ship every change in both light and dark themes, and keep the preview iframe in sync with the theme.

### Don't:

- **Don't** add busy IDE chrome: no tab bars, status bars, activity bars or icon-heavy toolbars.
- **Don't** add gamified learning UI: no streaks, badges, mascots, progress meters or confetti-style reward moments in the app chrome.
- **Don't** use the neon developer aesthetic: no hacker green, no neon gradients, no glowing terminal effects.
- **Don't** use Sealing Wax red for anything except destruction and errors.
- **Don't** introduce glass, blur or glow effects. Pages are paper.
