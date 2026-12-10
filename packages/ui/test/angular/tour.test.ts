// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buttonVariants } from '../../angular/button/button.ts'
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
} from '../../angular/tour/tour.ts'
import * as styles from '../../styles/tour.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(() => {
  vi.restoreAllMocks()
  unmountAll()
})

const imports = [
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
]

const template = `
  <button id="anchor" type="button">Anchor</button>
  <ng-container uiTour [steps]="steps" #tour="hamurTourRoot">
    <button uiTourTrigger>Start</button>
    <ng-template uiTourPortal>
      <div uiTourBackdrop></div>
      <div uiTourSpotlight></div>
      <div uiTourPositioner>
        <div uiTourPopup>
          <div uiTourArrow></div>
          <h2 uiTourTitle>{{ tour.step()?.data?.title }}</h2>
          <p uiTourDescription>{{ tour.step()?.data?.body }}</p>
          <span uiTourProgress></span>
          <button uiTourPrevious></button>
          <button uiTourNext></button>
          <button uiTourSkip></button>
          <button uiTourClose></button>
        </div>
      </div>
    </ng-template>
  </ng-container>
`

const welcome = { id: 'welcome', data: { title: 'Welcome', body: 'A short tour.' } }
const done = { id: 'done', data: { title: 'Done', body: 'That is all.' } }

@Component({ selector: 'example-tour', imports, template })
class Example {
  readonly steps = [welcome, done]
}

@Component({ selector: 'targeted-tour', imports, template })
class Targeted {
  readonly steps = [{ ...welcome, target: '#anchor', side: 'bottom' as const }, done]
}

async function settle() {
  await flush()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await flush()
}

function giveBox(element: HTMLElement) {
  const rect = { x: 40, y: 40, left: 40, top: 40, right: 140, bottom: 80, width: 100, height: 40 }
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue({ ...rect, toJSON: () => rect })
  vi.spyOn(element, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList)
}

const button = (variant: 'default' | 'outline' | 'ghost') =>
  classesOf(cn(buttonVariants({ variant, size: 'default' }), styles.tourButtonClassName))

describe('Tour', () => {
  it('renders every part with its classes once the trigger starts it', async () => {
    await render(Example)
    await settle()
    expect(slot('tour-popup')).toBeNull()
    const trigger = slot('tour-trigger')!
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
    trigger.click()
    await settle()
    expect(classes(slot('tour-backdrop')!)).toEqual(
      expect.arrayContaining(classesOf(styles.tourBackdropClassName)),
    )
    expect(classes(slot('tour-positioner')!)).toEqual(
      expect.arrayContaining(classesOf(styles.tourPositionerClassName)),
    )
    const popup = slot('tour-popup')!
    expect(popup.getAttribute('role')).toBe('dialog')
    expect(classes(popup)).toEqual(classesOf(styles.tourPopupClassName))
    expect(popup.getAttribute('aria-labelledby')).toBe(slot('tour-title')!.id)
    expect(popup.getAttribute('aria-describedby')).toBe(slot('tour-description')!.id)
    expect(slot('tour-title')!.tagName).toBe('H2')
    expect(classes(slot('tour-title')!)).toEqual(classesOf(styles.tourTitleClassName))
    expect(classes(slot('tour-description')!)).toEqual(classesOf(styles.tourDescriptionClassName))
    expect(classes(slot('tour-progress')!)).toEqual(classesOf(styles.tourProgressClassName))
    expect(slot('tour-progress')!.textContent).toBe('1 of 2')
    expect(classes(slot('tour-previous')!)).toEqual(button('outline'))
    expect(slot('tour-previous')!.getAttribute('aria-disabled')).toBe('true')
    expect(classes(slot('tour-next')!)).toEqual(button('default'))
    expect(slot('tour-next')!.textContent).toBe('Next')
    expect(classes(slot('tour-skip')!)).toEqual(button('ghost'))
    expect(slot('tour-skip')!.textContent).toBe('Skip tour')
    expect(classes(slot('tour-close')!)).toEqual(button('ghost'))
    expect(slot('tour-close')!.textContent).toBe('Close tour')
    expect(slot('tour-spotlight')).toBeNull()
    expect(slot('tour-arrow')).toBeNull()
  })

  it('moves to the last step with Next and closes with Done', async () => {
    await render(Example)
    await settle()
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
    await render(Targeted)
    await settle()
    giveBox(document.getElementById('anchor')!)
    slot('tour-trigger')!.click()
    await settle()
    expect(classes(slot('tour-spotlight')!)).toEqual(
      expect.arrayContaining(classesOf(styles.tourSpotlightClassName)),
    )
    expect(slot('tour-spotlight')!.getAttribute('aria-hidden')).toBe('true')
    expect(classes(slot('tour-arrow')!)).toEqual(
      expect.arrayContaining(classesOf(styles.tourArrowClassName)),
    )
  })
})
