# Message Thread

A conversation with author names, timestamps and a divider for unread messages.

## Usage

Name `MessageThreadViewport`. Give each `MessageThreadMessage` a stable `messageId`, put the text in `MessageThreadBody` and set `own` on your replies. For alternate replies, group the branch controls in `MessageThreadBranches`. The headless [Message Thread](/docs/message-thread) formats dates, follows the conversation and announces new messages.

## Examples

| Example | Shows                                                        |
| ------- | ------------------------------------------------------------ |
| Default | Read a conversation, scroll up and jump to the latest reply. |
