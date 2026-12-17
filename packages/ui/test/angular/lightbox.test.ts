import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, it } from 'vitest'
import {
  Lightbox,
  LightboxAutoplayControl,
  LightboxBackdrop,
  LightboxBar,
  LightboxCaption,
  LightboxClose,
  LightboxFullscreenButton,
  LightboxImage,
  LightboxNext,
  LightboxPopup,
  LightboxPortal,
  LightboxPrevious,
  LightboxSlide,
  LightboxStage,
  LightboxThumbnail,
  LightboxThumbnails,
  LightboxTitle,
  LightboxTrigger,
  LightboxValue,
  LightboxViewport,
  LightboxZoomIn,
  LightboxZoomOut,
} from '../../angular/lightbox/lightbox.ts'
import {
  barClass,
  expectClosed,
  expectNext,
  expectOpens,
  expectViewer,
  photos,
  title,
} from '../lightbox-fixture.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

@Component({
  imports: [
    Lightbox,
    LightboxAutoplayControl,
    LightboxBackdrop,
    LightboxBar,
    LightboxCaption,
    LightboxClose,
    LightboxFullscreenButton,
    LightboxImage,
    LightboxNext,
    LightboxPopup,
    LightboxPortal,
    LightboxPrevious,
    LightboxSlide,
    LightboxStage,
    LightboxThumbnail,
    LightboxThumbnails,
    LightboxTitle,
    LightboxTrigger,
    LightboxValue,
    LightboxViewport,
    LightboxZoomIn,
    LightboxZoomOut,
  ],
  template: `
    <ng-container uiLightbox [items]="photos">
      @for (photo of photos; track photo.alt; let index = $index) {
        <button uiLightboxTrigger [index]="index">
          <img [src]="photo.src" [alt]="photo.alt" />
        </button>
      }
      <ng-template uiLightboxPortal>
        <div uiLightboxBackdrop></div>
        <div uiLightboxPopup>
          <h2 uiLightboxTitle>{{ title }}</h2>
          <div uiLightboxBar [class]="barClass">
            <span uiLightboxValue></span>
            <button uiLightboxZoomOut></button>
            <button uiLightboxZoomIn></button>
            <button uiLightboxAutoplayControl></button>
            <button uiLightboxFullscreenButton></button>
            <button uiLightboxClose></button>
          </div>
          <div uiLightboxStage>
            <div uiLightboxViewport #viewport="uiLightboxViewport">
              @for (index of viewport.window(); track index) {
                <div uiLightboxSlide [index]="index">
                  <img uiLightboxImage [index]="index" />
                  <div uiLightboxCaption [index]="index">{{ photos[index].caption }}</div>
                </div>
              }
            </div>
            <button uiLightboxPrevious></button>
            <button uiLightboxNext></button>
          </div>
          <div uiLightboxThumbnails>
            @for (photo of photos; track photo.alt; let index = $index) {
              <button uiLightboxThumbnail [index]="index"><img [src]="photo.src" alt="" /></button>
            }
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
class Example {
  readonly photos = photos
  readonly title = title
  readonly barClass = barClass
}

async function press(action: () => void) {
  action()
  await flush()
}

describe('Lightbox', () => {
  it('renders the Triggers with their classes and no viewer while closed', async () => {
    await render(Example)
    await flush()
    expectClosed()
  })

  it('opens on the pressed Trigger with every part, its classes and its icons', async () => {
    await render(Example)
    await flush()
    await expectOpens(press)
    await expectViewer()
  })

  it('shows the next item on a press of Next', async () => {
    await render(Example)
    await flush()
    await expectOpens(press)
    await expectNext(press)
  })
})
