import { Component, computed, signal } from '@angular/core'
import type { ImageCropperCrop } from '@hamur/ui-core'
import { ImageCropper } from '@hamur/ui-angular/image-cropper'
import { Slider } from '@hamur/ui-angular/slider'
import photo from '../../assets/image-cropper-photo.jpg'

@Component({
  selector: 'image-cropper-avatar-example',
  imports: [ImageCropper, Slider],
  template: `
    <div class="stack">
      <div
        hamurImageCropperRoot
        class="image-cropper"
        fixedArea
        shape="circle"
        [aspectRatio]="1"
        [zoom]="zoom()"
        [labels]="labels"
        (zoomChange)="zoom.set($event.zoom)"
        (valueChange)="value.set($event.value)"
      >
        <div hamurImageCropperViewport class="image-cropper-viewport">
          <img hamurImageCropperImage [src]="photo" alt="A lake at sunset below purple mountains" />
          <div hamurImageCropperArea class="image-cropper-area"></div>
        </div>
        <div hamurImageCropperStatus></div>
      </div>
      <div
        hamurSliderRoot
        class="slider"
        [min]="1"
        [max]="5"
        [step]="0.1"
        [value]="zoom()"
        (valueChange)="zoom.set($any($event.value))"
      >
        <div class="slider-head">
          <div hamurSliderLabel>Zoom</div>
          <span class="muted">{{ percent() }}%</span>
        </div>
        <div hamurSliderControl class="slider-control">
          <div hamurSliderTrack class="slider-track">
            <div hamurSliderIndicator class="slider-indicator"></div>
            <div hamurSliderThumb class="slider-thumb" aria-label="Zoom"></div>
          </div>
        </div>
      </div>
      <p class="muted">{{ readout() }}</p>
    </div>
  `,
})
export default class Example {
  photo = photo
  labels = { root: 'Profile photo', area: 'Profile photo crop' }
  zoom = signal(1)
  value = signal<ImageCropperCrop | null>(null)
  percent = computed(() => Math.round(this.zoom() * 100))
  readout = computed(() => {
    const value = this.value()
    return value ? `Square of ${value.width} px at ${value.x}, ${value.y}` : 'Loading the photo'
  })
}
