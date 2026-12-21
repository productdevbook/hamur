# @hamur/ui

The styled layer of hamur: shadcn/ui's components, names, variants and tokens, built on
`@hamur/ui-react`, `vue`, `svelte`, `angular` and `solid`. Behavior stays in those packages;
this package holds only markup and styles, which an app copies in with `npx shadcn add` from a
registry in shadcn's schema.

**Not published to npm.** The package is `private` and stays so: it is shipped only as the static
registry JSON that `scripts/build-registry.ts` writes (BN-311). Nothing in core, dom, the mirror or
the adapters depends on it (`test/boundaries.test.ts`). Design: `docs/design/10-ui.md`.

| Path                           | Holds                                                                                                            |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `tokens/base.css`              | `@custom-variant dark`, the `@theme inline` mapping of shadcn's token names to Tailwind CSS v4, base styles      |
| `tokens/themes/<color>.css`    | shadcn's base colors (neutral, stone, zinc, gray, slate) in oklch: light on `:root`, dark on `.dark`             |
| `tokens/create/<color>.css`    | The other base colors of `/ui/create` (hamur, mauve, olive, mist, taupe), not registry items of their own        |
| `icons/`                       | The registry's icons in five libraries (`sets.ts`), and the copy of the registry drawn with each (`registry.ts`) |
| `styles/utils.ts`              | `cn` (`clsx` and `tailwind-merge`)                                                                               |
| `styles/<name>.ts`             | A component's `cva`s (`<name>[<Part>]Variants`) and class strings (`<name>[<Part>]ClassName`), for all five      |
| `react/`, `vue/`, `svelte/`, … | Thin markup per framework (a Base UI part, `data-slot`, the classes from `styles/`)                              |
| `registry.ts`                  | The component list: shadcn slug, version, dependencies, files per framework, ready frameworks                    |
| `scripts/markup-check.ts`      | Fails when a framework folder holds state, effects, timers or listeners                                          |
| `scripts/build-registry.ts`    | Writes the shadcn registry to `dist/r/<fw>/`; `--check` validates it and the lock without writing                |
| `registry-lock.json`           | Version and hash of each item per framework; a changed hash needs a new version in `registry.ts`                 |
| `test/`                        | Package-wide tests, per-framework tests, and shadcn's `base-vega` items in `./test/fixtures/shadcn/` with dates  |
| `docs/`                        | The hand-written prose of each component's `/ui` page                                                            |

## Use the tokens

In an app with Tailwind CSS v4 that did not run `shadcn init`:

```css
@import 'tailwindcss';
@import './base.css';
@import './themes/neutral.css';
```

An app that ran `shadcn init` already has the same token names and needs neither file.

Any of `themes/stone.css`, `zinc.css`, `gray.css` or `slate.css` takes the place of
`neutral.css`: each sets every token of `base.css` in both modes, with the values of shadcn's
base color of that name (`r/colors/<color>.json`, saved in `./test/fixtures/shadcn/colors/` with
the date fetched; `test/tokens.test.ts` compares them). The registry has one `theme-<color>` item
for each (BN-318), built as `theme-neutral` is.

## Components

`button` and `dialog`, the style-only group (BN-319: `card`, `badge`, `alert`, `skeleton`,
`table`, `breadcrumb`, `pagination`, `kbd`, `spinner`, `empty`, `item`, `button-group`,
`input-group`, `aspect-ratio`, with `separator`, `input` and `textarea` as their dependencies) and
the form controls of group 2a (BN-320: `label`, `checkbox`, `checkbox-group`, `radio-group`,
`switch`, `slider`, `toggle`, `toggle-group`, `select`, `native-select`, `combobox`, `field`,
`number-field`) and the overlays and menus of group 2b (BN-321: `alert-dialog`, `sheet`,
`popover`, `tooltip`, `hover-card`, `dropdown-menu`, `context-menu`, `menubar`,
`navigation-menu`), the disclosure and display items of group 2c (BN-322: `accordion`,
`collapsible`, `tabs`, `avatar`, `progress`, `meter`, `scroll-area`, `toolbar`), the
replacements of group 2d (BN-323: `toast`, `drawer`, `input-otp`, `command`, on Toast, Drawer, OTP
Field and an inline Autocomplete in place of sonner, vaul, input-otp and cmdk, none of which any
item lists as a dependency) and Form and Sidebar of group 2e (BN-324: `form` on Base UI's Form and
Field with no form library, and `sidebar`, since 0.2.0 on hamur's own Sidebar) are ready in all five
frameworks; `registry.ts` lists which framework has which. Group 3 (BN-325 to BN-327: `carousel`,
`data-table` and `chart`) is ready in all five as well. `chart` is on Unovis 1.7.1, pinned in the
item's dependencies, each framework its own binding of it: Svelte, Solid and Angular use Unovis's own
`@unovis/ts`. Each imports it after mount, from a `*.client.ts` module of the item.
`carousel` is on hamur's own Carousel, with no library of its own (decision 15 of
`docs/design/log/carousel.md`). `data-table` (0.2.0) is on hamur's own Data Table and Pagination, with
no library of its own: one name per part, the app sorts, filters and pages its rows, and
`DataTablePagination` and `DataTableViewOptions` hold no state.
`rating` and `rating-display` (hamur's own Rating and RatingDisplay, decision 20 of
`docs/design/log/rating.md`) are ready in all five: Base UI's component IDs as slugs, one item per
component, each star lucide's Star with a `primary` copy clipped to `--rating-item-fill`.
`attachment` (shadcn's item, fixture fetched 2026-11-08) and `file-upload` (hamur's own File
Upload, decision 22 of `docs/design/log/file-upload.md`, Base UI's component ID as slug) are ready
in all five: a dashed Dropzone styled by `data-dragging`, `data-drag-reject` and `data-disabled`,
the Trigger, ItemRemove and Clear on `buttonVariants`, each Item laid out as the attachment's card.
`color-picker`, `color-swatch` and `color-swatch-picker` (hamur's own color components, decision 17
of `docs/design/log/color-picker.md`, Base UI's component IDs as slugs, one item per component) are ready
in all five: the surfaces draw the gradients the Root hands them, every thumb is a white ring with a dark
outline, and a checkerboard sits under the alpha slider and the swatches.
`tree` and `tree-select` (hamur's own Tree and TreeSelect, decision 24 of
`docs/design/log/tree.md`, Base UI's component IDs as slugs, one item per component) are ready in
all five: rows indented by `--tree-item-level`, a chevron turned by `data-expanded`, the indicator a
checkbox's box in a `multiple` tree (a dash under `data-indeterminate`), drop lines and rings under
`data-drop-target`; TreeSelect's trigger and popup are `select`'s, its Clear on `buttonVariants`.
`grid-list` (hamur's own Grid List, decision 40 of `docs/design/log/grid-list.md`, Base UI's
component ID as slug) is ready in all five: each row's cell laid out as `item`'s `sm` size with its
title and description, the ring on the focused row, the indicator a checkbox's box in a `multiple`
list, lucide's Grip Vertical as the handle, bordered cards under `layout="grid"`, and drop lines
before or after a row under `data-drop-target`, across it or along it by the list's axis.
`date-field`, `time-field`, `date-time-field` and `listbox` (hamur's own fields and list, Base UI's
component IDs as slugs, one item per component, `docs/design/log/date-field.md` and `listbox.md`) are
ready in all five: each field's box is `input`'s with its focus and invalid rings, the segments the text
inside it (the focused one filled as a menu item is, an empty one dimmed, an invalid one dashed under)
and Clear a ghost icon button; Listbox is `input`'s box around `select`'s items, the selected one
tinted with a check at its end, a checkbox's box in a `multiple` listbox.
`stepper` (hamur's own Stepper, decision 42 of `docs/design/log/stepper.md`, Base UI's
component ID as slug) is ready in all five: steps in a row joined by their separators or stacked
with the separator as a line under the indicator, the indicator a circle with the step's number
(a CSS counter of the list), lucide's Check once completed and its X while invalid, the current one
ringed, and Previous and Next on `buttonVariants` (outline and default), dimmed at their bound.
`password-input` (hamur's own Password Input, decision 30 of
`docs/design/log/password-input.md`, Base UI's component ID as slug) is ready in all five:
`input`'s box with room at its end, a 24px ghost icon button as the Toggle and lucide's Eye and
EyeOff swapped in the Indicator on `data-visible`, Edge's own reveal button hidden.
`masked-input` (hamur's own Masked Input, decision 67 of `docs/design/log/masked-input.md`,
Base UI's component ID as slug) is ready in all five, with one name per part: `input`'s box with
tabular figures as the Input, and the Guide drawn over it after it, in the Input's border width,
padding and font, its template in `muted-foreground` and hidden while the Input's placeholder shows.
`currency-input` (hamur's own Currency Input, decision 68 of
`docs/design/log/currency-input.md`, Base UI's component ID as slug) is ready in all five, with one
name per part: the Root is `number-field`'s group box, the Input aligns the amount to its end in
tabular figures, and the Symbol draws the currency in `muted-foreground` on the locale's side.
`textarea-autosize` (hamur's own Textarea Autosize, decision 69 of
`docs/design/log/textarea-autosize.md`, Base UI's component ID as slug) is ready in all five:
`textarea`'s box without `field-sizing-content`, since the component chooses how it sizes, and with
`resize-none`.
`week-calendar` and `week-picker` (hamur's own Week Calendar and Week Picker, decision 71
of `docs/design/log/week-picker.md`, Base UI's component IDs as slugs) are ready in all five, with
one name per part: the Week Calendar is `calendar`'s look with a week-number column first and the
row as the thing chosen, filled `primary` and ringed on focus, the current week a bar under its
number; the Week Picker is an outline `w-64` button with lucide's CalendarDays and the Value that
opens `popover`'s content around the week calendar.
`sortable-list` (hamur's own Sortable List, decision 75 of `docs/design/log/sortable-list.md`,
Base UI's component ID as slug) is ready in all five, with one name per part: a column of `rounded-md`
bordered Items that follow the offset the headless List sets while one is dragged, ringed and lifted
by a shadow while dragged and outlined in `ring` while picked up by keyboard, with `buttonVariants`'
ghost `icon-xs` Handle and MoveButtons (24 by 24 CSS pixels) drawing lucide's grip and chevrons, which
turn to the row under `orientation="horizontal"` and mirror in right-to-left, at half opacity while
their move does not apply.
`tags-input` and `tag-group` (hamur's own Tags Input and Tag Group, decision 51 of
`docs/design/log/tags-input.md`, Base UI's component IDs as slugs) are ready in all five: the Tags
Input's Root is `input`'s box around the tags and the input, a tag is a chip whose remove button is
`buttonVariants`' ghost `icon-xs` (24 by 24 CSS pixels), a disabled tag is dashed and unfilled, and
a selected Tag Group tag is outlined in `primary` with lucide's Check, so neither state is told by
color only.
`tour` (hamur's own Tour, decision 51 of `docs/design/log/tour.md`, Base UI's component ID as
slug) is ready in all five: a `bg-black/50` Backdrop with the hole cut out of it, a Spotlight ringed
in `primary` at the hole, the Popup as `popover`'s card narrowed to the room beside the target, a
muted Progress, and Previous, Next, Skip and Close on `buttonVariants` (outline, default, ghost,
ghost); the moves between steps are transitions that `prefers-reduced-motion` turns off.
`editable` (hamur's own Editable, decision 50 of `docs/design/log/editable.md`, Base UI's
component ID as slug) is ready in all five: the Preview has `input`'s box with a transparent border,
shown with a fill on hover and ringed on focus, keeps line breaks and a 24 by 24 CSS pixel target
while empty; the Input is `input`'s box; the EditTrigger, SubmitTrigger and CancelTrigger are
`buttonVariants`' ghost `icon-xs` (24 by 24 CSS pixels) with lucide's Pencil, Check and X.
`search-field` (hamur's own Search Field, decision 41 of `docs/design/log/search-field.md`, Base
UI's component ID as slug) is ready in all five: a relative flex Root, the Input with `input`'s box and
`ps-9 pe-9`, the Icon lucide's Search at the inline start, and the Clear `buttonVariants`' ghost
`icon-xs` (24 by 24 CSS pixels) with lucide's X at the inline end, shown by `data-visible`; no WebKit
reset.
`cascader` (hamur's own Cascader, decision 52 of `docs/design/log/cascader.md`, Base UI's
component ID as slug) is ready in all five: Tree Select's trigger, Clear, popup and Input, the
popup as wide as its columns; the columns side by side with a rule between them, each a scrolling
list of `listbox`'s rows with the open path tinted; lucide's Chevron Right on parents and Check on
the chosen leaf, the indicator `checkbox`'s box at the row's start in a multiselectable tree; inline,
the columns take `listbox`'s box.

`image-cropper` (hamur's own Image Cropper, decision 60 of `docs/design/log/image-cropper.md`,
Base UI's component ID as slug) is ready in all five: a `bg-muted` Viewport with padding for the Handles,
the Area with a light and a dark 1 px stroke, its shade as a `box-shadow` spread and a 2 px
`focus-visible` outline, 10 px Handles with a 24 px hit area from `::before`, and a Grid of thirds shown
while the crop is dragged or resized; the zoom and rotate controls are the `slider` and `button` items.
`signature-pad` (hamur's own Signature Pad, decision 52 of `docs/design/log/signature-pad.md`,
Base UI's component ID as slug) is ready in all five: the Control in `input`'s box, 160 px high, with
its border, ring and `aria-invalid` colours; a dashed muted Guide line near its bottom; the ink in
`currentColor` from the Strokes' `text-foreground`; Undo, Redo and Clear on `buttonVariants`' ghost
`icon-xs` (24 by 24 CSS pixels) with lucide's Undo 2, Redo 2 and Eraser, wrapped under the Control.
`agent-avatar`, `autocomplete`, `calendar-heatmap`, `emoji-picker`, `image-compare`,
`infinite-scroll`, `json-tree-view`, `lightbox`, `overflow-list`, `phone-input`, `popconfirm`,
`prompt-input`, `skip-nav-link`, `spotlight`, `time-picker`, `time-range-picker` and `treegrid`
(hamur's own components, their component IDs as slugs, one item per component) are ready in all five,
with one name per part. `lightbox` adds `LightboxBar` and `LightboxStage`, the rows that place its
parts. `emoji-picker` and `phone-input` take their data from the app, as `@hamur/emoji-data` and
`@hamur/phone-data`.
`focus-trap` (hamur's own Focus Trap, decision 54 of `docs/design/log/focus-trap.md`, Base
UI's component ID as slug) is ready in all five: one part, the region, with `outline-none` for the
focus it takes as a fallback and no other look; every prop of the headless Focus Trap passes through.
`meter-group` and `progress-group` (hamur's own Meter Group and Progress Group, decision 55
of `docs/design/log/meter-group.md`, Base UI's component IDs as slugs) are ready in all five, with one
name per part and the same classes: Meter's and Progress's label, value and `bg-muted` track, one
`h-full` segment per value in the primary colour fading by `data-index`, parted by a 2 px gap in the
background colour and outlined under forced colours, and the Items under the track as the legend,
each a dot in its segment's colour, a muted label and its value. The root renders only its children.
`angle-slider` (hamur's own Angle Slider, decision 56 of `docs/design/log/angle-slider.md`,
Base UI's component ID as slug) is ready in all five, with one name per part: a `size-28` dial whose
rim is Slider's `bg-muted` track filled in the primary colour up to `--angle-slider-angle`, ticks
turned by `--angle-slider-marker-angle` and `data-filled` up to the value, a needle in the rotated
Indicator, the Value in the middle and Slider's thumb on the rim; outlined under forced colours.
`clipboard` (hamur's own Clipboard, decision 57 of `docs/design/log/clipboard.md`, Base UI's
component ID as slug) is ready in all five, with one name per part: the Label on its own row over
`input`'s read-only, truncated box and `buttonVariants`' outline `icon` Trigger, whose Indicator
shows lucide's Copy, Check under `data-copied` and X under `data-failed`.
`qr-code` (hamur's own QR Code, decision 58 of `docs/design/log/qr-code.md`, Base UI's
component ID as slug) is ready in all five, with one name per part: an `inline-grid` Root whose
first cell holds the `size-40` Frame, black modules on white with a border, and the Overlay
centred over it in a `size-10` white box; the DownloadTrigger is `buttonVariants`' outline in the
next row. Past capacity the Frame's border turns dashed, the Overlay is hidden and the
DownloadTrigger is disabled.
`timer` (hamur's own Timer, decision 59 of `docs/design/log/timer.md`, Base UI's component
ID as slug) is ready in all five, with one name per part: the `text-sm` Label on its own row over
the `text-4xl` `tabular-nums` Value, in the `destructive` colour under `data-overtime`, and
`buttonVariants`' outline `icon` Triggers, whose lucide Play, Pause and RotateCcw are picked with
CSS on their `data-action` and status.
`floating-panel` (hamur's own Floating Panel, decision 60 of `docs/design/log/floating-panel.md`,
Base UI's component ID as slug) is ready in all five, with one name per part: the popover surface
`w-88` on the panel's inline geometry, stacked on `--panel-index`, an `h-10` DragHandle with the
`text-sm` Title and `buttonVariants`' ghost `icon-xs` Minimize, Maximize and Close (lucide Minus,
Square and Copy while maximized, X), a scrolling Body, and ResizeHandles placed by their
`data-position`, the bottom-right one with a grip, hidden while they cannot resize.

`marquee` (hamur's own Marquee, decision 61 of `docs/design/log/marquee.md`, Base UI's
component ID as slug) is ready in all five, with one name per part: `buttonVariants`' outline
`icon-sm` PlayControl at the inline start, whose lucide Pause and Play are picked with CSS on its
`data-playing`, and a `gap-6` Viewport that fades its content out over 2rem at both inline ends with
a `mask-image`.

`media-player` (hamur's own Media Player, decision 64 of `docs/design/log/media-player.md`,
Base UI's component ID as slug) is ready in all five, with one name per part: a dark, rounded
player whose `aspect-video` Media fills its width, Controls on a gradient over the foot of a video
(under an `<audio>`, which draws no box) that fade on `data-idle`, `buttonVariants`' ghost `icon-sm`
buttons whose lucide icons are picked with CSS on their state and which are hidden under
`data-unavailable`, a full-width Seek with its buffered range, a `w-20` Volume and `tabular-nums`
Times.
`scheduler` (hamur's own Scheduler, decision 63 of `docs/design/log/scheduler.md`, Base UI's
component ID as slug) is ready in all five, with one name per part: a bordered Grid that scrolls
under a sticky GridHeader, `buttonVariants`' outline PrevButton and NextButton (`icon-sm`, lucide's
chevrons, turned in RTL) and TodayButton (`sm`), slots on border lines with `accent` for a
selection, `primary` Events placed in their day column by the segment's CSS variables (chips in the
all-day row, the month and the agenda), a GripVertical MoveHandle and edge ResizeHandles shown on
hover and focus, a dashed Placeholder and a `destructive` NowIndicator.

`mention-input` (hamur's own Mention Input, decision 66 of
`docs/design/log/mention-input.md`, Base UI's component ID as slug) is ready in all five, with one
name per part: the Input is the Textarea's, and the Popup, List, Items, Empty, GroupLabel and
Separator are the Combobox's, the Popup `w-64` since it stands at the trigger character, the
highlighted Item on `accent`, and no check indicator on the Items.

`segment-group` (hamur's own Segment Group, decision 62 of
`docs/design/log/segment-group.md`, Base UI's component ID as slug) is ready in all five, with one
name per part: an `h-9` `bg-muted` track with `p-[3px]`, an Indicator drawn as a `bg-background` pill
with a `foreground/50` border that moves to the checked Item through the `--active-segment-*`
variables, and `flex-1` Items whose text turns `text-foreground` when checked.

`transfer-list` (hamur's own Transfer List, decision 65 of
`docs/design/log/transfer-list.md`, Base UI's component ID as slug) is ready in all five, with one
name per part and `TransferListActions`, a role-less layout column of the item only: a grid of the
Source, the Actions and the Target from `sm` up, stacked under it; each List `listbox`'s `h-64` box
with a `foreground/50` edge and its multi-select options, a `bg-primary` box with lucide's Check on a
selected one; a Filter `input`'s at `h-8`; and Actions on `buttonVariants`' outline `icon-sm` with
lucide's chevrons for their move, turned down and up when stacked and mirrored in RTL, at half
opacity while their move does not apply.
`resizable` (shadcn's item, fixture fetched 2026-11-08, on hamur's Splitter, decision 18 of
`docs/design/log/splitter.md`) is ready in all five: shadcn's names and classes with the props of the
Splitter, and a 24px hit area under a coarse pointer.
`calendar` (shadcn's item, fixture fetched 2026-11-08, on hamur's Calendar, `docs/design/log/calendar.md`),
`range-calendar`, `date-picker` and `date-range-picker` (hamur's own, Base UI's component IDs as
slugs, `docs/design/log/date-picker.md`) are ready in all five: shadcn's classes with the day drawn inside
the cell that holds focus, a muted band across a range, the picker's field as `input`'s box with ghost icon
buttons, and its popup as `popover`'s content around the calendar.
`calendar` and `range-calendar` 0.2.0 draw the month and year views when the Root is given `views`:
a caption with the heading and a ghost ViewTrigger, and a grid of months or years in the day grid's
place; without `views` the markup is 0.1.0's. `month-calendar`, `month-range-calendar`,
`year-calendar`, `year-range-calendar`, `month-field`, `year-field`, `month-picker`,
`month-range-picker`, `year-picker` and `year-range-picker` (hamur's own Month and Year
Pickers, decision 70 of `docs/design/log/month-year-picker.md`, Base UI's component IDs as slugs) are
ready in all five, with one name per part: the calendars draw the Calendar's box and buttons around
a grid of month or year buttons (the chosen one filled, the current one marked with a bar), the
fields are `date-field`'s box, and the pickers are `date-picker`'s composition with the month or year
calendar in the popup.
`theme-neutral` (0.1.1) carries the `accordion-down`/`-up` keyframes that Accordion's panel
animates with, reading Base UI's `--accordion-panel-height` (as shadcn's `shadcn/tailwind.css` has
them, which this theme does not import).
`field` (0.1.1) renders `FieldDescription` as Base UI's `Field.Description` inside a `Field` (so the
control's `aria-describedby` names it) and as a plain `<p>` outside one (under a `FieldSet` with no
Field, as shadcn allows), through each adapter's `unstable_useHasFieldRoot()` (Angular: the
`unstable_provideOptionalFieldRoot` providers).

## Build the registry

```sh
bun scripts/build-registry.ts [--base-url https://example.com]   # in packages/ui
```

Writes `dist/r/<fw>/<name>.json` (one shadcn registry item), `<name>@<version>.json`,
`<name>.versions.json` and the index `registry.json` for every framework `registry.ts` marks ready.
Registry dependencies are URLs under `--base-url` (default `http://localhost:5210`, the docs site's
dev server). Each file is the framework file with its imports rewritten to `@/lib/utils` and
`@/components/ui/<name>`, the style module written in (`button.tsx`, Vue's `index.ts`), and the
comment `hamur/ui <name>@<version>` (first line of a `.vue` file, end of a script's first
`import` line). When an item's content changes, raise its `version` in
`registry.ts` and run the build, which updates `registry-lock.json`; the build fails otherwise.

The Svelte items are also written in shadcn-svelte's schema to `dist/r/shadcn-svelte/<name>.json`
for `npx shadcn-svelte add`: the shadcn CLI places Svelte files but copies a `.svelte` file's
`@/` imports unchanged, which a SvelteKit app cannot resolve. There the imports are shadcn-svelte's
placeholders (`$UTILS$.js`, `$UI$/button/index.js`), which its CLI replaces with the app's aliases
(`#lib/…` in SvelteKit 3); dependencies carry `@*`, so the CLI keeps the version an app has, and
the theme depends on `shadcn-svelte`, whose `tailwind.css` the CLI imports.

The Vue items are written once more for a Hamur app, to `hamur-vue/<name>.json`
(`scripts/hamur-vue.ts`): the shadcn CLI copies a `.vue` file's `@/` imports unchanged too, and a Hamur
app has no `@/` alias, so there they are its `#app/*`.

## Docs

`apps/ui` serves the registry and a page per item under `/ui` in `vite dev` (and in
every build unless `UI_PREVIEW=0`), built in memory for the site's origin; nothing is read from
`dist/r`. The prose of a page is `docs/<name>.md` (`docs/README.md` has its format), and the
previews are the site's `app/ui-previews/` (React) and `app/islands/<fw>/Ui*` files. A new item in `registry.ts` gets its page and its
index entry with no change to the site once its files exist. shadcn's `sonner` has no item: its
page, `/ui/components/sonner`, points to Toast (the site's `POINTERS` in `app/lib/ui-plan.ts`).

`/ui/create` builds a theme on live previews. Its code is the whole theme: the site serves it as an
item at `/r/<fw>/create/<code>.json` (`?only=colors` or `?only=fonts` for a part), as the files
and packages `hamur init --theme <code>` writes at `/r/<fw>/app/<code>.json`, and the registry
drawn with another icon library at `/r/icons/<library>/<fw>/<name>.json`. `icons/swap.ts` finds an
icon by its Lucide drawing; one it does not know stays as it is.

## Checks

```sh
bun run check   # in packages/ui: tsc, vue-tsc, svelte-check, ngc, the Solid tsc, the markup check, build-registry --check
bun run test    # in packages/ui: the ui-react, ui-vue, ui-svelte, ui-angular and ui-solid Vitest projects
```

The blank-app tests install every item of `registry.ts` into `dist/app/<fw>`. The Angular app is
written when the `ui-angular` config resolves (`test/angular/emitted-app.ts`), before the Angular
plugin compiles its program, and Vitest's module cache keys its files by a hash of the whole app,
so a changed item never comes back from the cache compiled from the old one.

## Prove `npx shadcn add`

```sh
bun packages/ui/scripts/shadcn-proof.ts [--fw react,vue,svelte,angular,solid|all] [--items dialog,...]
  [--skip-package-build] [--keep]
```

Builds the registry into a temporary folder (under `$TMPDIR`) and serves it on a free local port,
packs `@hamur/ui-core`, `dom` and each adapter from their release build, and per framework
creates a blank app with its own tool, Tailwind CSS v4 and its alias, then adds `theme-neutral` and
each of `--items` (default `dialog`, which pulls `button` and `utils` by URL):

| `--fw`    | App                                                                              | CLI                       | Type check, build             |
| --------- | -------------------------------------------------------------------------------- | ------------------------- | ----------------------------- |
| `react`   | `create-vite@9.3.3 --template react-ts`, `@/` alias                              | `npx shadcn@4.23.0`       | `tsc -b`, `vite build`        |
| `vue`     | `create-vite@9.3.3 --template vue-ts`, `@/` alias                                | `npx shadcn@4.23.0`       | `vue-tsc -b`, `vite build`    |
| `svelte`  | `sv@1.3.0 create` (SvelteKit 3, Tailwind add-on, static adapter), `#lib` aliases | `npx shadcn-svelte@1.8.0` | `npm run check`, `vite build` |
| `angular` | `@angular/cli@22.2.6 new --style tailwind --zoneless`, `@/` path                 | `npx shadcn@4.23.0`       | `ngc`, `ng build`             |
| `solid`   | `create-vite@9.3.3 --template solid-ts` moved to Solid 2 (no SolidStart for it)  | `npx shadcn@4.23.0`       | `tsc -b`, `vite build`        |

`--fw` runs the first proven app of a framework; `--app <id,...>` adds an app by its id in
`docs/installation.ts`, for a second app of one framework: `--app nuxt` (BN-368):

| `--app` | App                                                                                                   | CLI                 | Type check, build              |
| ------- | ----------------------------------------------------------------------------------------------------- | ------------------- | ------------------------------ |
| `nuxt`  | `create-nuxt@4.1.1 --template minimal` (Nuxt 4), `@/` path in `tsconfig.json`, Tailwind CSS v4 plugin | `npx shadcn@4.23.0` | `nuxt typecheck`, `nuxt build` |

`--app hamur-react`, `hamur-vue`, `hamur-svelte`, `hamur-angular` and `hamur-solid` are the same for an app
of `npm create hamur@latest`, as npm has it, with `#app` aliases, `hamur typecheck` and `hamur build`.

The Nuxt and Hamur apps render on the server: the proof starts `.output/server/index.mjs` on a free port,
checks that the HTML it sends has the Dialog trigger, and then runs the Chromium checks with a
console warning about hydration counted as a failure. With no flag the proof runs every app.

The steps of each app (its commands, the files it writes, the keys it merges into a JSON file) are
data in `docs/installation.ts`, which the docs site's `/ui/installation` shows too, so the page is
what the proof runs (BN-317). The proof adds only the flags that answer the tools' prompts. SolidStart
is listed there as not proven yet, with the reason.

It compares the installed files with the registry's (the only changes allowed are the CLI's alias
rewrite and React's dropped `'use client'`), checks the dependencies and that the adapter resolves
to this workspace's build, runs the type check and production build, and, with `dialog` among the
items, opens the build in Chromium: the dialog opens with `data-open`, its background is the
theme's `--popover` in light and dark, Escape closes it and focus returns to the trigger, with no
page error. Exits 1 on a failure and leaves no folder, server or browser behind (`--keep` keeps
the folder). It needs the network for npm and is not part of `bun run test`. In `.ts` and `.tsx`
files the `hamur/ui <name>@<version>` comment sits at the end of the first `import` line,
because the shadcn CLI drops comments above a script's first statement.

`--theme-css <file>` (BN-318) appends a CSS block, as `/ui/themes` exports it, to the app's
stylesheet after `theme-neutral`; the Chromium step then expects the block's `--popover` as the
popup's background in light and `.dark`.

## License

MIT (`LICENSE`), with Base UI's notice. The token names and values, class strings and component
names are adapted from [shadcn/ui](https://github.com/shadcn-ui/ui) (MIT); its notice is in
`NOTICE`. This package is a port of [Base UI](https://github.com/mui/base-ui) and is not affiliated
with or endorsed by MUI or shadcn.
