import { afterEach, describe, expect, it, vi } from 'vitest'
import { buttonVariants } from '../../solid/button.tsx'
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
} from '../../solid/tour.tsx'
import * as styles from '../../styles/tour.ts'
import { cn } from '../../styles/utils.ts'
import { slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(() => {
  vi.restoreAllMocks()
  return cleanup()
})

const steps = [
  { id: 'welcome', data: { title: 'Welcome', body: 'A short tour.' } },
  { id: 'done', data: { title: 'Done', body: 'That is all.' } },
]

function Example(props: { targeted?: boolean }) {
  const list = () =>
    props.targeted ? [{ ...steps[0], target: '#anchor', side: 'bottom' as const }, steps[1]] : steps
  return (
    <>
      <button id="anchor" type="button">
        Anchor
      </button>
      <Tour steps={list()}>
        {(state) => (
          <>
            <TourTrigger>Start</TourTrigger>
            <TourPortal>
              <TourBackdrop />
              <TourSpotlight />
              <TourPositioner>
                <TourPopup>
                  <TourArrow />
                  <TourTitle>
                    {(state.step?.data as { title: string } | undefined)?.title}
                  </TourTitle>
                  <TourDescription>
                    {(state.step?.data as { body: string } | undefined)?.body}
                  </TourDescription>
                  <TourProgress />
                  <TourPrevious />
                  <TourNext />
                  <TourSkip />
                  <TourClose />
                </TourPopup>
              </TourPositioner>
            </TourPortal>
          </>
        )}
      </Tour>
    </>
  )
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
    await render(() => <Example />)
    expect(slot('tour-popup')).toBeNull()
    const trigger = slot('tour-trigger')!
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
    await interact(() => trigger.click())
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
    await render(() => <Example />)
    await interact(() => slot('tour-trigger')!.click())
    await interact(() => slot('tour-next')!.click())
    expect(slot('tour-progress')!.textContent).toBe('2 of 2')
    expect(slot('tour-title')!.textContent).toBe('Done')
    expect(slot('tour-next')!.textContent).toBe('Done')
    expect(slot('tour-previous')!.hasAttribute('aria-disabled')).toBe(false)
    await interact(() => slot('tour-next')!.click())
    expect(slot('tour-popup')).toBeNull()
  })

  it('rings the target with the Spotlight and points the Arrow at it', async () => {
    await render(() => <Example targeted />)
    giveBox(document.getElementById('anchor')!)
    await interact(() => slot('tour-trigger')!.click())
    expect(slot('tour-spotlight')!.getAttribute('class')).toContain(styles.tourSpotlightClassName)
    expect(slot('tour-spotlight')!.getAttribute('aria-hidden')).toBe('true')
    expect(slot('tour-arrow')!.getAttribute('class')).toContain(styles.tourArrowClassName)
  })
})
