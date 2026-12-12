# Changelog

## 0.3.0

EmojiPicker search matches the start of a word, so "cat" no longer finds "telephone" through "communication"; text in scripts written without spaces still matches anywhere. Pass `filter` to the Root to keep the old matching. Page Down pages by measured rows when the viewport has no layout height.

## 0.2.0

New components: AgentAvatar, a face that shows what an agent is doing, and EmojiPicker, with its data from `@hamur/emoji-data`. Async actions: Checkbox, Checkbox Group, Toggle, Toggle Group, Radio Group, Tabs, Select, Combobox, Slider, Number Field, Button and Form take an async action and show its pending state, keep an optimistic value and report `actionError`.

## 0.1.0

First release: the DOM layer of hamur UI (focus management, dismissal, positioning, scroll lock and popup controllers), published for the adapters to build on.
