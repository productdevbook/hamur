# Token Field

Insert a suggestion as a single token in editable text.

## Usage

Set `items`, `trigger` and `itemToToken` on `TokenField`. Place a labelled `TokenFieldInput` before the portal. Inside the popup, use `TokenFieldCollection` to render a `TokenFieldItem` for each match and `TokenFieldEmpty` for no results. See the headless [Token Field](/docs/token-field) for the full API.

## Examples

| Example | Shows                         |
| ------- | ----------------------------- |
| Default | Type @ to mention a teammate. |
