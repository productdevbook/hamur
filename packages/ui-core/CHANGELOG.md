# Changelog

## 0.6.0

New component: Treegrid, a table whose rows open into nested rows, with arrow-key navigation over rows and cells, children loaded on demand, cascading selection, sorting and virtualized rows. SegmentGroup, Rating, Editable, SortableList and TagsInput take an async `valueChangeAction`: the new value shows while it saves, and a failure brings back the last saved one.

## 0.5.0

New components: PromptInput, a chat composer with a growing textarea, attachments, submit and stop, and a submit action whose updates stream as they arrive; ImageCompare, a before-and-after slider over two images driven by a native range input; and PhoneInput, a telephone field with a country picker, as-you-type formatting and an E.164 value, its metadata from the new @hamur/phone-data. Popup triggers run one effect pass instead of several.

## 0.4.0

New components: Sidebar, an app shell that collapses to an icon rail or hides, resizes, becomes a drawer on narrow screens and remembers its state, applied before the first paint; TimePicker and TimeRangePicker; Lightbox, a modal image and video viewer with zoom, pan, swipe and a slideshow; and CalendarHeatmap, a grid of days with levels, a legend and single or range selection. EmojiPicker shows the group a category jumps to while an emoji far away has focus.

## 0.3.0

EmojiPicker search matches the start of a word. Every word typed has to start a word of the emoji's name, tags or shortcodes, so "cat" no longer finds "telephone" through "communication". Text in a script written without spaces (Han, Hiragana, Katakana, Thai, Lao, Khmer, Myanmar, Tibetan, Bopomofo) still matches anywhere, decided by the typed word's characters. Migration: an app that relied on matching the middle of a word passes `filter` to the Root.

## 0.2.0

New components: AgentAvatar, a face that shows what an agent is doing, and EmojiPicker, with its data from `@hamur/emoji-data`. Async actions: Checkbox, Checkbox Group, Toggle, Toggle Group, Radio Group, Tabs, Select, Combobox, Slider, Number Field, Button and Form take an async action and show its pending state, keep an optimistic value and report `actionError`.

## 0.1.0

First release: the framework-agnostic logic of hamur UI (props, state attributes, stores and state machines of every component), published for the adapters to build on.
