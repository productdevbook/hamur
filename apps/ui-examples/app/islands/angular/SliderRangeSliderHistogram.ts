import { Component, signal } from '@angular/core'
import { NumberField } from '@hamur/ui-angular/number-field'
import { Slider } from '@hamur/ui-angular/slider'

const min = 0
const max = 500
// How many stays each equal slice of `min` to `max` has.
const bins = [3, 5, 8, 12, 17, 22, 26, 24, 21, 18, 15, 13, 11, 9, 8, 7, 6, 5, 4, 3, 3, 2, 2, 1, 4]
const peak = Math.max(...bins)
const width = (max - min) / bins.length
// The price of each stay, spread over its slice.
const prices = bins.flatMap((size, index) =>
  Array.from({ length: size }, (_, stay) =>
    Math.floor(min + width * (index + (stay + 0.5) / size)),
  ),
)

const format: Intl.NumberFormatOptions = {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
}
const money = new Intl.NumberFormat('en-US', format)
const price = (value: number) =>
  value === max ? `${money.format(value)} or more` : money.format(value)

function summarize([low, high]: readonly number[]) {
  const count = prices.filter((value) => value >= low && value <= high).length
  return `${count} stays from ${money.format(low)} to ${price(high)}`
}

@Component({
  selector: 'slider-range-slider-histogram-example',
  imports: [NumberField, Slider],
  template: `
    <div class="price-filter">
      <div
        hamurSliderRoot
        class="slider price-slider"
        [value]="range()"
        [min]="min"
        [max]="max"
        [largeStep]="50"
        locale="en-US"
        [format]="format"
        (valueChange)="range.set($any($event).value)"
        (valueCommitted)="commit($any($event).value)"
      >
        <div class="slider-head">
          <div hamurSliderLabel>Price per night</div>
          <output hamurSliderValue class="muted"></output>
        </div>
        <p class="muted price-summary">{{ summarize(range()) }}</p>
        <div class="price-histogram" aria-hidden="true">
          @for (layer of layers; track layer) {
            <div [class]="layer">
              @for (size of bins; track $index) {
                <span class="price-bar" [style.height.%]="(size / peak) * 100"></span>
              }
            </div>
          }
        </div>
        <div hamurSliderControl class="slider-control">
          <div hamurSliderTrack class="slider-track">
            <div hamurSliderIndicator class="slider-indicator"></div>
            <div
              hamurSliderThumb
              class="slider-thumb price-thumb"
              [index]="0"
              aria-label="Minimum price"
              [getAriaValueText]="text"
            ></div>
            <div
              hamurSliderThumb
              class="slider-thumb price-thumb"
              [index]="1"
              aria-label="Maximum price"
              [getAriaValueText]="text"
            ></div>
          </div>
        </div>
      </div>
      <div class="price-fields">
        @for (label of fields; track label; let index = $index) {
          <div
            hamurNumberFieldRoot
            class="price-field"
            [value]="range()[index]"
            [min]="index === 0 ? min : range()[0]"
            [max]="index === 0 ? range()[1] : max"
            locale="en-US"
            [format]="format"
            (valueChange)="field(index, $any($event).value)"
            (valueCommitted)="commitField(index, $any($event).value)"
          >
            <span>{{ label }}</span>
            <input
              hamurNumberFieldInput
              class="input price-input"
              [attr.aria-label]="label + ' price'"
            />
          </div>
        }
      </div>
      <p class="price-status" role="status">{{ status() }}</p>
    </div>
  `,
})
export default class Example {
  readonly min = min
  readonly max = max
  readonly bins = bins
  readonly peak = peak
  readonly format = format
  readonly summarize = summarize
  readonly layers = ['price-bars', 'price-bars price-bars-selected']
  readonly fields = ['Minimum', 'Maximum']
  readonly range = signal([80, 260])
  readonly status = signal('')
  readonly text = (_: string, value: number) => price(value)

  commit(next: readonly number[]) {
    this.status.set(summarize(next))
  }

  field(index: number, value: number | null) {
    if (value === null) {
      return false
    }
    const next = [...this.range()]
    next[index] = value
    if (next[0] > next[1]) {
      return false
    }
    this.range.set(next)
    return true
  }

  commitField(index: number, value: number | null) {
    if (this.field(index, value)) {
      this.commit(this.range())
    }
  }
}
