import { Component, signal } from '@angular/core'
import { getImageCropperScreenFlip, type ImageCropperFlip } from '@hamur/ui-core'
import { Button } from '@hamur/ui/angular/button/button'
import {
  ImageCropper,
  ImageCropperArea,
  ImageCropperGrid,
  ImageCropperHandle,
  ImageCropperImage,
  ImageCropperStatus,
  ImageCropperViewport,
} from '@hamur/ui/angular/image-cropper/image-cropper'
import { Slider } from '@hamur/ui/angular/slider/slider'
import photo from '../../../../ui-examples/app/assets/image-cropper-photo.jpg'

@Component({
  selector: 'ui-image-cropper-demo',
  imports: [
    Button,
    ImageCropper,
    ImageCropperArea,
    ImageCropperGrid,
    ImageCropperHandle,
    ImageCropperImage,
    ImageCropperStatus,
    ImageCropperViewport,
    Slider,
  ],
  template: `
    <div class="grid w-full max-w-md gap-4">
      <div
        uiImageCropper
        [zoom]="zoom()"
        (zoomChange)="zoom.set($event.zoom)"
        [rotation]="rotation()"
        (rotationChange)="rotation.set($event.rotation)"
        [flip]="flip()"
        (flipChange)="flip.set($event.flip)"
      >
        <div uiImageCropperViewport class="h-72">
          <img uiImageCropperImage [src]="photo" alt="A lake at sunset below purple mountains" />
          <div uiImageCropperArea>
            <div uiImageCropperGrid></div>
            @for (position of handles; track position) {
              <div uiImageCropperHandle [position]="position"></div>
            }
          </div>
        </div>
        <div uiImageCropperStatus></div>
      </div>
      <div
        uiSlider
        [value]="[zoom()]"
        (valueChange)="zoom.set($any($event.value)[0])"
        [min]="1"
        [max]="5"
        [step]="0.1"
        aria-label="Zoom"
      ></div>
      <div
        uiSlider
        [value]="[rotation()]"
        (valueChange)="rotation.set($any($event.value)[0])"
        [min]="-180"
        [max]="180"
        [step]="1"
        aria-label="Rotation"
      ></div>
      <div class="flex flex-wrap gap-2">
        <button uiButton variant="outline" size="sm" (click)="turn(-90)">Rotate left</button>
        <button uiButton variant="outline" size="sm" (click)="turn(90)">Rotate right</button>
        <button uiButton variant="outline" size="sm" (click)="flipAlong('horizontal')">
          Flip horizontal
        </button>
        <button uiButton variant="outline" size="sm" (click)="flipAlong('vertical')">
          Flip vertical
        </button>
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
  zoom = signal(1)
  rotation = signal(0)
  flip = signal<ImageCropperFlip>('none')

  turn(by: number) {
    this.rotation.set(180 - ((((180 - this.rotation() - by) % 360) + 360) % 360))
  }

  flipAlong(axis: 'horizontal' | 'vertical') {
    const next = getImageCropperScreenFlip({ rotation: this.rotation(), flip: this.flip() }, axis)
    this.rotation.set(next.rotation)
    this.flip.set(next.flip)
  }
}
