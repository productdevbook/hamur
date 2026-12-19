import { Component, signal } from '@angular/core'
import { ImageCompare } from '@hamur/ui-angular/image-compare'
import photo from '../../assets/image-cropper-photo.jpg'

@Component({
  selector: 'image-compare-controlled-example',
  imports: [ImageCompare],
  template: `
    <div class="stack">
      <div
        hamurImageCompareRoot
        class="image-compare"
        [value]="value()"
        (valueChange)="value.set($event.value)"
      >
        <div hamurImageCompareBefore class="image-compare-layer image-compare-before">
          <img [src]="photo" alt="The lake photo before editing, in muted grey" />
          <span class="image-compare-label">Before</span>
        </div>
        <div hamurImageCompareAfter class="image-compare-layer image-compare-after">
          <img [src]="photo" alt="The lake photo after editing, in full color" />
          <span class="image-compare-label">After</span>
        </div>
        <div hamurImageCompareDivider class="image-compare-divider"></div>
        <div
          hamurImageCompareHandle
          class="image-compare-handle"
          aria-label="Photo before and after editing"
        ></div>
      </div>
      <div class="image-compare-actions">
        @for (preset of presets; track preset.label) {
          <button class="button" type="button" (click)="value.set(preset.value)">
            {{ preset.label }}
          </button>
        }
      </div>
      <p class="muted">Showing {{ value() }}% of Before</p>
    </div>
  `,
})
export default class Example {
  photo = photo
  presets = [
    { label: 'After only', value: 0 },
    { label: 'Split', value: 50 },
    { label: 'Before only', value: 100 },
  ]
  value = signal(50)
}
