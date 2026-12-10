import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick } from 'vue'
import { configure, screen, waitFor } from '@testing-library/dom'
import '@testing-library/jest-dom/vitest'
import { PreviewCard } from '../src/preview-card'

configure({ asyncUtilTimeout: 4000 })

const cleanups: Array<() => void> = []
afterEach(() => {
  while (cleanups.length) {
    cleanups.pop()!()
  }
})

function mount(render: () => any) {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({ render })
  app.mount(host)
  cleanups.push(() => {
    app.unmount()
    host.remove()
  })
  return host
}

function card(rootProps: Record<string, unknown> = {}, triggerProps: Record<string, unknown> = {}) {
  return () =>
    h(PreviewCard.Root, rootProps, () => [
      h(
        PreviewCard.Trigger,
        { href: '#', 'data-testid': 'trigger', delay: 0, closeDelay: 0, ...triggerProps },
        () => 'Link',
      ),
      h(PreviewCard.Portal, null, () =>
        h(PreviewCard.Positioner, null, () =>
          h(PreviewCard.Popup, { 'data-testid': 'popup' }, () => 'Content'),
        ),
      ),
    ])
}

describe('Vue PreviewCard', () => {
  it('renders the trigger as a link that reports the open state', async () => {
    mount(card({ defaultOpen: true }))
    const trigger = screen.getByTestId('trigger')

    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
    expect(trigger.tagName).toBe('A')
    expect(trigger).toHaveAttribute('data-popup-open')
  })

  it('reads live state when a focus and a blur arrive in one task', async () => {
    const onOpenChange = vi.fn()
    mount(card({ onOpenChange }))
    const trigger = screen.getByTestId('trigger')

    // No awaiting in between: the blur handler must see the open the focus requested.
    trigger.focus()
    trigger.blur()
    await nextTick()
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(onOpenChange.mock.calls.map((call) => [call[0], call[1].reason])).toEqual([
      [true, 'trigger-focus'],
      [false, 'trigger-focus'],
    ])
    expect(screen.queryByTestId('popup')).toBeNull()
  })

  it('closes when the pointer leaves in the task that it entered', async () => {
    const onOpenChange = vi.fn()
    mount(card({ onOpenChange }))
    const trigger = screen.getByTestId('trigger')

    trigger.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
    trigger.dispatchEvent(new MouseEvent('mouseenter'))
    trigger.dispatchEvent(new MouseEvent('mousemove'))
    trigger.dispatchEvent(new MouseEvent('mouseleave'))
    await nextTick()
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(screen.queryByTestId('popup')).toBeNull()
    // Whatever opened was closed again, never the other way around.
    const states = onOpenChange.mock.calls.map((call) => call[0])
    expect(states.at(-1) ?? false).toBe(false)
  })

  it('marks the viewport content container with data-current, as react-next', async () => {
    mount(() =>
      h(PreviewCard.Root, { defaultOpen: true }, () => [
        h(PreviewCard.Trigger, { href: '#', delay: 0, closeDelay: 0 }, () => 'Link'),
        h(PreviewCard.Portal, null, () =>
          h(PreviewCard.Positioner, null, () =>
            h(PreviewCard.Popup, null, () =>
              h(PreviewCard.Viewport, { 'data-testid': 'viewport' }, () => 'Content'),
            ),
          ),
        ),
      ]),
    )

    await waitFor(() => expect(screen.getByTestId('viewport')).toBeInTheDocument())
    const current = screen.getByTestId('viewport').querySelector('[data-current]')
    expect(current).toHaveTextContent('Content')
    // react-next renders `data-current=""`; upstream's JSX `true` was `"true"`.
    expect(current).toHaveAttribute('data-current', '')
  })
})
