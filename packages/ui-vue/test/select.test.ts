import { createApp, h, nextTick } from 'vue'
import type { Component } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import '@testing-library/jest-dom/vitest'
import { BubblingPortal } from './bubblingPortal'
import { Select } from '../src/select'
import { Field } from '../src/field'

// `platform.engine.gecko`, switchable per test (a module namespace cannot be assigned).
const engine = vi.hoisted(() => ({ gecko: false }))
vi.mock('@hamur/ui-utils/platform', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@hamur/ui-utils/platform')>()
  return {
    platform: {
      ...actual.platform,
      engine: new Proxy(actual.platform.engine, {
        get: (target, key) => (key === 'gecko' ? engine.gecko : target[key as keyof typeof target]),
      }),
    },
  }
})

const isJSDOM = /jsdom/.test(window.navigator.userAgent)

const cleanups: Array<() => void> = []
afterEach(() => {
  engine.gecko = false
  while (cleanups.length) {
    cleanups.pop()!()
  }
})

function mount(root: Component | (() => any)) {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp(typeof root === 'function' ? { render: root } : root)
  app.mount(host)
  cleanups.push(() => {
    app.unmount()
    host.remove()
  })
  return host
}

function pointerDown(element: Element) {
  element.dispatchEvent(
    Object.assign(new MouseEvent('pointerdown', { bubbles: true, button: 0 }), {
      pointerType: 'mouse',
    }),
  )
}

/** A press as the browser sends it: pointer down, then the click. */
function press(element: Element) {
  pointerDown(element)
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
}

function popup(items: string[], extra: any[] = []) {
  return h(Select.Portal, null, () => [
    h(Select.Positioner, null, () => [
      h(Select.Popup, null, () => [
        h(Select.List, null, () =>
          items.map((item) => h(Select.Item, { value: item, key: item }, () => item)),
        ),
        ...extra,
      ]),
    ]),
  ])
}

describe('Select', () => {
  it('selects an item and reports the value through valueChange and update:value', async () => {
    const onValueChange = vi.fn()
    const onUpdate = vi.fn()
    mount(() =>
      h(Select.Root, { defaultOpen: true, onValueChange, 'onUpdate:value': onUpdate }, () => [
        h(Select.Trigger, { 'data-testid': 'trigger' }, () => h(Select.Value)),
        popup(['a', 'b']),
      ]),
    )

    await waitFor(() => expect(screen.getByRole('option', { name: 'b' })).toBeInTheDocument())
    press(screen.getByRole('option', { name: 'b' }))

    await waitFor(() => expect(screen.getByTestId('trigger')).toHaveTextContent('b'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('b')
    expect(onUpdate).toHaveBeenCalledWith('b')
  })

  it('does not dismiss when pressing portalled content inside the popup but outside the list', async () => {
    // Vue events follow the DOM, so a press in a portal node counts as inside the popup through
    // the popup's bubbling (`usePortalBubbling` forwards it); a plain `Teleport` does not.
    mount(() =>
      h(Select.Root, { defaultOpen: true }, () => [
        h(Select.Trigger, null, () => 'Open'),
        popup(['apple'], [h(BubblingPortal, null, () => h('div', 'Portalled content'))]),
      ]),
    )

    await waitFor(() => expect(screen.getByText('Portalled content')).toBeInTheDocument())
    press(screen.getByText('Portalled content'))
    document.body.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
    await nextTick()

    expect(screen.getByRole('listbox')).toBeInTheDocument()
  })

  it('toggles items pressed one after another in one task', async () => {
    const onValueChange = vi.fn()
    mount(() =>
      h(Select.Root, { multiple: true, defaultOpen: true, defaultValue: [], onValueChange }, () => [
        h(Select.Trigger, null, () => h(Select.Value)),
        popup(['a', 'b', 'c']),
      ]),
    )

    await waitFor(() => expect(screen.getByRole('option', { name: 'c' })).toBeInTheDocument())

    // The handlers read the value the first press wrote, with no render in between.
    press(screen.getByRole('option', { name: 'a' }))
    press(screen.getByRole('option', { name: 'c' }))
    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([['a'], ['a', 'c']])

    await waitFor(() =>
      expect(screen.getByRole('option', { name: 'c' })).toHaveAttribute('data-selected'),
    )
    expect(screen.getByRole('option', { name: 'b' })).not.toHaveAttribute('data-selected')
  })

  it('submits the selected value through the hidden input and shows it again after autofill', async () => {
    const host = mount(() =>
      h(Field.Root, null, () =>
        h(Select.Root, { name: 'fruit', defaultValue: 'b', readOnly: true }, () => [
          h(Select.Trigger, null, () => h(Select.Value)),
          popup(['a', 'b']),
        ]),
      ),
    )
    await nextTick()

    const input = host.querySelector<HTMLInputElement>('input[name="fruit"]')!
    expect(input.value).toBe('b')

    // A read-only select ignores the autofill, and the input shows the value it holds again.
    input.value = 'a'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    await nextTick()
    expect(input.value).toBe('b')
  })

  it('keeps the trigger anchored and closed items mounted for typeahead after focus', async () => {
    const host = mount(() =>
      h(Select.Root, { defaultValue: 'a' }, () => [
        h(Select.Trigger, { 'data-testid': 'trigger' }, () => h(Select.Value)),
        popup(['a', 'b']),
      ]),
    )
    const trigger = screen.getByTestId('trigger')
    trigger.focus()

    // Focusing the trigger mounts the items while closed, so typeahead finds them.
    await waitFor(() => expect(host.ownerDocument.querySelector('[role="option"]')).not.toBeNull())
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })
})

function mountSelect(
  rootProps: Record<string, unknown> = {},
  { arrow = false, positionerProps = {} as Record<string, unknown> } = {},
) {
  // The portal goes into the element the select is declared in, like the parity demo's, so the
  // guards are siblings of the portal node and marked one by one.
  const container = { current: null as HTMLElement | null }
  mount(() =>
    // Away from the viewport's top edge, so the popup can align with the trigger.
    h('div', { ref: (el: any) => (container.current = el), style: { paddingTop: '100px' } }, [
      h(Select.Root, { defaultValue: 'a', ...rootProps }, () => [
        h(Select.Trigger, { 'data-testid': 'trigger', style: { width: '200px' } }, () =>
          h(Select.Value),
        ),
        h(Select.Portal, { container }, () => [
          h(Select.Positioner, { 'data-testid': 'positioner', ...positionerProps }, () => [
            h(Select.Popup, null, () => [
              arrow ? h(Select.Arrow, { 'data-testid': 'arrow' }) : null,
              h(Select.List, null, () =>
                ['a', 'b'].map((item) => h(Select.Item, { value: item, key: item }, () => item)),
              ),
            ]),
          ]),
        ]),
      ]),
      h('button', { 'data-testid': 'outside' }, 'Outside'),
    ]),
  )
}

async function focusTrigger() {
  const trigger = screen.getByTestId('trigger')
  trigger.focus()
  // Focusing the trigger mounts the closed popup.
  await waitFor(() => expect(screen.getByTestId('positioner')).toBeInTheDocument())
  return trigger
}

async function settle() {
  for (let i = 0; i < 5; i++) {
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
}

describe('Select open performance', () => {
  // BN-270: opening changes the list's class and style and the root's list navigation props;
  // neither may render the items again. Only the item that becomes highlighted renders.
  it('renders only the item whose state changes when the popup opens again', async () => {
    const items = ['a', 'b', 'c', 'd']
    const renders = new Map<string, number>()
    mount(() =>
      h(Select.Root, null, () => [
        h(Select.Trigger, { 'data-testid': 'trigger' }, () => h(Select.Value)),
        h(Select.Portal, null, () =>
          h(Select.Positioner, null, () =>
            h(Select.Popup, null, () =>
              h(Select.List, null, () =>
                items.map((value) =>
                  h(
                    Select.Item,
                    {
                      key: value,
                      value,
                      render: (props: Record<string, unknown>) => {
                        renders.set(value, (renders.get(value) ?? 0) + 1)
                        return h('div', props)
                      },
                    },
                    () => value,
                  ),
                ),
              ),
            ),
          ),
        ),
      ]),
    )
    const user = userEvent.setup()
    const trigger = screen.getByTestId('trigger')

    await user.click(trigger)
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'))
    await settle()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'))
    await settle()
    renders.clear()

    await user.click(trigger)
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'))
    await settle()

    expect([...renders.values()].reduce((sum, count) => sum + count, 0)).toBeLessThanOrEqual(1)
  })
})

describe('Select parity details', () => {
  it('does not position the popup while it is closed', async () => {
    mountSelect()
    await focusTrigger()
    // Let any positioning pass that was started resolve.
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(screen.getByTestId('positioner').style.getPropertyValue('--transform-origin')).toBe('')
  })

  it('leaves the outside guards and owner of a popup that was mounted while closed unmarked', async () => {
    const user = userEvent.setup()
    mountSelect({ modal: false })
    await focusTrigger()

    await user.keyboard('{ArrowDown}')
    await waitFor(() =>
      expect(screen.getByTestId('trigger')).toHaveAttribute('aria-expanded', 'true'),
    )
    await waitFor(() =>
      expect(
        document.querySelectorAll('[data-base-ui-focus-guard][data-type="outside"]'),
      ).toHaveLength(2),
    )
    // A sibling of the portal node that was already there is marked.
    await waitFor(() => expect(screen.getByTestId('outside')).toHaveAttribute('data-base-ui-inert'))

    // Upstream marks before the guards and owner that the opening render adds exist.
    const outsideGuards = document.querySelectorAll(
      '[data-base-ui-focus-guard][data-type="outside"]',
    )
    for (const element of [...outsideGuards, document.querySelector('[aria-owns]')!]) {
      expect(element).not.toHaveAttribute('data-base-ui-inert')
    }
  })

  // jsdom has no layout, so the popup falls back from aligning with the trigger.
  it.skipIf(isJSDOM)(
    'seeds the available size again once a popup aligned with the trigger closes',
    async () => {
      const user = userEvent.setup()
      mountSelect()
      const trigger = await focusTrigger()
      const positioner = screen.getByTestId('positioner')

      await user.keyboard('{ArrowDown}')
      await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'))
      await waitFor(() => expect(positioner).not.toHaveAttribute('hidden'))
      // Aligned with the trigger, so the popup has no side.
      await waitFor(() => expect(positioner).toHaveAttribute('data-side', 'none'))
      // As `size()` writes it while open.
      positioner.style.setProperty('--available-width', '321px')
      positioner.style.setProperty('--available-height', '123px')

      await user.keyboard('{Escape}')
      await waitFor(() => expect(positioner).toHaveAttribute('hidden'))
      expect(positioner.style.getPropertyValue('--available-width')).toBe('100vw')
      expect(positioner.style.getPropertyValue('--available-height')).toBe('100vh')
    },
  )

  it.skipIf(isJSDOM)(
    'positions the hidden popup once more when its arrow mounts as an aligned popup closes',
    async () => {
      const user = userEvent.setup()
      mountSelect({}, { arrow: true })
      const trigger = await focusTrigger()
      const positioner = screen.getByTestId('positioner')

      await user.keyboard('{ArrowDown}')
      await waitFor(() => expect(positioner).toHaveAttribute('data-side', 'none'))
      // Aligned with the trigger, the popup renders no arrow.
      await waitFor(() => expect(screen.queryByTestId('arrow')).toBe(null))
      await waitFor(() =>
        expect(positioner.style.getPropertyValue('--transform-origin')).not.toBe(''),
      )
      const openOrigin = positioner.style.getPropertyValue('--transform-origin')

      await user.keyboard('{Escape}')
      await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'))
      await waitFor(() => expect(screen.getByTestId('arrow')).toBeInTheDocument())
      // Upstream's arrow ref still sees the popup positioned and measures it hidden, at 0x0, so
      // the transform origin moves.
      await waitFor(() =>
        expect(positioner.style.getPropertyValue('--transform-origin')).not.toBe(openOrigin),
      )
    },
  )

  it.each([
    { name: 'opens at the top in Firefox', gecko: true, expected: 0 },
    { name: 'keeps the offset in other engines', gecko: false, expected: 40 },
  ])('$name after the list closed scrolled down', async ({ gecko, expected }) => {
    engine.gecko = gecko
    const user = userEvent.setup()
    // Not aligned with the trigger: the alignment pass sets the list's offset itself.
    mountSelect({}, { positionerProps: { alignItemWithTrigger: false } })
    const trigger = await focusTrigger()
    const positioner = screen.getByTestId('positioner')
    const list = screen.getByRole('listbox', { hidden: true })
    // Chromium and WebKit keep a hidden list's offset, as upstream's does there. Firefox brings
    // it back for Vue only, whose DOM keeps the list's child-index path (see Select.Root). The
    // stub keeps the offset the way the browsers do; jsdom has none.
    let scrollTop = 0
    Object.defineProperty(list, 'scrollTop', {
      configurable: true,
      get: () => scrollTop,
      set: (value: number) => {
        scrollTop = value
      },
    })

    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(positioner).not.toHaveAttribute('hidden'))
    scrollTop = 40
    await user.keyboard('{Escape}')
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'))
    await waitFor(() => expect(positioner).toHaveAttribute('hidden'))
    expect(list.scrollTop).toBe(40)

    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(positioner).not.toHaveAttribute('hidden'))
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'))
    // The reset runs in the flush that shows the popup; let the opening frame pass.
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    expect(list.scrollTop).toBe(expected)
  })
})
