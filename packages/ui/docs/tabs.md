# Tabs

Panels of content, one shown at a time, picked by a row of tabs.

## Usage

`Tabs` holds `TabsList` with a `TabsTrigger` per tab, and a `TabsContent` per panel; a trigger and its panel share a `value`, and the root's `defaultValue` or `value` picks the one shown. `variant="line"` on the list draws an underline in place of the filled background, and `orientation="vertical"` stacks the tabs and turns the arrow keys. The keyboard and the tab roles come from the headless [Tabs](/docs/tabs).

## Examples

| Example | Shows                                   |
| ------- | --------------------------------------- |
| Default | Account and Password tabs, each a card. |
