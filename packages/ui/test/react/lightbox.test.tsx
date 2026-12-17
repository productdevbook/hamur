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
} from '../../react/lightbox.tsx'
import {
  barClass,
  expectClosed,
  expectNext,
  expectOpens,
  expectViewer,
  photos,
  title,
} from '../lightbox-fixture.ts'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

function Example() {
  return (
    <Lightbox items={photos}>
      {photos.map((photo, index) => (
        <LightboxTrigger key={photo.alt} index={index}>
          <img src={photo.src} alt={photo.alt} />
        </LightboxTrigger>
      ))}
      <LightboxPortal>
        <LightboxBackdrop />
        <LightboxPopup>
          <LightboxTitle>{title}</LightboxTitle>
          <LightboxBar className={barClass}>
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
            {photos.map((photo, index) => (
              <LightboxThumbnail key={photo.alt} index={index}>
                <img src={photo.src} alt="" />
              </LightboxThumbnail>
            ))}
          </LightboxThumbnails>
        </LightboxPopup>
      </LightboxPortal>
    </Lightbox>
  )
}

describe('Lightbox', () => {
  it('renders the Triggers with their classes and no viewer while closed', async () => {
    await render(<Example />)
    expectClosed()
  })

  it('opens on the pressed Trigger with every part, its classes and its icons', async () => {
    await render(<Example />)
    await expectOpens(interact)
    await expectViewer()
  })

  it('shows the next item on a press of Next', async () => {
    await render(<Example />)
    await expectOpens(interact)
    await expectNext(interact)
  })
})
