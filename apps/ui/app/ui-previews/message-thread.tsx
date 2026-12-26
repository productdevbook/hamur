import {
  MessageThread,
  MessageThreadAuthor,
  MessageThreadBody,
  MessageThreadContent,
  MessageThreadDateSeparator,
  MessageThreadJumpToEnd,
  MessageThreadMessage,
  MessageThreadStatus,
  MessageThreadTime,
  MessageThreadUnreadMarker,
  MessageThreadViewport,
} from '@hamur/ui/react/message-thread'

export default function MessageThreadDemo() {
  return (
    <MessageThread className="w-96 max-w-full" locale="en-US" timeZone="UTC">
      <MessageThreadViewport aria-label="Design team">
        <MessageThreadContent>
          <MessageThreadDateSeparator date={1773133200000} />
          <MessageThreadMessage messageId="a">
            <MessageThreadAuthor>Ada</MessageThreadAuthor>
            <MessageThreadTime date={1773133200000} />
            <MessageThreadBody>Can you check the new cover?</MessageThreadBody>
          </MessageThreadMessage>
          <MessageThreadMessage messageId="b" own={true}>
            <MessageThreadAuthor>You</MessageThreadAuthor>
            <MessageThreadTime date={1773133380000} />
            <MessageThreadBody>The title is easier to read now.</MessageThreadBody>
          </MessageThreadMessage>
          <MessageThreadUnreadMarker />
          <MessageThreadMessage messageId="c">
            <MessageThreadAuthor>Ada</MessageThreadAuthor>
            <MessageThreadTime date={1773133500000} />
            <MessageThreadBody>Thanks! I’ll send it to the printer.</MessageThreadBody>
          </MessageThreadMessage>
        </MessageThreadContent>
      </MessageThreadViewport>
      <MessageThreadJumpToEnd />
      <MessageThreadStatus />
    </MessageThread>
  )
}
