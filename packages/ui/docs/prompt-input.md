# Prompt Input

A message composer: a growing text field with a send button that becomes a stop button while a reply is pending.

## Usage

Put a `PromptInputInput` (a `<textarea>`) and a `PromptInputSubmit` in `PromptInput` (a `<form>`). `submitAction` receives the text when the form is submitted and the Input empties; while its promise is pending the Submit shows a stop square and calls `onStop`. `submitMode`, `history`, `status`, `labels` and the rest come from the headless [Prompt Input](/docs/prompt-input). Put extra controls, such as an attach button, between the Input and the Submit; the Root wraps them onto their own row.

## Examples

| Example | Shows                                                     |
| ------- | --------------------------------------------------------- |
| Default | A composer that reports the message it sent below itself. |

## Notes

The Root is a bordered box that takes the focus ring when the Input is focused, and the Input is the [Textarea](/ui/components/textarea)'s without its own border. The Submit is a round icon [Button](/ui/components/button) with a send arrow and a stop square, one of which `data-action` shows. It is `aria-disabled` while there is nothing to send, never natively disabled, so it keeps its place in the tab order and keeps its name, which changes between "Send" and "Stop". Enter sends and Shift+Enter inserts a line break, unless `submitMode` says otherwise. Give the Input a label (WCAG 1.3.1, 4.1.2). This item takes Base UI's component ID as its slug and one name per Base UI part.
