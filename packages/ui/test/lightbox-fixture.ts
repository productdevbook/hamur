import { expect, vi } from 'vitest'
import * as styles from '../styles/lightbox.ts'
import { cn } from '../styles/utils.ts'

const scene = (fill: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="${fill}"/></svg>`,
  )}`

export const photos = [
  {
    src: scene('#f4b27a'),
    alt: 'Sunrise over a lake',
    caption: 'Lake at dawn',
    width: 1200,
    height: 800,
  },
  {
    src: scene('#9cc6e8'),
    alt: 'Dunes under a clear sky',
    caption: 'Dunes at noon',
    width: 1200,
    height: 800,
  },
  {
    src: scene('#3b2d5c'),
    alt: 'Hills at dusk',
    caption: 'Hills at dusk',
    width: 1200,
    height: 800,
  },
]

export const title = 'Photos'

export const barClass = 'mt-7'

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

const classesOf = (element: Element) => sorted(element.getAttribute('class') ?? '')

function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)!
}

function all(name: string, within: ParentNode = document) {
  return [...within.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]
}

const control = (extra?: string) => sorted(cn(styles.lightboxControlClassName, extra))

/** The three Triggers of the closed gallery carry the Trigger's classes and open nothing yet. */
export function expectClosed() {
  const triggers = all('lightbox-trigger')
  expect(triggers).toHaveLength(photos.length)
  expect(triggers.map(classesOf)).toEqual(
    triggers.map(() => sorted(styles.lightboxTriggerClassName)),
  )
  expect(triggers.map((trigger) => trigger.getAttribute('aria-expanded'))).toEqual(
    triggers.map(() => 'false'),
  )
  expect(document.querySelector('[data-slot="lightbox-popup"]')).toBeNull()
}

/** A press on the second Trigger opens the viewer on its item. */
export async function expectOpens(press: (action: () => void) => unknown = (a) => a()) {
  await press(() => all('lightbox-trigger')[1].click())
  await vi.waitFor(() => expect(slot('lightbox-popup')).not.toBeNull())
}

/**
 * The open viewer on its second item: each part's classes (as sets, since Angular writes them one by
 * one), the Popup a `dialog` marked `data-open`, the Value reading "2 of 3", each control drawn with
 * its own hidden icon (two for the autoplay and fullscreen controls), one Slide and Image per item
 * and the second Thumbnail current.
 */
export async function expectViewer() {
  expect(classesOf(slot('lightbox-backdrop'))).toEqual(sorted(styles.lightboxBackdropClassName))
  const popup = slot('lightbox-popup')
  expect(classesOf(popup)).toEqual(sorted(styles.lightboxPopupClassName))
  expect(popup.getAttribute('role')).toBe('dialog')
  expect(popup.hasAttribute('data-open')).toBe(true)

  const heading = slot('lightbox-title')
  expect(heading.tagName).toBe('H2')
  expect(classesOf(heading)).toEqual(sorted(styles.lightboxTitleClassName))
  expect(heading.textContent).toBe(title)

  expect(classesOf(slot('lightbox-bar'))).toEqual(sorted(cn(styles.lightboxBarClassName, barClass)))
  expect(classesOf(slot('lightbox-stage'))).toEqual(sorted(styles.lightboxStageClassName))
  const value = slot('lightbox-value')
  expect(value.tagName).toBe('SPAN')
  expect(classesOf(value)).toEqual(sorted(styles.lightboxValueClassName))
  await vi.waitFor(() => expect(value.textContent).toBe('2 of 3'))

  const controls = {
    'lightbox-zoom-out': [control(), 1],
    'lightbox-zoom-in': [control(), 1],
    'lightbox-close': [control(), 1],
    'lightbox-autoplay-control': [control(), 2],
    'lightbox-fullscreen-button': [control(), 2],
    'lightbox-previous': [control(styles.lightboxPreviousClassName), 1],
    'lightbox-next': [control(styles.lightboxNextClassName), 1],
  } as const
  for (const [name, [classes, icons]] of Object.entries(controls)) {
    const button = slot(name)
    expect(button.tagName, name).toBe('BUTTON')
    expect(classesOf(button), name).toEqual(classes)
    const svgs = [...button.querySelectorAll('svg')]
    expect(svgs, name).toHaveLength(icons)
    expect(
      svgs.map((svg) => svg.getAttribute('aria-hidden')),
      name,
    ).toEqual(svgs.map(() => 'true'))
  }
  expect(classesOf(slot('lightbox-previous').querySelector('svg')!)).toEqual(
    sorted(styles.lightboxControlIconClassName),
  )

  const viewport = slot('lightbox-viewport')
  expect(classesOf(viewport)).toEqual(sorted(styles.lightboxViewportClassName))
  const slides = all('lightbox-slide', viewport)
  expect(slides.map(classesOf)).toEqual(slides.map(() => sorted(styles.lightboxSlideClassName)))
  expect(slides).toHaveLength(photos.length)
  const images = all('lightbox-image', viewport)
  expect(images.map((image) => image.tagName)).toEqual(images.map(() => 'IMG'))
  expect(images.map(classesOf)).toEqual(images.map(() => sorted(styles.lightboxImageClassName)))
  expect(images.map((image) => image.getAttribute('alt'))).toEqual(photos.map((photo) => photo.alt))
  const captions = all('lightbox-caption', viewport)
  expect(captions.map(classesOf)).toEqual(
    captions.map(() => sorted(styles.lightboxCaptionClassName)),
  )
  expect(captions.map((caption) => caption.textContent?.trim())).toEqual(
    photos.map((photo) => photo.caption),
  )

  expect(classesOf(slot('lightbox-thumbnails'))).toEqual(sorted(styles.lightboxThumbnailsClassName))
  const thumbnails = all('lightbox-thumbnail')
  expect(thumbnails.map(classesOf)).toEqual(
    thumbnails.map(() => sorted(styles.lightboxThumbnailClassName)),
  )
  expect(thumbnails.map((thumbnail) => thumbnail.hasAttribute('aria-current'))).toEqual([
    false,
    true,
    false,
  ])
}

/** A press on Next moves to the third item: the Value, the current Thumbnail and Next itself follow. */
export async function expectNext(press: (action: () => void) => unknown = (a) => a()) {
  const next = slot('lightbox-next')
  expect(next.hasAttribute('data-disabled')).toBe(false)
  await press(() => next.click())
  await vi.waitFor(() => expect(slot('lightbox-value').textContent).toBe('3 of 3'))
  expect(
    all('lightbox-thumbnail').map((thumbnail) => thumbnail.hasAttribute('aria-current')),
  ).toEqual([false, false, true])
  expect(slot('lightbox-next').hasAttribute('data-disabled')).toBe(true)
}
