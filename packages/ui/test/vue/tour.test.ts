import { h, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buttonVariants } from '../../vue/button'
import * as styles from '../../styles/tour.ts'
import { cn } from '../../styles/utils.ts'
import {
  Tour,
  TourArrow,
  TourBackdrop,
  TourClose,
  TourDescription,
  TourNext,
  TourPopup,
  TourPortal,
  TourPositioner,
  TourPrevious,
  TourProgress,
  TourSkip,
  TourSpotlight,
  TourTitle,
  TourTrigger,
} from '../../vue/tour'
import { unmountAll } from './mount.ts'
import { render, slot } from './parts.ts'

afterEach(() => {
  vi.restoreAllMocks()
  unmountAll()
})

const steps = [
  { id: 'welcome', data: { title: 'Welcome', body: 'A short tour.' } },
  { id: 'done', data: { title: 'Done', body: 'That is all.' } },
]

async function settle() {
  for (let i = 0; i < 4; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
}

async function example(targeted = false) {
  const list = targeted
    ? [{ ...steps[0], target: '#anchor', side: 'bottom' as const }, steps[1]]
    : steps
  await render(() => [
    h('button', { id: 'anchor', type: 'button' }, 'Anchor'),
    h(
      Tour,
      { steps: list },
      {
        default: ({ step }: { step: { data: { title: string; body: string } } | null }) => [
          h(TourTrigger, null, () => 'Start'),
          h(TourPortal, null, () => [
            h(TourBackdrop),
            h(TourSpotlight),
            h(TourPositioner, null, () =>
              h(TourPopup, null, () => [
                h(TourArrow),
                h(TourTitle, null, () => step?.data.title),
                h(TourDescription, null, () => step?.data.body),
                h(TourProgress),
                h(TourPrevious),
                h(TourNext),
                h(TourSkip),
                h(TourClose),
              ]),
            ),
          ]),
        ],
      },
    ),
  ])
  await settle()
}

function giveBox(element: HTMLElement) {
  const rect = { x: 40, y: 40, left: 40, top: 40, right: 140, bottom: 80, width: 100, height: 40 }
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue({ ...rect, toJSON: () => rect })
  vi.spyOn(element, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList)
}

const button = (variant: 'default' | 'outline' | 'ghost') =>
  cn(buttonVariants({ variant, size: 'default' }), styles.tourButtonClassName)

describe('Tour', () => {
  it('renders every part with its classes once the trigger starts it', async () => {
    await example()
    expect(slot('tour-popup')).toBeNull()
    const trigger = slot('tour-trigger')!
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
    trigger.click()
    await settle()
    expect(slot('tour-backdrop')!.getAttribute('class')).toContain(styles.tourBackdropClassName)
    expect(slot('tour-positioner')!.getAttribute('class')).toContain(styles.tourPositionerClassName)
    const popup = slot('tour-popup')!
    expect(popup.getAttribute('role')).toBe('dialog')
    expect(popup.getAttribute('class')).toBe(styles.tourPopupClassName)
    expect(popup.getAttribute('aria-labelledby')).toBe(slot('tour-title')!.id)
    expect(popup.getAttribute('aria-describedby')).toBe(slot('tour-description')!.id)
    expect(slot('tour-title')!.tagName).toBe('H2')
    expect(slot('tour-title')!.getAttribute('class')).toBe(styles.tourTitleClassName)
    expect(slot('tour-description')!.getAttribute('class')).toBe(styles.tourDescriptionClassName)
    expect(slot('tour-progress')!.getAttribute('class')).toBe(styles.tourProgressClassName)
    expect(slot('tour-progress')!.textContent).toBe('1 of 2')
    expect(slot('tour-previous')!.getAttribute('class')).toBe(button('outline'))
    expect(slot('tour-previous')!.getAttribute('aria-disabled')).toBe('true')
    expect(slot('tour-next')!.getAttribute('class')).toBe(button('default'))
    expect(slot('tour-next')!.textContent).toBe('Next')
    expect(slot('tour-skip')!.getAttribute('class')).toBe(button('ghost'))
    expect(slot('tour-skip')!.textContent).toBe('Skip tour')
    expect(slot('tour-close')!.getAttribute('class')).toBe(button('ghost'))
    expect(slot('tour-close')!.textContent).toBe('Close tour')
    expect(slot('tour-spotlight')).toBeNull()
    expect(slot('tour-arrow')).toBeNull()
  })

  it('moves to the last step with Next and closes with Done', async () => {
    await example()
    slot('tour-trigger')!.click()
    await settle()
    slot('tour-next')!.click()
    await settle()
    expect(slot('tour-progress')!.textContent).toBe('2 of 2')
    expect(slot('tour-title')!.textContent).toBe('Done')
    expect(slot('tour-next')!.textContent).toBe('Done')
    expect(slot('tour-previous')!.hasAttribute('aria-disabled')).toBe(false)
    slot('tour-next')!.click()
    await settle()
    expect(slot('tour-popup')).toBeNull()
  })

  it('rings the target with the Spotlight and points the Arrow at it', async () => {
    await example(true)
    giveBox(document.getElementById('anchor')!)
    slot('tour-trigger')!.click()
    await settle()
    expect(slot('tour-spotlight')!.getAttribute('class')).toContain(styles.tourSpotlightClassName)
    expect(slot('tour-spotlight')!.getAttribute('aria-hidden')).toBe('true')
    expect(slot('tour-arrow')!.getAttribute('class')).toContain(styles.tourArrowClassName)
  })
})
