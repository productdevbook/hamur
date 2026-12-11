import { Component, signal } from '@angular/core'
import { Composite, type CompositeRootHighlightedIndexChangeEvent } from '@hamur/ui-angular/composite'

@Component({
  selector: 'composite-controlled-example',
  imports: [Composite],
  template: `
    <div class="stack">
      <div
        hamurCompositeRoot
        class="composite-radios"
        role="radiogroup"
        aria-label="Plan"
        [highlightedIndex]="index()"
        (highlightedIndexChange)="onHighlightedIndexChange($event)"
      >
        @for (name of plans; track name) {
          <div
            hamurCompositeItem
            class="composite-radio"
            role="radio"
            [attr.aria-checked]="plan() === name"
            (click)="plan.set(name)"
          >
            {{ name }}
          </div>
        }
      </div>
      <p class="muted">Active index: {{ index() }} · reason: {{ reason() }}</p>
      <p class="muted">Plan: {{ plan() }}</p>
    </div>
  `,
})
export default class Example {
  plans = ['Free', 'Pro', 'Team', 'Enterprise']
  index = signal(0)
  reason = signal('none yet')
  plan = signal(this.plans[0])

  onHighlightedIndexChange({ index, details }: CompositeRootHighlightedIndexChangeEvent) {
    this.index.set(index)
    this.reason.set(details.reason)
    if (details.reason === 'keyboard') this.plan.set(this.plans[index])
  }
}
