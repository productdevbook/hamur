import * as React from 'react'
import { Lightbox } from '@base-ui/react/lightbox'
import { act, fireEvent, screen } from '@mui/internal-test-utils'
import { firePointer } from '#test-utils'

/**
 * Shared by the Lightbox suites. Upstream has no Lightbox: the decision at the end of
 * `docs/design/log/lightbox-research.md` is the spec.
 *
 * `Gallery` renders four Triggers (one per item, each holding its thumbnail `img`), a button
 * after them, and the viewer: Backdrop, Popup with Close, Previous, Next, Value, ZoomIn, ZoomOut,
 * a Viewport of one Slide (Image and Caption) per item, and Thumbnails. Every part has a
 * `data-testid` of its name, the indexed ones suffixed with their index.
 */
// Images a browser decodes without a request: a missing file's `error` would race the test's `load`.
const image = (width: number, height: number, fill: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="${fill}"/></svg>`,
  )}`

export const ITEMS = [
  { src: image(800, 600, '#8ab'), alt: 'A lake', width: 800, height: 600, caption: 'Morning' },
  { src: image(600, 800, '#ab8'), alt: 'A hill', width: 600, height: 800, caption: 'Noon' },
  { src: image(800, 800, '#b8a'), alt: 'A field', width: 800, height: 800, caption: 'Evening' },
  { src: image(800, 600, '#888'), alt: 'A road', width: 800, height: 600, caption: 'Night' },
]

export interface GalleryProps {
  rootProps?: Record<string, any>
  thumbnails?: boolean
}

export function Gallery(props: GalleryProps) {
  const { rootProps = {}, thumbnails = true } = props
  return (
    <div>
      <Lightbox.Root items={ITEMS} {...rootProps}>
        {ITEMS.map((item, index) => (
          <Lightbox.Trigger key={item.src} index={index} data-testid={`trigger-${index}`}>
            <img src={item.src} alt={item.alt} />
          </Lightbox.Trigger>
        ))}
        <Lightbox.Portal>
          <Lightbox.Backdrop data-testid="backdrop" />
          <Lightbox.Popup data-testid="popup">
            <Lightbox.Close data-testid="close" />
            <Lightbox.Previous data-testid="previous" />
            <Lightbox.Next data-testid="next" />
            <Lightbox.Value data-testid="value" />
            <Lightbox.ZoomIn data-testid="zoom-in" />
            <Lightbox.ZoomOut data-testid="zoom-out" />
            <Lightbox.Viewport data-testid="viewport">
              {ITEMS.map((item, index) => (
                <Lightbox.Slide key={item.src} index={index} data-testid={`slide-${index}`}>
                  <Lightbox.Image index={index} data-testid={`image-${index}`} />
                  <Lightbox.Caption index={index} data-testid={`caption-${index}`}>
                    {item.caption}
                  </Lightbox.Caption>
                </Lightbox.Slide>
              ))}
            </Lightbox.Viewport>
            {thumbnails && (
              <Lightbox.Thumbnails data-testid="thumbnails">
                {ITEMS.map((item, index) => (
                  <Lightbox.Thumbnail key={item.src} index={index} data-testid={`thumbnail-${index}`}>
                    <img src={item.src} alt={item.alt} />
                  </Lightbox.Thumbnail>
                ))}
              </Lightbox.Thumbnails>
            )}
          </Lightbox.Popup>
        </Lightbox.Portal>
      </Lightbox.Root>
      <button type="button" data-testid="after">
        After
      </button>
    </div>
  )
}

export const byId = (id: string) => screen.getByTestId(id)

export const reasons = (spy: { mock: { calls: unknown[][] } }) =>
  spy.mock.calls.map((call) => (call[1] as { reason: string }).reason)

/** A key pressed on `target`, focused first, as a key reaches only the focused element. */
export async function key(target: HTMLElement, name: string, init: Record<string, unknown> = {}) {
  await act(async () => {
    if (target.ownerDocument.activeElement !== target) target.focus()
  })
  await act(async () => {
    fireEvent.keyDown(target, { key: name, ...init })
  })
}

/** Reports the image of `index` loaded, as the browser does once it has decoded it. */
export async function loaded(index: number) {
  await act(async () => {
    fireEvent.load(byId(`image-${index}`))
  })
}

/** A touch drag on the Viewport by `dx`, `dy` in steps, then the release. */
export async function drag(dx: number, dy: number, steps = 4, stepTime = 25) {
  const init = { pointerType: 'touch', pointerId: 7, isPrimary: true, button: 0 }
  const x = 200
  const y = 200
  let time = 1000
  await act(async () => {
    firePointer.down(byId('viewport'), { ...init, buttons: 1, clientX: x, clientY: y, timeStamp: time })
  })
  for (let step = 1; step <= steps; step += 1) {
    time += stepTime
    // eslint-disable-next-line no-await-in-loop
    await act(async () => {
      firePointer.move(byId('viewport'), {
        ...init,
        buttons: 1,
        clientX: x + (dx * step) / steps,
        clientY: y + (dy * step) / steps,
        timeStamp: time,
      })
    })
  }
  time += 10
  await act(async () => {
    firePointer.up(byId('viewport'), {
      ...init,
      buttons: 0,
      clientX: x + dx,
      clientY: y + dy,
      timeStamp: time,
    })
  })
}
