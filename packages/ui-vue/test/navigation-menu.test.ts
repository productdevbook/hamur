import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick } from 'vue'
import { configure, screen, waitFor } from '@testing-library/dom'
import '@testing-library/jest-dom/vitest'
import { NavigationMenu } from '../src/navigation-menu'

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

const flush = async () => {
  await nextTick()
  await nextTick()
}

function menu(rootProps: Record<string, unknown> = {}, linkProps: Record<string, unknown> = {}) {
  return () =>
    h(NavigationMenu.Root, rootProps, () => [
      h(NavigationMenu.List, null, () => [
        h(NavigationMenu.Item, { value: 'one' }, () => [
          h(NavigationMenu.Trigger, { 'data-testid': 'trigger-1', delay: 0 }, () => [
            'One',
            h(NavigationMenu.Icon, { 'data-testid': 'icon-1' }),
          ]),
          h(NavigationMenu.Content, { 'data-testid': 'content-1' }, () =>
            h(
              NavigationMenu.Link,
              { href: '#one', 'data-testid': 'link-1', ...linkProps },
              () => 'Link',
            ),
          ),
        ]),
        h(NavigationMenu.Item, { value: 'two' }, () => [
          h(NavigationMenu.Trigger, { 'data-testid': 'trigger-2' }, () => 'Two'),
          h(NavigationMenu.Content, { 'data-testid': 'content-2' }, () => 'Content two'),
        ]),
      ]),
      h(NavigationMenu.Portal, null, () =>
        h(NavigationMenu.Positioner, { 'data-testid': 'positioner' }, () =>
          h(NavigationMenu.Popup, { 'data-testid': 'popup' }, () =>
            h(NavigationMenu.Viewport, { 'data-testid': 'viewport' }),
          ),
        ),
      ),
    ])
}

// jsdom has no layout: place trigger two to the right of trigger one.
function placeTriggers() {
  const rect = (left: number) =>
    ({
      left,
      top: 0,
      right: left + 80,
      bottom: 30,
      width: 80,
      height: 30,
      x: left,
      y: 0,
    }) as DOMRect
  vi.spyOn(screen.getByTestId('trigger-1'), 'getBoundingClientRect').mockReturnValue(rect(0))
  vi.spyOn(screen.getByTestId('trigger-2'), 'getBoundingClientRect').mockReturnValue(rect(100))
}

function arrowDown(element: HTMLElement) {
  element.focus()
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
  )
}

describe('Vue NavigationMenu', () => {
  it('opens the content of an item from its trigger and reports the value', async () => {
    const onValueChange = vi.fn()
    mount(menu({ onValueChange }))
    const trigger = screen.getByTestId('trigger-1')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')

    trigger.click()
    await waitFor(() => expect(screen.getByTestId('content-1')).toBeInTheDocument())

    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(trigger).toHaveAttribute('data-popup-open')
    expect(screen.getByTestId('icon-1')).toHaveAttribute('data-popup-open')
    expect(screen.getByTestId('viewport')).toContainElement(screen.getByTestId('content-1'))
    expect(onValueChange.mock.calls.map((call) => [call[0], call[1].reason])).toEqual([
      ['one', 'trigger-press'],
    ])
  })

  it('reads live state when two clicks arrive in one task', async () => {
    const onValueChange = vi.fn()
    mount(menu({ onValueChange }))
    const trigger = screen.getByTestId('trigger-1')

    trigger.click()
    await waitFor(() => expect(screen.getByTestId('content-1')).toBeInTheDocument())

    // No awaiting in between: the second click must see the close the first one made, so it opens
    // the item again, and each press toggles against the state it started with.
    trigger.click()
    trigger.click()
    await flush()

    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual(['one', null, 'one'])
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'))
    expect(screen.getByTestId('content-1')).toBeInTheDocument()
  })

  it('switches the open content when another trigger is clicked', async () => {
    mount(menu())
    screen.getByTestId('trigger-1').click()
    await waitFor(() => expect(screen.getByTestId('content-1')).toBeInTheDocument())

    screen.getByTestId('trigger-2').click()
    await waitFor(() =>
      expect(screen.getByTestId('trigger-2')).toHaveAttribute('aria-expanded', 'true'),
    )
    await waitFor(() => expect(screen.getByTestId('content-2')).toBeInTheDocument())
    expect(screen.getByTestId('trigger-1')).toHaveAttribute('aria-expanded', 'false')
  })

  it('closes when a link with closeOnClick is pressed', async () => {
    const onValueChange = vi.fn()
    mount(menu({ onValueChange }, { closeOnClick: true }))
    screen.getByTestId('trigger-1').click()
    await waitFor(() => expect(screen.getByTestId('link-1')).toBeInTheDocument())

    screen.getByTestId('link-1').click()
    await waitFor(() => expect(screen.queryByTestId('content-1')).toBeNull())
    expect(onValueChange.mock.calls.at(-1)?.[1].reason).toBe('link-press')
  })

  it('follows a controlled value and keeps it until the model changes', async () => {
    const onValueChange = vi.fn()
    mount(menu({ value: 'two', onValueChange }))
    await waitFor(() => expect(screen.getByTestId('content-2')).toBeInTheDocument())

    screen.getByTestId('trigger-1').click()
    await flush()

    expect(onValueChange).toHaveBeenCalledWith('one', expect.anything())
    expect(screen.getByTestId('trigger-2')).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByTestId('content-2')).toBeInTheDocument()
  })

  it('renders a nav root, and a list of the items', () => {
    mount(menu())
    const trigger = screen.getByTestId('trigger-1')
    expect(trigger.closest('nav')).not.toBeNull()
    expect(trigger.closest('ul')).not.toBeNull()
    expect(trigger.closest('li')).not.toBeNull()
  })

  describe('activation direction', () => {
    it('is set when ArrowDown moves the open popup to the trigger on the right', async () => {
      mount(menu())
      placeTriggers()
      screen.getByTestId('trigger-1').click()
      await waitFor(() => expect(screen.getByTestId('content-1')).toBeInTheDocument())

      arrowDown(screen.getByTestId('trigger-2'))
      await waitFor(() => expect(screen.getByTestId('content-2')).toHaveAttribute('data-open'))
      expect(screen.getByTestId('content-2')).toHaveAttribute('data-activation-direction', 'right')
    })

    it('is not set when ArrowDown opens a closed menu after another trigger was active', async () => {
      mount(menu())
      placeTriggers()
      const triggerOne = screen.getByTestId('trigger-1')
      triggerOne.click()
      await waitFor(() => expect(screen.getByTestId('content-1')).toBeInTheDocument())

      // Closing with focus on the trigger keeps it as the previous trigger, like a click does.
      triggerOne.focus()
      triggerOne.click()
      await waitFor(() => expect(screen.queryByTestId('popup')).toBeNull())
      expect(triggerOne).toHaveAttribute('aria-expanded', 'false')

      arrowDown(screen.getByTestId('trigger-2'))
      await waitFor(() => expect(screen.getByTestId('content-2')).toHaveAttribute('data-open'))
      // Upstream reads `mounted` from before the keydown opened the menu: no direction.
      expect(screen.getByTestId('content-2')).not.toHaveAttribute('data-activation-direction')
    })
  })
})
