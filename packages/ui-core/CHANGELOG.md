# Changelog

## Unreleased

EmojiPicker search matches the start of a word. Every word typed has to start a word of the emoji's name, tags or shortcodes, so "cat" no longer finds "telephone" through "communication". Text in a script written without spaces (Han, Hiragana, Katakana, Thai, Lao, Khmer, Myanmar, Tibetan, Bopomofo) still matches anywhere, decided by the typed word's characters. Migration: an app that relied on matching the middle of a word passes `filter` to the Root.

## 0.2.0

New components: AgentAvatar, a face that shows what an agent is doing, and EmojiPicker, with its data from `@hamur/emoji-data`. Async actions: Checkbox, Checkbox Group, Toggle, Toggle Group, Radio Group, Tabs, Select, Combobox, Slider, Number Field, Button and Form take an async action and show its pending state, keep an optimistic value and report `actionError`.

## 0.1.0

First release: the framework-agnostic logic of hamur UI (props, state attributes, stores and state machines of every component), published for the adapters to build on.
