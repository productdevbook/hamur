import { Component, computed, signal } from '@angular/core'
import { ListDetail } from '@hamur/ui-angular/list-detail'
import type { ListDetailRootChangeEventDetails } from '@hamur/ui-angular/list-detail'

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
  selector: 'list-detail-router-example',
  imports: [ListDetail],
  template: `
    <div class="list-detail-box">
      <div class="list-detail-address">
        <span class="list-detail-path">{{ path() }}</span>
        <button type="button" class="button" [disabled]="entries().length === 1" (click)="back()">
          Browser back
        </button>
        <button type="button" class="button" (click)="entries.set(['/mail/grace'])">
          Open a deep link
        </button>
      </div>
      <div hamurListDetailRoot class="list-detail" [value]="value()" (valueChange)="go($event)">
        <div hamurListDetailList class="list-detail-list">
          <ul class="list-detail-rows">
            @for (entry of mails; track entry.id) {
              <li>
                <a
                  hamurListDetailItem
                  class="list-detail-item list-detail-link"
                  [value]="entry.id"
                  [nativeButton]="false"
                  [attr.href]="'#/mail/' + entry.id"
                >
                  <span class="list-detail-sender">{{ entry.sender }}</span>
                  <span class="list-detail-subject">{{ entry.subject }}</span>
                </a>
              </li>
            }
          </ul>
        </div>
        <div hamurListDetailDetail class="list-detail-detail">
          <a hamurListDetailBack class="list-detail-back" [nativeButton]="false" href="#/mail"
            >Back</a
          >
          @if (mail(); as open) {
            <h2 hamurListDetailTitle class="list-detail-title">{{ open.subject }}</h2>
            <p class="list-detail-body">{{ open.text }}</p>
          }
          <div hamurListDetailEmpty class="list-detail-empty">Pick a message.</div>
        </div>
      </div>
    </div>
  `,
})
export default class Example {
  // A router of its own, so the page's address stays; an app uses the History API or its router.
  mails = MAILS
  entries = signal(['/mail'])
  path = computed(() => this.entries()[this.entries().length - 1])
  value = computed(() => this.path().split('/')[2] ?? null)
  mail = computed(() => MAILS.find((entry) => entry.id === this.value()))

  back() {
    this.entries.update((list) => (list.length > 1 ? list.slice(0, -1) : ['/mail']))
  }

  go({
    value: next,
    details,
  }: {
    value: string | null
    details: ListDetailRootChangeEventDetails
  }) {
    details.event.preventDefault()
    if (next === null) this.back()
    else this.entries.update((list) => [...list, `/mail/${next}`])
  }
}
