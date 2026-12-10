import { Component, signal } from '@angular/core'
import { AngleSlider, type AngleSliderValueChangeEvent } from '@hamur/ui-angular/angle-slider'

@Component({
  selector: 'angle-slider-controlled-example',
  imports: [AngleSlider],
  template: `
    <div class="stack">
      <div
        hamurAngleSliderRoot
        class="angle-slider"
        [value]="value()"
        [step]="5"
        (valueChange)="onValueChange($event)"
      >
        <div hamurAngleSliderLabel>Wind direction</div>
        <div hamurAngleSliderControl class="angle-slider-control">
          <div hamurAngleSliderIndicator class="angle-slider-indicator"></div>
          @for (direction of directions; track direction) {
            <div hamurAngleSliderMarker class="angle-slider-marker" [value]="direction"></div>
          }
          <output hamurAngleSliderValue class="angle-slider-value"></output>
          <div hamurAngleSliderThumb class="slider-thumb angle-slider-thumb"></div>
        </div>
      </div>
      <p class="muted angle-slider-log">value {{ value() }} · reason {{ reason() }}</p>
      <button type="button" class="button" (click)="value.set(0)">Point north</button>
    </div>
  `,
})
export default class Example {
  directions = [0, 45, 90, 135, 180, 225, 270, 315]
  value = signal(225)
  reason = signal('none')

  onValueChange({ value, details }: AngleSliderValueChangeEvent) {
    this.value.set(value)
    this.reason.set(details.reason)
  }
}
