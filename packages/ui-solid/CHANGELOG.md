# Changelog

## 0.2.0

New components: AgentAvatar, a face that shows what an agent is doing, and EmojiPicker, with its data from `@hamur/emoji-data`. Async actions: Checkbox, Checkbox Group, Toggle, Toggle Group, Radio Group, Tabs, Select, Combobox, Slider, Number Field, Button and Form take an async action and show its pending state, keep an optimistic value and report `actionError`.

## 0.1.0

First release: the Solid 2 adapter, one entry point per component (`@hamur/ui-solid/<component>`) with the JSX preserved under the `solid` condition, on `@hamur/ui-core` and `@hamur/ui-dom`.
