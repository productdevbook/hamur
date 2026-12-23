# @hamur/ui-behavior-tests

The neutral test layer: upstream Base UI's tests run unchanged against the Vue, Svelte, Angular
and Solid adapters through stand-ins for `#test-utils` and `@mui/internal-test-utils`
(`docs/design/04-verification.md`). Private to this workspace and never packed.

An adapter implements `@hamur/ui-behavior-tests/adapter` (`packages/<fw>/test/neutral/`) and
declares its project with `neutralProject` (`vitest.neutral.mts`). `@base-ui/react/<id>` resolves
to `<sourceDir>/<id>/index.ts` when the adapter has that file and to `shims/unported.tsx`
otherwise, so a file that imports an unported component still loads. `exclude` lists test files a
project does not run yet, `include` adds the adapter's own test files, and an empty
`NEUTRAL_COMPONENTS` runs no upstream file.

Components upstream does not have keep their suites here, in `src/<id>/` with a `fixtures.tsx`;
the helpers more than one suite uses are in `src/neutral/` (`timing.ts` for frames, fake-timer
ticks and spy readers, `media.ts`, `click.ts`). A suite written before its component exists
(`transfer-list`, `masked-input`, `currency-input`, `textarea-autosize`, `week-calendar`,
`week-picker`, `sortable-list`, `json-tree-view`, `infinite-scroll`, `overflow-list`, `visually-hidden`, `skip-nav-link`, `live-announcer`, `hotkeys`, `presence`, `popconfirm`) reads the
component from the module's namespace and skips while it is missing. `currency-input` takes its input-event helpers
from Masked Input's `fixtures.tsx`, `week-picker` its grid and text helpers from Week Calendar's,
`sortable-list` its pointer, key and time helpers from Scheduler's and its form and listener helpers
from Transfer List's, `json-tree-view` its clipboard stubs from Clipboard's, and `infinite-scroll`
its key and time helpers from Scheduler's and its scroll and Virtualizer helpers from the
Virtualizer's, and `overflow-list` has fixtures of its own (a Root of set size, Items of 50 px, an
Indicator that grows with its count, and Toolbar, Tabs and Breadcrumb compositions; most of its
cases read layout and run in Chromium only), and `visually-hidden` has fixtures of its own (the part,
an icon button, a link with a hidden suffix, labels, a positioned scroller; its geometry cases run in
Chromium only), and `skip-nav-link` has fixtures of its own (a page frame with the part first, a
header and a `main`; targets that are a heading, a control, a disabled button, added or replaced
later; two links; a scrolling page with a sticky header; a shadow host; the scroll cases, the focus
ring and the inert and hidden targets run in Chromium only), and `live-announcer` has fixtures of its
own (a lone part; a root part and a part in a section with a button; two parts in sibling sections; a
part in a native `<dialog>`; a modal Dialog; a part in an open shadow root; it runs on a fake clock,
and only the `showModal()` case runs in Chromium alone), and `hotkeys` has fixtures of its own (no
part: it reads `registerHotkey`, `matchesHotkey`, `isValidHotkey` and `getHotkeyKeys` from the
module's namespace; a page with a control of each kind the key rules name, a host that registers in
the framework's mount effect, an open Menu, a modal Dialog, plain elements outside the framework for
the `control` and shadow root cases; `Mod` is stood in for by mocking `platform.os.apple`, and the
native `showModal()` case runs in Chromium alone), and `presence` has fixtures of its own (a Presence
holding a text, a button and an optional input, next to a button of the page; one inside a
`display: none` ancestor; one inside another; one a page button toggles, for hydration; a
`MutationObserver` log that records the part's attributes after each batch of writes, and a sampler
that records them at each frame, so "in one commit" and "no frame without" are asserted on records;
the frame cases run on a fake clock, and the cases that need real transitions, keyframes and Web
Animations run in Chromium only, pausing and finishing the animation themselves), and `popconfirm`
has fixtures of its own (a Popconfirm between two buttons; one in a Dialog, one in a Menu item, one
that a handle opens from three row Triggers and a confirm removes; wrappers that close it from the
app and remove it from the tree; a deferred promise and a thenable the test settles; trackers for the
unhandled rejections, the uncaught errors and the warnings, which keep the runner from reporting
what the case expects; Popover's shared popup, positioner, focus and detached-trigger suites run on
it, the multi-trigger one non-modal; the menu case runs in Chromium alone). The
month and year family (`month-calendar`, `month-range-calendar`, `year-calendar`,
`year-range-calendar`, `month-field`, `year-field`, `month-picker`, `month-range-picker`,
`year-picker`, `year-range-picker`, and `calendar-views` and `date-picker-views` for the views the
Calendar and DatePicker gain) is written the same way and shares its fixtures, text formatters and
two shared groups through `src/neutral/calendarUnitSuite.tsx`. `time-picker` and `time-range-picker` are written the same way, with their own fixture in
`src/time-picker/TimePicker.test.tsx`. `sidebar` has its fixture in `src/sidebar/fixtures.tsx`
(the hero's tree, `stubDrawer` for the drawer query) and its cases in `src/sidebar/Sidebar.test.tsx`. `lightbox` has its fixture in `src/lightbox/fixtures.tsx`
(a gallery of four items, `drag` for a touch swipe on the Viewport) and its cases in
`src/lightbox/Lightbox.test.tsx`. `calendar-heatmap` has its fixture in
`src/calendar-heatmap/fixtures.tsx` (March 2026 from the Grid's layout, a Legend of five levels and
the ActiveDay) and its cases in `src/calendar-heatmap/CalendarHeatmap.test.tsx`.
`availability-grid` has its fixture in `src/availability-grid/fixtures.tsx` (Monday to Wednesday,
09:00 to 12:00, a Legend of five and the ActiveCell, with stubbed cell rects in jsdom for pointer
drags) and its cases in `src/availability-grid/AvailabilityGrid.test.tsx`.

`inline-completion` has its fixture in `src/inline-completion/fixtures.tsx` (a Root with an Input, a Ghost and an
Accept, a `suggestionAction` the test settles, and helpers that edit the value, press a key, move the caret and
compose) and its cases in `src/inline-completion/InlineCompletion.test.tsx`; the undo and layout cases run in the
browsers only.
`prompt-input` has its fixture in `src/prompt-input/fixtures.tsx` (a Root with an Input and a Submit,
and helpers to type, press a key and place the caret) and its cases in
`src/prompt-input/PromptInput.test.tsx`.
`image-compare` has its fixture in `src/image-compare/fixtures.tsx` (a 200 by 100 Root with both
layers, the Divider and a named Handle, a controlled variant, and pointer helpers that compute
each point from the Root's box) and its cases in `src/image-compare/ImageCompare.test.tsx`.
`truncated-text` has its fixture in `src/truncated-text/fixtures.tsx` (a Text and a Popup in a box of a
set width between two buttons, and a stand-in for layout and `ResizeObserver` in jsdom) and its cases in
`src/truncated-text/TruncatedText.test.tsx`; the real layout, pointer and clipboard cases run in the
browsers only.
`bottom-navigation` has its fixture in `src/bottom-navigation/fixtures.tsx` (a named Root of three Items, each a
Link with an Icon and a Label, the Inbox with a Badge, an Item with a trigger and no Link, an Extra Item, a
scroller whose position the test sets, a stand-in for the Root's `offsetHeight` and `ResizeObserver` in jsdom, and
the visual viewport, the layout viewport and the VirtualKeyboard API as the test sets them) and its cases in
`src/bottom-navigation/BottomNavigation.test.tsx`.
`repeater` has its fixture in `src/repeater/fixtures.tsx` (a list of three rows, each with a Handle, a
Fieldset with a required Field, both MoveButtons and Remove, then Add and Undo; variants with radios, a
nested Repeater, a controlled value and a Form) and its cases in `src/repeater/Repeater.test.tsx`.

`swipe-actions` has its fixtures in `src/swipe-actions/fixtures.tsx` (a Row with Pin at the start, Archive and Delete
at the end and a link, an input and the Trigger in its Content; a page with a button before and after; pointer
helpers for a slow drag; in jsdom the widths are the fixtures') and its cases in
`src/swipe-actions/SwipeActions.test.tsx`; real touch and mouse input is tested in `ui-dom`.

`drill-down-menu` has its fixture in `src/drill-down-menu/fixtures.tsx` (a named Root with the root
Level, `men` with `shoes` below it and `sale` beside it, the fixtures' own CSS that slides the Levels, and a
stand-in for `offsetHeight` and `ResizeObserver` in jsdom) and its cases in
`src/drill-down-menu/DrillDownMenu.test.tsx`; focus under the slide, Tab, scroll and the measured height run in
the browsers only.

`section-nav` has its fixture in `src/section-nav/fixtures.tsx` (a named Root of Links with an
Indicator, plain or as a sideways scrolling strip, an entry with a trigger and no Link, the More
composition with Overflow List and Popover, and the stylesheet every case reads) and its cases in
`src/section-nav/SectionNav.test.tsx`; the Indicator's place, the scroll and the overflow edges run in
the browsers only.
`sticky` has its fixture in `src/sticky/fixtures.tsx` (a banner and a header above rows and a bar below,
in the page or in a scroller, the fixtures' own CSS that pins them, a reveal bar, a back-to-top link,
nested scrollers, a popup portaled out of a layer and a shadow host) and its cases in
`src/sticky/Sticky.test.tsx`; what a position or a scroll decides runs in the browsers only.
`animated-image` has its fixture in `src/animated-image/fixtures.tsx` (a Root with the PlayControl, the Image and the
Still, a controlled variant, stand-ins for a loaded `img` and for the canvas, and the animated files of
`packages/ui-dom/test/fixtures/animated-image/`) and its cases in `src/animated-image/AnimatedImage.test.tsx`; what
is drawn on the canvas is read in the browsers only.

`table-of-contents` has its fixture in `src/table-of-contents/fixtures.tsx` (the list above a 400 px scroll
container of sections, one with three short sections at the end, a shadow host, and the sizes and
places jsdom cannot lay out) and its cases in `src/table-of-contents/TableOfContents.test.tsx`; real
jumps, keys and scroll insets run in the browsers only.
`color-mode` is state, not a component: `src/color-mode/fixtures.tsx` has a Reader of the store's state, the three
recipe controls (SegmentGroup, Menu radio items, Toggle) and stand-ins for the system's scheme and another tab,
and its cases are in `src/color-mode/ColorMode.test.tsx`. Each adapter's `test/neutral` has a `ColorModeHost`
that calls its `useColorMode`.
`header` has its fixture in `src/header/fixtures.tsx` (a shop header of a static, a sticky and a hide Row
with a jump link and a search, one to three Rows of any policy, the fixtures' own CSS that pins and moves
them, and a page or a scroller under it) and its cases in `src/header/Header.test.tsx`; what a scroll
decides runs in the browsers only.
`stories` has its fixture in `src/stories/fixtures.tsx` (a Root named Lisbon with every part and three Items,
each optionally holding a `video`, a fake clock and a stand-in for `IntersectionObserver`) and its cases in
`src/stories/Stories.test.tsx`; media elements are faked as in Media Player.

`announcement-banner` has its fixture in `src/announcement-banner/fixtures.tsx` (a Root with an outage above a
release, each an Item with a Close, buttons before and after it, a Root pinned by Sticky above a header, and
helpers that read what is shown and stored, dismiss from another tab and run the server's script) and its cases
in `src/announcement-banner/AnnouncementBanner.test.tsx`; the transitions and Sticky run in the browsers only.
`log` has its fixtures in `src/log/fixtures.tsx` (a named Log of fixed-height lines with its JumpToEnd
and Status, one with a Collapsible near the end, and one windowed by a Virtualizer) and its cases in
`src/log/Log.test.tsx`; jsdom releases it through `following`, and everything that reads a scroll
position runs in a browser, where `wheelOver` (`browser-commands.mts`) turns the real wheel.
`message-thread` has its fixtures in `src/message-thread/fixtures.tsx` (a named thread built from the
rows of its messages, a turn whose replies change with its branch, one paged by InfiniteScroll without
its Feed and one windowed by a Virtualizer) and its cases in `src/message-thread/MessageThread.test.tsx`;
following and the scroll pauses are `log`'s, and everything that reads a scroll position runs in a
browser.
`link-card` has its fixture in `src/link-card/fixtures.tsx` (a Card of a Root, a Link in a heading and a paragraph
of surface text, and helpers that dispatch and record clicks, spy on `window.open` and select text) and its cases
in `src/link-card/LinkCard.test.tsx`; the cases with a real pointer and keyboard run in a browser only.
`loading-overlay` has its fixture in `src/loading-overlay/fixtures.tsx` (a Root between two buttons
whose Content has two inputs and a button and whose Overlay has a Cancel button; one nested in
another, one in a modal Dialog, ones with a part missing or misplaced, one a button toggles for
hydration, a fake clock of the timers, the frames and `performance.now`, and an exit animation the
test ends) and its cases in `src/loading-overlay/LoadingOverlay.test.tsx`; the layout, Tab and press
cases run in the browsers only.
`alphabet-index` has its fixtures in `src/alphabet-index/fixtures.tsx` (a 300 px scroller with 400 px Sections for A, C, D
and F and a fixed List of seven 20 px letters, a grouped Virtualizer of twelve letters in place of the Sections,
the boxes jsdom does not lay out, and pointer helpers) and its cases in `src/alphabet-index/AlphabetIndex.test.tsx`;
the Virtualizer cases run in the browsers only.

`wheel-picker` has its fixture in `src/wheel-picker/fixtures.tsx` (a named Root with an Indicator and labelled
hour and minute columns, a stand-in in jsdom for the layout and the scrolling the parts read, and helpers that
scroll, press and drag) and its cases in `src/wheel-picker/WheelPicker.test.tsx`; the geometry, the mouse wheel
and the hidden-picker cases run in a browser only.

`search-highlight` has its fixtures in `src/search-highlight/fixtures.tsx` (a Root with a Search, Count,
Previous, Next and a Content; folds, a windowed list by hand and one of a Virtualizer, a scroller, and a
stand-in for the Highlight API, which jsdom lacks) and its cases in
`src/search-highlight/SearchHighlight.test.tsx`; scrolling runs in the browsers only.

`reasoning-disclosure` has its fixtures in `src/reasoning-disclosure/fixtures.tsx` (a block of a Trigger
with a Time, a Panel with a Viewport of fixed-height lines and a Status, one inside a Log, a fake
clock of the timers, the frames, `Date` and `performance.now`, and helpers that press, focus, select
and reveal) and its cases in `src/reasoning-disclosure/ReasoningDisclosure.test.tsx`; what reads a
scroll position runs in the browsers only.

`payment-card` has its fixture in `src/payment-card/fixtures.tsx` (a Form holding the Root with the
Number, Expiry and Cvc, each in a Field of its own with its errors, the Brand in the Number's
description, and a controlled variant) and its cases in `src/payment-card/PaymentCard.test.tsx`; the
input-event helpers are Masked Input's.

`list-detail` has its fixtures in `src/list-detail/fixtures.tsx` (a Root of a List of three Items and a
Detail with Back, a Title, a field and Empty, in a box whose width a container query reads; rows of
the app's own, a URL per item over the History API, and a Splitter between the panes) and its cases
in `src/list-detail/ListDetail.test.tsx`; jsdom has no layout, so a stand-in paints the panes from
`data-view`, and the tab order, the scroll and the Splitter sizes run in a browser only.

`duration-field` has its fixtures in `src/duration-field/fixtures.tsx` (a named Root with its Input and
Clear) and its cases in `src/duration-field/DurationField.test.tsx`; the segment keys it shares are in
`DateField.test.tsx`.
`phone-input` has its fixture in `src/phone-input/fixtures.tsx` (a Field with a label, the Trigger with
its Flag, Value, CallingCode and Icon, the Input and a popup with a Search and a List of the thirteen
regions of `ui-core`'s numbering fixture, every part found by `data-testid`, and helpers that focus,
click and read the hidden input) and its cases in `src/phone-input/PhoneInput.test.tsx`.
`save-bar` has its fixture in `src/save-bar/fixtures.tsx` (a profile and a billing Form before a bar, one case
of each form control, and helpers to type, press and hand the save shortcut) and its cases in
`src/save-bar/SaveBar.test.tsx`; `src/save-bar/SaveBarBaseline.test.tsx` holds what a save and a reset
leave in the controls of a watched Form.

`rolling-number` has its fixture in `src/rolling-number/fixtures.tsx` (a Root in a wrapper, readers of its
slots and glyphs, a log of an element's texts and an animation the test ends) and its cases in
`src/rolling-number/RollingNumber.test.tsx`; the transition, baseline, order, box and copy cases run in the
browsers only.
`treegrid` has its fixture in `src/treegrid/fixtures.tsx` (a file tree with a parent whose children
are not loaded, a Name column whose RowHeader holds the RowToggle and an optional RowCheckbox, a
Size column, an optional Actions column with two buttons, and a virtualized grid of a hundred files
whose window follows `onRowHighlighted`) and its cases in `src/treegrid/Treegrid.test.tsx`; it runs
on every adapter.

`camera-capture` has its fixture in `src/camera-capture/fixtures.tsx` (a Root with every part, and `installCamera`, a
fake `mediaDevices` whose requests the test grants or refuses: fake tracks and a stubbed canvas in jsdom, real tracks
of a canvas stream in a browser) and its cases in `src/camera-capture/CameraCapture.test.tsx`; the frame that is
written into the file and the displayed state of the Root run in a browser only.

`menu` also has `src/menu/MenuFilterReorder.test.tsx` (BN-618): a reorder of the items under an empty filter
query clears the highlight, the case of dom's `bindList` observer.

`knownDivergences` skips the tests an adapter's API cannot express. `UPSTREAM_BROWSER_RACES`
skips, in every adapter's browser runs and in `react-next-upstream`'s, the upstream tests that
race the browser themselves (each entry names its race; jsdom still runs them).
`packages/ui-react/vitest.config.mts` adds the ones only React's act warnings make racy.

A test that lists an element's attributes exactly reads them through `renderedAttributeNames`
(`src/neutral/hydration.ts`), which leaves out the hydration keys a server renderer adds (Solid's
`_hk`, `data-hk`).

`voice-recorder` has its fixture in `src/voice-recorder/fixtures.tsx`: a fake microphone, `MediaRecorder` and
`AudioContext` installed by `installMedia()`, the clock the recorder reads moved by `advance()`, and the recorder
alone, in a Field and Form, a Dialog, a Media Player and a Prompt Input. Its tests are in
`src/voice-recorder/VoiceRecorder.test.tsx`.

`src/primitive/DataSlot.test.tsx` checks the `data-slot` of each part (decision 90) in the five
frameworks. A part the default tree of `src/ssr-html/builders.tsx` renders is read there (`UNSHOWN`
lists the ones it leaves out); each of the others is shown by a scene in `src/primitive/scenes.tsx`
(a builder with props, or a tree of its own, with an `act` step for what needs a typed key or a
click, and `browser: true` for what only a browser lays out) and read in that scene, or listed in
`UNREACHED` with the reason a scene cannot show its value (a part that renders no `data-slot`, which
the docs rows still name).

`citation` has its fixture in `src/citation/fixtures.tsx` (two Triggers and any NoteRefs in a paragraph, a popup with
a page per source, and the list with a back link per entry; a streaming variant and one in a Dialog) and its
cases in `src/citation/Citation.test.tsx`; the scroll-container and Dialog cases run in the browsers only.

This package is a port of [Base UI](https://github.com/mui/base-ui) and is not affiliated with or
endorsed by MUI. Base UI is MIT licensed, Copyright (c) 2019 Material-UI SAS; this package keeps
that notice and adds its own in [`LICENSE`](./LICENSE).
