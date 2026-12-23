import { Component, computed, signal } from '@angular/core'
import { ListDetail } from '@hamur/ui-angular/list-detail'
import { Splitter } from '@hamur/ui-angular/splitter'

const MAILS = [
  {
    id: 'ada',
    sender: 'Ada Lovelace',
    subject: 'Engine notes',
    text: 'The notes on the engine are ready. Read the last table first.',
  },
  {
    id: 'grace',
    sender: 'Grace Hopper',
    subject: 'Found the fault',
    text: 'It was a moth in a relay. It is taped into the log book now.',
  },
  {
    id: 'alan',
    sender: 'Alan Turing',
    subject: 'Lunch on Friday',
    text: 'Friday at one, the usual table. Bring the chess set.',
  },
]

@Component({
  selector: 'list-detail-splitter-example',
  imports: [ListDetail, Splitter],
  template: `
    <div class="list-detail-box">
      <div
        hamurListDetailRoot
        class="list-detail"
        [value]="value()"
        (valueChange)="value.set($event.value)"
      >
        <div hamurSplitterRoot class="list-detail-splitter">
          <div
            hamurSplitterPanel
            value="list"
            aria-label="Messages"
            defaultSize="220px"
            minSize="160px"
            maxSize="320px"
            class="list-detail-list-panel"
          >
            <div hamurListDetailList class="list-detail-list">
              <ul class="list-detail-rows">
                @for (entry of mails; track entry.id) {
                  <li>
                    <button hamurListDetailItem class="list-detail-item" [value]="entry.id">
                      <span class="list-detail-sender">{{ entry.sender }}</span>
                      <span class="list-detail-subject">{{ entry.subject }}</span>
                    </button>
                  </li>
                }
              </ul>
            </div>
          </div>
          <div hamurSplitterSeparator class="list-detail-separator"></div>
          <div
            hamurSplitterPanel
            value="detail"
            aria-label="Message"
            class="list-detail-detail-panel"
          >
            <div hamurListDetailDetail class="list-detail-detail">
              <button hamurListDetailBack class="list-detail-back">Back</button>
              @if (mail(); as open) {
                <h2 hamurListDetailTitle class="list-detail-title">{{ open.subject }}</h2>
                <p class="list-detail-body">{{ open.text }}</p>
              }
              <div hamurListDetailEmpty class="list-detail-empty">Pick a message.</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export default class Example {
  mails = MAILS
  value = signal<string | null>(null)
  mail = computed(() => MAILS.find((entry) => entry.id === this.value()))
}
