import { Component, signal } from '@angular/core'
import { RollingNumber } from '@hamur/ui-angular/rolling-number'

@Component({
  selector: 'rolling-number-example',
  imports: [RollingNumber],
  template: `
    <div class="rolling-number-demo">
      <div class="rolling-number-row">
        <button
          type="button"
          class="button"
          aria-label="Remove a seat"
          [attr.aria-disabled]="seats() === 1"
          (click)="change(-1)"
        >
          −
        </button>
        <span>
          <span hamurRollingNumber class="rolling-number" [value]="seats()" locale="en-US"></span>
          {{ seats() === 1 ? 'seat' : 'seats' }}
        </span>
        <button type="button" class="button" aria-label="Add a seat" (click)="change(1)">+</button>
      </div>
      <p class="rolling-number-row">
        <span>Total per month</span>
        <span hamurRollingNumber
          class="rolling-number rolling-number-large"
          [value]="seats() * 12.5"
          locale="en-US"
          [format]="dollars"
          [announce]="true"
        ></span>
      </p>
    </div>
  `,
})
export default class Example {
  readonly dollars: Intl.NumberFormatOptions = { style: 'currency', currency: 'USD' }
  seats = signal(4)
  change = (by: number) => this.seats.update((count) => Math.max(1, count + by))
}
