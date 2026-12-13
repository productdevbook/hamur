import { Component } from '@angular/core'
import { Lightbox, type LightboxItem } from '@hamur/ui-angular/lightbox'
import video from '../../assets/media-player-test-pattern.webm'

const scene = (sky: string, land: string, sun: string, width: number, height: number) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 12 8" preserveAspectRatio="xMidYMid slice"><rect x="-6" y="-6" width="24" height="20" fill="${sky}"/><circle cx="8.4" cy="2.4" r="1" fill="${sun}"/><path d="M-6 5.6H0L3 4l2.4 1 3-1.6 3.6 2H18V14H-6Z" fill="${land}"/></svg>`,
  )}`

@Component({
  selector: 'lightbox-video-example',
  imports: [Lightbox],
  template: `
    <ng-container hamurLightboxRoot [items]="media">
      <div class="lightbox-gallery">
        @for (item of media; track item.caption; let index = $index) {
          <button hamurLightboxTrigger [index]="index" class="lightbox-trigger">
            <img [src]="item.thumbnail ?? item.src" [alt]="item.alt" />
          </button>
        }
      </div>
      <ng-template hamurLightboxPortal>
        <div hamurLightboxBackdrop class="lightbox-backdrop"></div>
        <div hamurLightboxPopup class="lightbox">
          <div class="lightbox-bar">
            <span hamurLightboxValue class="lightbox-value"></span>
            <button hamurLightboxClose class="lightbox-button lightbox-close"></button>
          </div>
          <div class="lightbox-stage">
            <div hamurLightboxViewport #viewport="hamurLightboxViewport" class="lightbox-viewport">
              @for (index of viewport.window(); track index) {
                <div hamurLightboxSlide [index]="index" class="lightbox-slide">
                  @if (media[index].type === 'video') {
                    <video class="lightbox-video" [src]="media[index].src" controls playsinline></video>
                  } @else {
                    <img hamurLightboxImage [index]="index" class="lightbox-image" />
                  }
                  <div hamurLightboxCaption [index]="index" class="lightbox-caption">
                    {{ media[index].caption }}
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
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly media: LightboxItem[] = [
    {
      src: scene('#f4b27a', '#2f4f5f', '#ffe9b0', 1200, 800),
      alt: 'Sunrise over a still lake',
      caption: 'Lake at dawn',
      width: 1200,
      height: 800,
    },
    {
      type: 'video',
      src: video,
      thumbnail: scene('#202024', '#3a3a3f', '#8a8a90', 1200, 800),
      alt: 'A test pattern with a tone',
      caption: 'Test pattern with a tone',
    },
    {
      src: scene('#9cc6e8', '#d9a066', '#fff6d5', 1200, 800),
      alt: 'Sand dunes under a clear sky',
      caption: 'Dunes at noon',
      width: 1200,
      height: 800,
    },
  ]
}
