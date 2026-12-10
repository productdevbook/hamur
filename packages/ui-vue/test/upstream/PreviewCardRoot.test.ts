/**
 * Translation of the parts of `PreviewCardRoot.test.tsx` that the neutral run cannot execute:
 * `popupConformanceTests` (its commit-count test counts React `<Profiler>` commits; the shared Vue
 * suite counts scheduler flushes) and `prop: closeDelay > should close after delay`, which ticks
 * fake timers and reads the DOM on the next line, while Vue renders in a microtask. Assertions are
 * upstream's; the clock is awaited.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Fragment, defineComponent, h, markRaw } from 'vue'
import type { PropType } from 'vue'
import { createEvent } from '@testing-library/dom'
import { PreviewCard } from '../../src/preview-card'
import { popupConformanceTests } from './popupConformanceTests'
import { fireEvent, flush, isJSDOM, render, screen } from './helpers'

const OPEN_DELAY = 600

const text = (value: string) => () => value

async function flushMicrotasks() {
  for (let i = 0; i < 10; i += 1) {
    await Promise.resolve()
  }
  await flush()
}

/** `fireEvent.<name>(target, init)` of @testing-library/react: create the event, dispatch, flush. */
const fire = async (name: string, target: Element | Document | Window, init?: object) => {
  const result = await fireEvent(target, (createEvent as any)[name](target, init))
  // Its `mouseEnter` and `mouseLeave` also dispatch the bubbling `mouseover` and `mouseout`.
  if (name === 'mouseEnter') {
    await fireEvent(target, (createEvent as any).mouseOver(target, init))
  } else if (name === 'mouseLeave') {
    await fireEvent(target, (createEvent as any).mouseOut(target, init))
  }
  return result
}

async function resetBrowserPointer() {
  if (!isJSDOM) {
    const { userEvent: browserUserEvent } = await import('vitest/browser')
    await browserUserEvent.unhover(document.body)
  }
}

// The shared renderer waits on a real timer, so fake timers are installed after mounting (the
// analogue of `createRenderer().clock.withFakeTimers()`); the shared `afterEach` restores them.
async function renderFakeTimers(factory: () => any) {
  const result = await render(factory)
  vi.useFakeTimers()
  return result
}

const clock = {
  async tick(ms: number) {
    vi.advanceTimersByTime(ms)
    await flush()
  },
}

interface TestPreviewCardProps {
  rootProps?: Record<string, any>
  triggerProps?: Record<string, any>
}

const fixtureProps = {
  p: { type: Object as PropType<TestPreviewCardProps>, default: () => ({}) },
}

function popupParts() {
  return h(PreviewCard.Portal, null, () =>
    h(PreviewCard.Positioner, { 'data-testid': 'positioner' }, () =>
      h(PreviewCard.Popup, { 'data-testid': 'popup' }, text('Content')),
    ),
  )
}

const ContainedTriggerPreviewCard = defineComponent({
  props: fixtureProps,
  setup: (props) => () =>
    h(PreviewCard.Root, props.p.rootProps ?? {}, () => [
      h(
        PreviewCard.Trigger,
        { href: '#', 'data-testid': 'trigger', ...props.p.triggerProps },
        text('Link'),
      ),
      popupParts(),
    ]),
})

const DetachedTriggerPreviewCard = defineComponent({
  props: fixtureProps,
  setup(props) {
    const handle = markRaw(PreviewCard.createHandle())
    return () =>
      h(Fragment, [
        h(
          PreviewCard.Trigger,
          { href: '#', 'data-testid': 'trigger', ...props.p.triggerProps, handle },
          text('Link'),
        ),
        h(PreviewCard.Root, { ...props.p.rootProps, handle }, () => popupParts()),
      ])
  },
})

const MultipleDetachedTriggersPreviewCard = defineComponent({
  props: fixtureProps,
  setup(props) {
    const handle = markRaw(PreviewCard.createHandle())
    return () =>
      h(Fragment, [
        h(
          PreviewCard.Trigger,
          { href: '#', 'data-testid': 'trigger', ...props.p.triggerProps, handle },
          text('Link'),
        ),
        h(
          PreviewCard.Trigger,
          { href: '#', 'data-testid': 'trigger-2', handle },
          text('Another link'),
        ),
        h(PreviewCard.Root, { ...props.p.rootProps, handle }, () => popupParts()),
      ])
  },
})

describe('<PreviewCard.Root />', () => {
  // Tests here leave the real pointer resting on a trigger, which the next render would put a
  // fresh trigger under, opening the card before the test interacts.
  beforeEach(resetBrowserPointer)

  beforeEach(() => {
    ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  popupConformanceTests({
    createComponent: (props) =>
      h(PreviewCard.Root, props.root, () => [
        h(PreviewCard.Trigger, { href: '#', ...props.trigger }, text('Link')),
        h(PreviewCard.Portal, props.portal, () =>
          h(PreviewCard.Positioner, null, () => h(PreviewCard.Popup, props.popup, text('Content'))),
        ),
      ]),
    triggerMouseAction: 'hover',
  })

  describe.each([
    { name: 'contained triggers', Component: ContainedTriggerPreviewCard },
    { name: 'detached triggers', Component: DetachedTriggerPreviewCard },
    { name: 'multiple detached triggers', Component: MultipleDetachedTriggersPreviewCard },
  ])('when using $name', ({ Component: TestPreviewCard }) => {
    describe('prop: closeDelay', () => {
      it('should close after delay', async () => {
        await renderFakeTimers(() =>
          h(TestPreviewCard, { p: { triggerProps: { closeDelay: 100 } } }),
        )

        const trigger = screen.getByRole('link', { name: 'Link' })

        await fire('mouseEnter', trigger)
        await fire('mouseMove', trigger)

        await clock.tick(OPEN_DELAY)

        await flushMicrotasks()

        expect(screen.getByText('Content')).not.toBe(null)

        await fire('mouseLeave', trigger)

        expect(screen.getByText('Content')).not.toBe(null)

        await clock.tick(100)

        expect(screen.queryByText('Content')).toBe(null)
      })
    })
  })
})
