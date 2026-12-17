import { For } from 'solid-js'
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
} from '@hamur/ui/solid/lightbox'

const scene = (sky: string, land: string, sun: string, width: number, height: number) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 12 8" preserveAspectRatio="xMidYMid slice"><rect x="-6" y="-6" width="24" height="20" fill="${sky}"/><circle cx="8.4" cy="2.4" r="1" fill="${sun}"/><path d="M-6 5.6H0L3 4l2.4 1 3-1.6 3.6 2H18V14H-6Z" fill="${land}"/></svg>`,
  )}`

const photos = [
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

export default function LightboxDemo() {
  return (
    <Lightbox items={photos}>
      <div class="grid w-full max-w-md grid-cols-5 gap-2">
        <For each={photos}>
          {(photo, index) => (
            <LightboxTrigger index={index()}>
              <img src={photo.src} alt={photo.alt} />
            </LightboxTrigger>
          )}
        </For>
      </div>
      <LightboxPortal>
        <LightboxBackdrop />
        <LightboxPopup>
          <LightboxTitle>Photo gallery</LightboxTitle>
          <LightboxBar>
            <LightboxValue />
            <LightboxZoomOut />
            <LightboxZoomIn />
            <LightboxAutoplayControl />
            <LightboxFullscreenButton />
            <LightboxClose />
          </LightboxBar>
          <LightboxStage>
            <LightboxViewport>
              {(photo, index) => (
                <LightboxSlide index={index}>
                  <LightboxImage index={index} />
                  <LightboxCaption index={index}>{photo.caption}</LightboxCaption>
                </LightboxSlide>
              )}
            </LightboxViewport>
            <LightboxPrevious />
            <LightboxNext />
          </LightboxStage>
          <LightboxThumbnails>
            <For each={photos}>
              {(photo, index) => (
                <LightboxThumbnail index={index()}>
                  <img src={photo.src} alt="" />
                </LightboxThumbnail>
              )}
            </For>
          </LightboxThumbnails>
        </LightboxPopup>
      </LightboxPortal>
    </Lightbox>
  )
}
