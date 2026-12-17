# Changelog

## 0.6.0

New component: Treegrid, a table whose rows open into nested rows, with arrow-key navigation over rows and cells, children loaded on demand, cascading selection, sorting and virtualized rows. SegmentGroup, Rating, Editable, SortableList and TagsInput take an async `valueChangeAction`: the new value shows while it saves, and a failure brings back the last saved one. A DataTable named by its Caption takes an `aria-label` bound after the first render.

## 0.5.0

New components: PromptInput, a chat composer with a growing textarea, attachments, submit and stop, and a submit action whose updates stream as they arrive; ImageCompare, a before-and-after slider over two images driven by a native range input; and PhoneInput, a telephone field with a country picker, as-you-type formatting and an E.164 value, its metadata from the new @hamur/phone-data. Popup triggers run one effect pass instead of several.

## 0.4.0

New components: Sidebar, an app shell that collapses to an icon rail or hides, resizes, becomes a drawer on narrow screens and remembers its state, applied before the first paint; TimePicker and TimeRangePicker; Lightbox, a modal image and video viewer with zoom, pan, swipe and a slideshow; and CalendarHeatmap, a grid of days with levels, a legend and single or range selection. EmojiPicker shows the group a category jumps to while an emoji far away has focus.

## 0.3.0

EmojiPicker search matches the start of a word, so "cat" no longer finds "telephone" through "communication"; text in scripts written without spaces still matches anywhere. Pass `filter` to the Root to keep the old matching. Page Down pages by measured rows when the viewport has no layout height.

## 0.2.0

New components: AgentAvatar, a face that shows what an agent is doing, and EmojiPicker, with its data from `@hamur/emoji-data`. Async actions: Checkbox, Checkbox Group, Toggle, Toggle Group, Radio Group, Tabs, Select, Combobox, Slider, Number Field, Button and Form take an async action and show its pending state, keep an optimistic value and report `actionError`.

## 0.1.0

First release: the Angular adapter, standalone directives with signals and one entry point per component (`@hamur/ui-angular/<component>`), published partially compiled, on `@hamur/ui-core` and `@hamur/ui-dom`.
