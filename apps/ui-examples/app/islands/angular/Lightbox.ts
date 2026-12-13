import { Component } from '@angular/core'
import { Lightbox } from '@hamur/ui-angular/lightbox'

const scene = (sky: string, land: string, sun: string, width: number, height: number) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 12 8" preserveAspectRatio="xMidYMid slice"><rect x="-6" y="-6" width="24" height="20" fill="${sky}"/><circle cx="8.4" cy="2.4" r="1" fill="${sun}"/><path d="M-6 5.6H0L3 4l2.4 1 3-1.6 3.6 2H18V14H-6Z" fill="${land}"/></svg>`,
  )}`

@Component({
  selector: 'lightbox-example',
  imports: [Lightbox],
  template: `
    <ng-container hamurLightboxRoot [items]="photos">
      <div class="lightbox-gallery">
        @for (photo of photos; track photo.caption; let index = $index) {
          <button hamurLightboxTrigger [index]="index" class="lightbox-trigger">
            <img [src]="photo.src" [alt]="photo.alt" />
          </button>
        }
      </div>
      <ng-template hamurLightboxPortal>
        <div hamurLightboxBackdrop class="lightbox-backdrop"></div>
        <div hamurLightboxPopup class="lightbox">
          <div class="lightbox-bar">
            <span hamurLightboxValue class="lightbox-value"></span>
            <button hamurLightboxZoomOut class="lightbox-button lightbox-zoom-out"></button>
            <button hamurLightboxZoomIn class="lightbox-button lightbox-zoom-in"></button>
            <button hamurLightboxClose class="lightbox-button lightbox-close"></button>
          </div>
          <div class="lightbox-stage">
            <div hamurLightboxViewport #viewport="hamurLightboxViewport" class="lightbox-viewport">
              @for (index of viewport.window(); track index) {
              <div hamurLightboxSlide [index]="index" class="lightbox-slide">
                <img hamurLightboxImage [index]="index" class="lightbox-image" />
                <div hamurLightboxCaption [index]="index" class="lightbox-caption">
                  {{ photos[index].caption }}
                </div>
              </div>
              }
            </div>
            <button
              hamurLightboxPrevious
              class="lightbox-button lightbox-arrow lightbox-previous"
            ></button>
            <button hamurLightboxNext class="lightbox-button lightbox-arrow lightbox-next"></button>
          </div>
          <div hamurLightboxThumbnails class="lightbox-thumbnails">
            @for (photo of photos; track photo.caption; let index = $index) {
              <button hamurLightboxThumbnail [index]="index" class="lightbox-thumbnail">
                <img [src]="photo.src" alt="" />
              </button>
            }
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly photos = [
    {
      src: scene('#f4b27a', '#2f4f5f', '#ffe9b0', 1200, 800),
      alt: 'Sunrise over a still lake',
      caption: 'Lake at dawn',
      width: 1200,
      height: 800,
    },
    {
      src: scene('#9cc6e8', '#d9a066', '#fff6d5', 1200, 800),
      alt: 'Sand dunes under a clear sky',
      caption: 'Dunes at noon',
      width: 1200,
      height: 800,
    },
    {
      src: scene('#c9dcef', '#5c6b7a', '#ffffff', 800, 1200),
      alt: 'A glacier between dark peaks',
      caption: 'Glacier',
      width: 800,
      height: 1200,
    },
    {
      src: scene('#3b2d5c', '#1d1a2b', '#f7c873', 1200, 800),
      alt: 'Hills under a dusk sky',
      caption: 'Hills at dusk',
      width: 1200,
      height: 800,
    },
    {
      src: scene('#a9c4b0', '#2c4a35', '#e8f0e0', 1200, 900),
      alt: 'A forest after rain',
      caption: 'Forest',
      width: 1200,
      height: 900,
    },
  ]
}
