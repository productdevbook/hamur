import { Component, computed, signal } from '@angular/core'
import { getImageCropperScreenFlip, type ImageCropperFlip } from '@hamur/ui-core'
import { ImageCropper, type ImageCropperRootActions } from '@hamur/ui-angular/image-cropper'
import { Slider } from '@hamur/ui-angular/slider'
import photo from '../../assets/image-cropper-photo.jpg'

@Component({
  selector: 'image-cropper-example',
  imports: [ImageCropper, Slider],
  template: `
    <div class="stack">
      <div
        hamurImageCropperRoot
        class="image-cropper"
        [zoom]="zoom()"
        [rotation]="rotation()"
        [flip]="flip()"
        [actionsRef]="actionsRef"
        (zoomChange)="zoom.set($event.zoom)"
        (rotationChange)="rotation.set($event.rotation)"
        (flipChange)="flip.set($event.flip)"
      >
        <div hamurImageCropperViewport class="image-cropper-viewport">
          <img hamurImageCropperImage [src]="photo" alt="A lake at sunset below purple mountains" />
          <div hamurImageCropperArea class="image-cropper-area">
            <div hamurImageCropperGrid class="image-cropper-grid"></div>
            @for (position of handles; track position) {
              <div hamurImageCropperHandle class="image-cropper-handle" [position]="position"></div>
            }
          </div>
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
      <div class="row image-cropper-toolbar">
        <button class="button" type="button" (click)="turn(-90)">Rotate left</button>
        <button class="button" type="button" (click)="turn(90)">Rotate right</button>
        <button class="button" type="button" (click)="flipAlong('horizontal')">
          Flip horizontal
        </button>
        <button class="button" type="button" (click)="flipAlong('vertical')">Flip vertical</button>
        <button class="button" type="button" (click)="crop()">Crop</button>
      </div>
      <p class="muted">Rotation: {{ rotation() }}°. Flip: {{ flip() }}.</p>
      @if (result()) {
        <img class="image-cropper-result" [src]="result()" alt="The cropped image" />
      }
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
  actionsRef: { current: ImageCropperRootActions | null } = { current: null }
  zoom = signal(1)
  rotation = signal(0)
  flip = signal<ImageCropperFlip>('none')
  result = signal<string | null>(null)
  percent = computed(() => Math.round(this.zoom() * 100))

  turn(by: number) {
    this.rotation.set(180 - ((((180 - this.rotation() - by) % 360) + 360) % 360))
  }

  flipAlong(axis: 'horizontal' | 'vertical') {
    const next = getImageCropperScreenFlip({ rotation: this.rotation(), flip: this.flip() }, axis)
    this.rotation.set(next.rotation)
    this.flip.set(next.flip)
  }

  async crop() {
    const blob = await this.actionsRef.current!.toBlob()
    const previous = this.result()
    if (previous) URL.revokeObjectURL(previous)
    this.result.set(URL.createObjectURL(blob))
  }
}
