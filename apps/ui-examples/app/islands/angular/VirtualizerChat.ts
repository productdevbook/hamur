import { Component, signal } from '@angular/core'
import {
  LogContent,
  LogItem,
  LogJumpToEnd,
  LogRoot,
  LogStatus,
  LogViewport,
} from '@hamur/ui-angular/log'
import { Virtualizer, VirtualizerItem, VirtualizerRow } from '@hamur/ui-angular/virtualizer'

const TOTAL = 1000
const PAGE = 30
const range = (first: number, last: number) =>
  Array.from({ length: last - first + 1 }, (_, index) => first + index)

@Component({
  selector: 'virtualizer-chat-example',
  imports: [
    Virtualizer,
    VirtualizerItem,
    VirtualizerRow,
    LogRoot,
    LogViewport,
    LogContent,
    LogItem,
    LogJumpToEnd,
    LogStatus,
  ],
  template: `
    <div class="stack">
      <div hamurLogRoot class="log-box">
        <div
          #viewport
          hamurLogViewport
          class="virtualizer-chat"
          style="height: 300px"
          aria-label="Messages"
        >
          <div hamurLogContent>
            <div
              hamurVirtualizer
              anchor="end"
              [items]="messages()"
              [itemHeight]="68"
              [scrollElement]="viewport"
              (startReached)="loadOlder()"
            >
              <ng-template hamurVirtualizerItem let-id let-props="props">
                <div
                  hamurLogItem
                  [hamurVirtualizerRow]="props"
                  class="virtualizer-message"
                  [attr.data-author]="people[id % 2]"
                >
                  <span class="virtualizer-row-meta">{{ people[id % 2] }} · #{{ id }}</span>
                  <span>{{ lines[id % lines.length] }}</span>
                </div>
              </ng-template>
            </div>
          </div>
        </div>
        <button hamurLogJumpToEnd class="button log-jump"></button>
        <div hamurLogStatus></div>
      </div>
      <p class="muted">Loaded {{ messages().length }} of {{ total }} messages</p>
    </div>
  `,
})
export default class Example {
  people = ['Ada', 'Grace']
  lines = [
    'Did the nightly build pass?',
    'Yes, all green.',
    'The flaky upload test failed once, then passed on the retry. I opened an issue so we stop ignoring it.',
    'Thanks!',
    'Can you look at the preview before the review this afternoon?',
  ]
  total = TOTAL.toLocaleString('en-US')
  messages = signal(range(TOTAL - PAGE + 1, TOTAL))

  loadOlder() {
    const current = this.messages()
    if (current[0] > 1) {
      this.messages.set([...range(Math.max(1, current[0] - PAGE), current[0] - 1), ...current])
    }
  }
}
