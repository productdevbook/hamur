import { Component, computed, signal } from '@angular/core'
import type { ImageCropperCrop } from '@hamur/ui-core'
import {
  ImageCropper,
  type ImageCropperRootActions,
  type ImageCropperValueChangeEvent,
} from '@hamur/ui-angular/image-cropper'
import photo from '../../assets/image-cropper-photo.jpg'

const RATIOS: Record<string, number | undefined> = {
  free: undefined,
  '1:1': 1,
  '16:9': 16 / 9,
  '4:3': 4 / 3,
}

@Component({
  selector: 'image-cropper-controlled-example',
  imports: [ImageCropper],
  template: `
    <div class="stack">
      <label class="field">
        Aspect ratio
        <select class="input" (change)="ratio.set($any($event.target).value)">
          @for (key of ratios; track key) {
            <option [value]="key" [attr.selected]="key === ratio() ? '' : null">{{ key }}</option>
          }
        </select>
      </label>
      <div
        hamurImageCropperRoot
        class="image-cropper"
        [value]="value()"
        [aspectRatio]="aspectRatio()"
        [actionsRef]="actionsRef"
        (valueChange)="onValueChange($event)"
      >
        <div hamurImageCropperViewport class="image-cropper-viewport">
          <img hamurImageCropperImage [src]="photo" alt="A lake at sunset below purple mountains" />
          <div hamurImageCropperArea class="image-cropper-area">
            @for (position of handles; track position) {
              <div hamurImageCropperHandle class="image-cropper-handle" [position]="position"></div>
            }
          </div>
        </div>
      </div>
      <p class="muted">{{ readout() }}</p>
      <p class="muted">Reason: {{ reason() }}</p>
      <div class="row">
        <button class="button" type="button" (click)="actionsRef.current?.reset()">Reset</button>
      </div>
    </div>
  `,
})
export default class Example {
  photo = photo
  handles = [
    'top',
    'right',
    'bottom',
    'left',
    'top-left',
    'top-right',
    'bottom-left',
    'bottom-right',
  ] as const
  ratios = Object.keys(RATIOS)
  actionsRef: { current: ImageCropperRootActions | null } = { current: null }
  value = signal<ImageCropperCrop | null>(null)
  reason = signal('none yet')
  ratio = signal('free')
  aspectRatio = computed(() => RATIOS[this.ratio()])
  readout = computed(() => {
    const value = this.value()
    return value
      ? `x ${value.x}, y ${value.y}, width ${value.width}, height ${value.height}`
      : 'No crop yet'
  })

  onValueChange(event: ImageCropperValueChangeEvent) {
    this.value.set(event.value)
    this.reason.set(event.details.reason)
  }
}
