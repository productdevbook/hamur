/**
 * Translation of the `multiline inline trigger` tests of `PreviewCardPositioner.test.tsx` that the
 * neutral run cannot execute: upstream's `hoverAt` helper fires two events without awaiting them
 * and the next line reads the DOM, but Vue renders in a microtask (`fireEvent` here resolves after
 * a flush). Assertions are upstream's; the helper is awaited.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { Fragment, h } from 'vue'
import { createEvent } from '@testing-library/dom'
import { PreviewCard } from '../../src/preview-card'
import { fireEvent, isJSDOM, render, screen, waitFor } from './helpers'

const text = (value: string) => () => value

const multilineWrapperStyle = { width: '140px' }
// These tests dispatch pointer coordinates directly. Exclude the real browser cursor so it cannot
// generate a competing hover event over a different inline line.
const multilineTriggerStyle = {
  display: 'inline',
  lineHeight: '20px',
  pointerEvents: 'none',
}
const triggerText =
  'This is a long text that will wrap across multiple lines in the trigger element'

function expectWithin(actual: number, expected: number, tolerance = 2) {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(tolerance)
}

/** `fireEvent.<name>(target, init)` of @testing-library/react: create the event, dispatch, flush. */
const fire = async (name: string, target: Element, init?: object) => {
  const result = await fireEvent(target, (createEvent as any)[name](target, init))
  // Its `mouseEnter` and `mouseLeave` also dispatch the bubbling `mouseover` and `mouseout`.
  if (name === 'mouseEnter') {
    await fireEvent(target, (createEvent as any).mouseOver(target, init))
  } else if (name === 'mouseLeave') {
    await fireEvent(target, (createEvent as any).mouseOut(target, init))
  }
  return result
}

async function hoverAt(element: Element, clientX: number, clientY: number) {
  await fire('mouseEnter', element, { clientX, clientY })
  await fire('mouseMove', element, { clientX, clientY })
}

const center = (rect: DOMRect) => ({
  x: rect.left + rect.width / 2,
  y: rect.top + rect.height / 2,
})

function card(options: {
  rootProps?: Record<string, unknown>
  triggerProps?: Record<string, unknown>
  positionerProps?: Record<string, unknown>
  popupProps?: Record<string, unknown>
}) {
  return h('div', { style: multilineWrapperStyle }, [
    h(PreviewCard.Root, options.rootProps ?? null, () => [
      h(
        PreviewCard.Trigger,
        {
          delay: 0,
          'data-testid': 'trigger',
          style: multilineTriggerStyle,
          ...options.triggerProps,
        },
        text(triggerText),
      ),
      h(PreviewCard.Portal, null, () =>
        h(
          PreviewCard.Positioner,
          {
            'data-testid': 'positioner',
            side: 'bottom',
            sideOffset: 5,
            ...options.positionerProps,
          },
          () =>
            h(
              PreviewCard.Popup,
              { style: { width: '80px', height: '40px' }, ...options.popupProps },
              text('Preview Content'),
            ),
        ),
      ),
    ]),
  ])
}

describe.skipIf(isJSDOM)('<PreviewCard.Positioner /> multiline inline trigger', () => {
  afterEach(() => {
    window.scrollTo(0, 0)
    document.documentElement.style.height = ''
    document.body.style.height = ''
    document.body.style.margin = ''
  })

  it('positions the popup relative to the hovered line of a multiline trigger', async () => {
    await render(() => card({}))

    const trigger = screen.getByTestId('trigger')
    const triggerRects = trigger.getClientRects()

    expect(triggerRects.length).toBeGreaterThan(2)

    // Enter over the second line so opening on hover uses the correct inline rect.
    const secondLineRect = triggerRects[1]
    const { x, y } = center(secondLineRect)

    await hoverAt(trigger, x, y)

    const positioner = screen.getByTestId('positioner')
    await waitFor(() => {
      expect(positioner).toBeVisible()
    })

    // The positioner should be positioned relative to the second line,
    // not the first line or the bounding client rect.
    // y-coordinate should be close to the second line's bottom + sideOffset
    const expectedY = secondLineRect.bottom + 5

    await waitFor(() => {
      expectWithin(positioner.getBoundingClientRect().y, expectedY)
    })

    // x-coordinate should also be relative to where we hovered on the second line
    const { x: positionerX } = positioner.getBoundingClientRect()
    expect(positionerX).toBeGreaterThanOrEqual(secondLineRect.left - 10)
    expect(positionerX).toBeLessThanOrEqual(secondLineRect.right + 10)
  })

  it('keeps the popup aligned after page scroll', async () => {
    document.documentElement.style.height = '4000px'
    document.body.style.height = '4000px'
    document.body.style.margin = '0'

    await render(() =>
      h('div', [
        h('div', { style: { height: '1200px' } }),
        card({}),
        h('div', { style: { height: '1200px' } }),
      ]),
    )

    window.scrollTo(0, 1000)

    await waitFor(() => {
      expect(window.scrollY).toBe(1000)
    })

    const trigger = screen.getByTestId('trigger')
    const triggerRects = trigger.getClientRects()

    expect(triggerRects.length).toBeGreaterThan(1)

    const secondLineRect = triggerRects[1]
    const { x, y } = center(secondLineRect)

    await hoverAt(trigger, x, y)

    const positioner = screen.getByTestId('positioner')
    await waitFor(() => {
      expect(positioner).toBeVisible()
    })

    const expectedY = secondLineRect.bottom + 5

    await waitFor(() => {
      expectWithin(positioner.getBoundingClientRect().y, expectedY)
    })

    const { x: positionerX } = positioner.getBoundingClientRect()
    expect(positionerX).toBeGreaterThanOrEqual(secondLineRect.left - 10)
    expect(positionerX).toBeLessThanOrEqual(secondLineRect.right + 10)
  })

  it('stays anchored to the opened line while already open', async () => {
    let positionUpdateCount = 0
    await render(() =>
      card({
        positionerProps: {
          sideOffset: () => {
            positionUpdateCount += 1
            return 5
          },
        },
      }),
    )

    const trigger = screen.getByTestId('trigger')
    const triggerRects = trigger.getClientRects()

    expect(triggerRects.length).toBeGreaterThan(2)

    const firstLineRect = triggerRects[0]
    const secondLineRect = triggerRects[1]

    const first = center(firstLineRect)
    await hoverAt(trigger, first.x, first.y)

    const positioner = screen.getByTestId('positioner')
    await waitFor(() => {
      expectWithin(positioner.getBoundingClientRect().y, firstLineRect.bottom + 5)
    })
    const positionUpdateCountBeforeReentry = positionUpdateCount

    await fire('mouseLeave', trigger)
    const second = center(secondLineRect)
    await hoverAt(trigger, second.x, second.y)

    window.dispatchEvent(new Event('resize'))
    await waitFor(() => {
      expect(positionUpdateCount).toBeGreaterThan(positionUpdateCountBeforeReentry)
    })

    expectWithin(positioner.getBoundingClientRect().y, firstLineRect.bottom + 5)
  })

  it('re-anchors to a newly entered line while reopening during close transition', async () => {
    ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = false
    const style = `
      @keyframes preview-card-inline-reentry-close-transition {
        from { opacity: 1; }
        to { opacity: 0.01; }
      }
      [data-testid="popup"][data-ending-style] {
        animation: preview-card-inline-reentry-close-transition 1000ms linear forwards;
      }
    `

    await render(() =>
      h(Fragment, [
        h('style', style),
        card({ triggerProps: { closeDelay: 0 }, popupProps: { 'data-testid': 'popup' } }),
      ]),
    )

    const trigger = screen.getByTestId('trigger')
    const triggerRects = trigger.getClientRects()

    expect(triggerRects.length).toBeGreaterThan(2)

    const firstLineRect = triggerRects[0]
    const secondLineRect = triggerRects[1]

    const first = center(firstLineRect)
    await hoverAt(trigger, first.x, first.y)

    const positioner = screen.getByTestId('positioner')
    await waitFor(() => {
      expectWithin(positioner.getBoundingClientRect().y, firstLineRect.bottom + 5)
    })

    await fire('mouseLeave', trigger)
    await waitFor(() => {
      expect(screen.getByTestId('popup')).toHaveAttribute('data-ending-style')
    })

    const second = center(secondLineRect)
    await fire('mouseMove', trigger, { clientX: second.x, clientY: second.y })
    await fire('mouseEnter', trigger, { clientX: second.x, clientY: second.y })

    await waitFor(() => {
      expectWithin(positioner.getBoundingClientRect().y, secondLineRect.bottom + 5)
    })
  })
})
