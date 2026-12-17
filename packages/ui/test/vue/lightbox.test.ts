import { h } from 'vue'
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
} from '../../vue/lightbox'
import {
  barClass,
  expectClosed,
  expectNext,
  expectOpens,
  expectViewer,
  photos,
  title,
} from '../lightbox-fixture.ts'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

afterEach(unmountAll)

const example = () =>
  h(Lightbox, { items: photos }, () => [
    ...photos.map((photo, index) =>
      h(LightboxTrigger, { key: photo.alt, index }, () =>
        h('img', { src: photo.src, alt: photo.alt }),
      ),
    ),
    h(LightboxPortal, null, () => [
      h(LightboxBackdrop),
      h(LightboxPopup, null, () => [
        h(LightboxTitle, null, () => title),
        h(LightboxBar, { class: barClass }, () => [
          h(LightboxValue),
          h(LightboxZoomOut),
          h(LightboxZoomIn),
          h(LightboxAutoplayControl),
          h(LightboxFullscreenButton),
          h(LightboxClose),
        ]),
        h(LightboxStage, null, () => [
          h(LightboxViewport, null, {
            item: ({ item, index }: { item: (typeof photos)[number]; index: number }) =>
              h(LightboxSlide, { index }, () => [
                h(LightboxImage, { index }),
                h(LightboxCaption, { index }, () => item.caption),
              ]),
          }),
          h(LightboxPrevious),
          h(LightboxNext),
        ]),
        h(LightboxThumbnails, null, () =>
          photos.map((photo, index) =>
            h(LightboxThumbnail, { key: photo.alt, index }, () =>
              h('img', { src: photo.src, alt: '' }),
            ),
          ),
        ),
      ]),
    ]),
  ])

describe('Lightbox', () => {
  it('renders the Triggers with their classes and no viewer while closed', async () => {
    await render(example)
    expectClosed()
  })

  it('opens on the pressed Trigger with every part, its classes and its icons', async () => {
    await render(example)
    await expectOpens()
    await expectViewer()
  })

  it('shows the next item on a press of Next', async () => {
    await render(example)
    await expectOpens()
    await expectNext()
  })
})
