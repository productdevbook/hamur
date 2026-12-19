# Changelog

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
