import { Component, computed, signal } from '@angular/core'
import { RollingNumber } from '@hamur/ui-angular/rolling-number'

const compact: Intl.NumberFormatOptions = { notation: 'compact', maximumFractionDigits: 1 }
const euros: Intl.NumberFormatOptions = { style: 'currency', currency: 'EUR' }
const percent: Intl.NumberFormatOptions = { style: 'percent' }

const weeks = [
  { followers: 12800, sales: 1299.5, returning: 0.42, visits: 1234567 },
  { followers: 13200, sales: 999, returning: 0.57, visits: 1300002 },
  { followers: 1200000, sales: 10450.9, returning: 0.39, visits: 999999 },
]

@Component({
  selector: 'rolling-number-format-example',
  imports: [RollingNumber],
  template: `
    <div class="rolling-number-demo">
      <dl class="rolling-number-list">
        <div class="rolling-number-row">
          <dt>Followers</dt>
          <dd>
            <span hamurRollingNumber
              class="rolling-number"
              [value]="week().followers"
              locale="en-US"
              [format]="compact"
            ></span>
          </dd>
        </div>
        <div class="rolling-number-row">
          <dt>Sales in Germany</dt>
          <dd>
            <span hamurRollingNumber
              class="rolling-number"
              [value]="week().sales"
              locale="de-DE"
              [format]="euros"
            ></span>
          </dd>
        </div>
        <div class="rolling-number-row">
          <dt>Returning readers</dt>
          <dd>
            <span hamurRollingNumber
              class="rolling-number"
              [value]="week().returning"
              locale="en-US"
              [format]="percent"
            ></span>
          </dd>
        </div>
        <div class="rolling-number-row">
          <dt>Visits in India</dt>
          <dd>
            <span hamurRollingNumber
              class="rolling-number"
              [value]="week().visits"
              locale="en-IN"
            ></span>
          </dd>
        </div>
      </dl>
      <button type="button" class="button" (click)="next()">Next week</button>
    </div>
  `,
})
export default class Example {
  readonly compact = compact
  readonly euros = euros
  readonly percent = percent
  index = signal(0)
  week = computed(() => weeks[this.index()])
  next = () => this.index.update((at) => (at + 1) % weeks.length)
}
