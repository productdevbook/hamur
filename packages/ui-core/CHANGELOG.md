# Changelog

## 0.8.0 (2026-12-24)

Thirty-two new components, from a page header to a voice recorder, and a long press that works with a pen.

### Breaking Changes

- ContextMenu opens on a long press through Pointer Events instead of touch events, so a pen works too. If you stop the long press in a `touchstart` handler, do it in `pointerdown`. Tests that fire touch events fire pointer events (`pointerType: 'touch'`, `isPrimary: true`, `button: 0`). The event of the open is a `pointerdown` or a `contextmenu`, never a `TouchEvent`.
- A form reset is handled in the next task, not at once, so that a reset the app cancels keeps the values. Right after `form.reset()`, `new FormData(form)` can still read the old values, and a value you set in the same task can be overwritten. Wait for the change before you read the form or load another record. Web components take the reset when the browser accepts it.
- FileUpload with a controlled `value` forgets the list of an add right after it. If you set `value` later, for example once an upload has finished, an add made in between no longer brings the earlier file. Set `value` as soon as the change is reported, and keep the state of the upload apart.
- Tabs and SegmentGroup: the `right` and `bottom` variables of the indicator no longer include the overflow of a positioned list. If your CSS corrects them, remove the correction.
- PromptInput and Treegrid in Vue: types only. A submit handler of `PromptInput.Root` takes the message (`text` and `files`) and the event details in place of a DOM `SubmitEvent`; call `cancel()` on the details. The default slot of `Treegrid.Body` gives `rows` instead of `state`.
- EmojiPicker in Solid: types only. `EmojiPicker.Search` checks the native attributes of an input. Give a value that fails the type it asks for, such as a string for `placeholder`.

### New components

- **Sticky**: an element that stays at the edge of its scroll container, says when it is stuck, stacks with others and keeps focus and jumps clear of what it covers.
- **Header**: a page header of one or more rows, each of which stays, leaves with the page, hides on the way down or gets compact.
- **ColorMode**: the reader's light, dark or system choice, kept in `localStorage` or a cookie and applied before the first paint. It is a store, with no element of its own.
- **Log**: a region for lines that keep arriving, such as build output. It follows its end, stops when the reader scrolls away and says how much is new.
- **LinkCard**: a card or row whose whole surface follows the one link inside it, while its text stays selectable and its own controls work.
- **LoadingOverlay**: covers a region while it loads, blocks it for every input and gives the focus back afterwards.
- **SectionNav**: a row of links to the sections of one place, with the current one marked and an indicator that moves between them.
- **TableOfContents**: the "On this page" list of links that marks the section being read.
- **TruncatedText**: text cut to its box, at the end, after some lines or in the middle, that shows the whole string only when it is really cut.
- **DurationField**: a length of time typed in segments, such as 1 hr 30 min, with an ISO 8601 value.
- **DrillDownMenu**: a navigation of many levels, shown one level at a time with a way back.
- **SwipeActions**: a list row that slides aside to uncover actions, which a button and keys reach too.
- **AnimatedImage**: an animated picture with a button that stops it. It starts stopped for a reader who prefers reduced motion.
- **ListDetail**: a list and the thing picked from it, side by side or one at a time as your CSS decides.
- **ZoomableView**: a box that zooms and pans a picture or a drawing by wheel, gesture, key or button.
- **AnnouncementBanner**: one message at a time above a page, by priority, with dismissals that are kept and do not flash on the next load.
- **Stories**: timed items one after another, with a bar for each, hold to pause, and video or audio that sets the pace.
- **CameraCapture**: a live camera picture, a photo of it, a look at the photo and a `File`.
- **PaymentCard**: the number, expiry date and security code of a card, formatted as they are typed and sharing one brand.
- **MessageThread**: a conversation with grouped messages, day separators, an unread marker and alternative replies.
- **RollingNumber**: a number whose digits roll to the new value.
- **TokenField**: experimental; a line of text with tokens inside it, such as people or commands.
- **ReasoningDisclosure**: the thinking or tool call of a reply, open while it streams, folded when it is done, with the time it took.
- **InlineCompletion**: a suggestion as grey text after the caret, taken whole, by word or by line. It works in PromptInput too.
- **SearchHighlight**: find in content, with a count, previous and next, also in folded content and windowed lists.
- **AvailabilityGrid**: days by time slots on which people paint when they are free, and the answers of a group as a heat view.
- **VoiceRecorder**: records, pauses and plays back a voice message, as a form value or an attachment of PromptInput.
- **Repeater**: form rows that are added, removed and moved, with names, focus and errors that follow their row.
- **SaveBar**: shows that forms have unsaved changes, saves or discards them together and guards leaving the page.
- **WheelPicker**: columns that scroll and snap to a value, such as a time or a date.
- **Citation**: numbered markers in a text, a popup with their sources, and a source list that links back.
- **AlphabetIndex**: a strip of letters that jumps to the sections of a long list, also a virtualized one.

### Improvements

- Popover takes `announce`: a press opens a short note that is read out while the focus stays on the trigger.
- Splitter: `step` and `largeStep` take units, such as `10px`, and the details of a change have `getSizeInPixels(panel)`.
- Slider has `--slider-range-start` and `--slider-range-end`, so CSS can draw over the chosen range, as in the new histogram example.
- MediaPlayer takes `duration`, the length of a file that does not report one. The server HTML shows it too. In Angular the input is `fallbackDuration`.
- FileUpload has `actionsRef` with `add(files)`, which runs the checks of a picked file.
- Virtualizer with `anchor="end"` stays at its end when its scroller changes size.
- Nuxt: pages load less code when they use single parts of the date and time pickers, and the app's own composables win over the module's. `useColorMode` also gives way to the one of `@nuxtjs/color-mode` or VueUse.

### Fixes

- The action props (`clickAction`, `submitAction`, `valueChangeAction`, `valueCommittedAction`) run in production builds of Vite, webpack and Rollup, which dropped them without a word.
- Slider and AngleSlider have their name in the server HTML when the Label comes before the thumb.
- Slider gives the focus back after a key only once the new value is in the page.
- ImageCropper keeps Ctrl or Cmd with the wheel from zooming the page at a zoom limit.
- Tooltip waits for its delay again after the trigger of an earlier tooltip was removed.
- Timer: a negative `add` changes nothing. It could complete a paused countdown.
- InfiniteScroll keeps a scroll the reader makes while older items load at the start.
- OverflowList no longer causes ResizeObserver loop errors when its More button changes the height.
- CalendarHeatmap's legend shows no range for a level that no value can reach.
- BottomNavigation no longer collapses or expands when content loads above the reader.
- MaskedInput, CurrencyInput and PhoneInput apply an edit once when the browser cannot cancel it.
- DataTable, Treegrid and GridList tell a press on a row from one on a control or on selected text, also in slots and shadow roots.
- Popover: removing one trigger no longer cancels the pending hover of another.
- Popover, Menu and Tooltip stay closed when their trigger is disabled during the hover delay.
- Avatar keeps an image that loads while the old one leaves.
- AngleSlider and ImageCompare ask again for a value the app refused.
- Lightbox autoplay goes on after a refused change, and runs when the Lightbox is open from the start.
- Clipboard is ready again after it was hidden while copying or before its status timed out.
- Tour goes on when a step it waits for, or one before it, is removed.
- Toast: a hovered toast stays open, also after an earlier one left under a moving pointer.
- Scheduler ends a keyboard grab when its event is removed.
- Stepper completes a step, moves the focus and announces the new one only once the value is there.
- Splitter keeps the sizes of the app when the app refuses a change and the container is resized.
- MaskedInput and CurrencyInput undo and redo an edit again after the app refused it.
- Typing with an input method works again when the input is replaced during a composition: SearchField, TagsInput, MentionInput, TokenField, OTPField, Combobox, Autocomplete and the Menu filter.
- Tabs and SegmentGroup in Angular: the indicator no longer keeps its place from the server HTML when the page changed before hydration.
- Vue: a part whose rendered component is absent at first works once it appears.
- Web components: SearchField, Tree, TreeSelect, Input and JsonTreeView upgrade and move without losing text, rows or focus.
- Entries with action props grow by about 1.4 kB gzip, the code that was missing, and some others by about 1%.

## 0.7.0 (2026-12-19)

Bottom Navigation arrives: the bar at the bottom of a phone-sized screen.

### New components

- **BottomNavigation**: a bar of three to five links to an app's main pages, with icons, labels and badges. It can collapse as the page scrolls, marks itself while the on-screen keyboard is open so your CSS can hide it, and publishes its height, safe area included, as `--bottom-navigation-height`.

## 0.6.0 (2026-12-17)

Treegrid arrives, and five more controls save to a server on their own.

### New components

- **Treegrid**: a table whose rows open into nested rows, with arrow-key navigation over rows and cells, children loaded on demand, cascading selection, sorting and virtualized rows.

### Improvements

- SegmentGroup, Rating, Editable, SortableList and TagsInput take an async `valueChangeAction`: the new value shows while it saves, and a failure brings back the last saved one.

## 0.5.0 (2026-12-15)

Three new components, for chat, images and phone numbers.

### New components

- **PromptInput**: a chat composer with a growing textarea, attachments, submit and stop, and a submit action whose updates stream as they arrive.
- **ImageCompare**: a before-and-after slider over two images, driven by a native range input.
- **PhoneInput**: a telephone field with a country picker, as-you-type formatting and an E.164 value. Its metadata comes from the new `@hamur/phone-data`.

### Improvements

- Popup triggers run one effect pass instead of several.

## 0.4.0 (2026-12-13)

An app shell, time pickers, a media viewer and a heatmap of days.

### New components

- **Sidebar**: an app shell that collapses to an icon rail or hides, resizes, becomes a drawer on narrow screens and remembers its state, applied before the first paint.
- **TimePicker**: a time field with a popup that picks a time from a list.
- **TimeRangePicker**: a start and an end time with a popup that picks both in turn.
- **Lightbox**: a modal image and video viewer with zoom, pan, swipe and a slideshow.
- **CalendarHeatmap**: a grid of days with levels, a legend and single or range selection.

### Fixes

- EmojiPicker shows the group a category jumps to while an emoji far away has focus.

## 0.3.0 (2026-12-12)

EmojiPicker search finds what you mean.

### Behavior changes

- EmojiPicker search matches the start of a word: every word typed has to start a word of the emoji's name, tags or shortcodes, so "cat" no longer finds "telephone" through "communication". Text in a script written without spaces (Han, Hiragana, Katakana, Thai, Lao, Khmer, Myanmar, Tibetan, Bopomofo) still matches anywhere. To keep matching the middle of a word, pass `filter` to the Root.

### Fixes

- Page Down pages by measured rows when the viewport has no layout height.

## 0.2.0 (2026-12-11)

Controls that save to a server, and two new components.

### New components

- **AgentAvatar**: a face that shows what an agent is doing.
- **EmojiPicker**: a searchable grid of emoji with categories, skin tones and recent ones. Its data comes from `@hamur/emoji-data`.

### Improvements

- Checkbox, Checkbox Group, Toggle, Toggle Group, Radio Group, Tabs, Select, Combobox, Slider, Number Field, Button and Form take an async action: they show its pending state, keep an optimistic value and report `actionError`.

## 0.1.0 (2026-12-10)

First release. The logic of every component is written once in `@hamur/ui-core` and `@hamur/ui-dom`, and an adapter renders it in React, Vue, Svelte, Angular, Solid and as web components, with one entry point per component.
