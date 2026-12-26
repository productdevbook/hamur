import { Component } from '@angular/core'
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
} from '@hamur/ui/angular/message-thread/message-thread'

@Component({
  selector: 'ui-message-thread-demo',
  imports: [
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
  ],
  template: `
    <div uiMessageThread class="w-96 max-w-full" locale="en-US" timeZone="UTC">
      <div uiMessageThreadViewport aria-label="Design team">
        <div uiMessageThreadContent>
          <h3 uiMessageThreadDateSeparator [date]="1773133200000"></h3>
          <div uiMessageThreadMessage messageId="a">
            <span uiMessageThreadAuthor>Ada</span>
            <time uiMessageThreadTime [date]="1773133200000"></time>
            <div uiMessageThreadBody>Can you check the new cover?</div>
          </div>
          <div uiMessageThreadMessage messageId="b" [own]="true">
            <span uiMessageThreadAuthor>You</span>
            <time uiMessageThreadTime [date]="1773133380000"></time>
            <div uiMessageThreadBody>The title is easier to read now.</div>
          </div>
          <div uiMessageThreadUnreadMarker></div>
          <div uiMessageThreadMessage messageId="c">
            <span uiMessageThreadAuthor>Ada</span>
            <time uiMessageThreadTime [date]="1773133500000"></time>
            <div uiMessageThreadBody>Thanks! I’ll send it to the printer.</div>
          </div>
        </div>
      </div>
      <button uiMessageThreadJumpToEnd></button>
      <div uiMessageThreadStatus></div>
    </div>
  `,
})
export default class Example {}
