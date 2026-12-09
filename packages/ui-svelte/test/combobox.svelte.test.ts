import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ComboboxFixture from './fixtures/ComboboxFixture.svelte'
import ComboboxPortalOrderFixture from './fixtures/ComboboxPortalOrderFixture.svelte'

const cleanups: (() => void)[] = []
afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup())
})

async function render(props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(ComboboxFixture, { target: container, props })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await settle()
  return container
}

const settle = async () => {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 0))
}

/** Polls until `condition` holds. */
async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const input = () => byId('input') as HTMLInputElement

/** Types `text` as the browser reports it: the new value, then an `input` event. */
function type(text: string) {
  const element = input()
  element.focus()
  element.value = text
  element.dispatchEvent(
    new InputEvent('input', { bubbles: true, data: text, inputType: 'insertText' }),
  )
}

/** A press as the browser sends it: pointer down, mouse down, then the click. */
function press(element: Element) {
  element.dispatchEvent(
    Object.assign(new MouseEvent('pointerdown', { bubbles: true, button: 0 }), {
      pointerType: 'mouse',
    }),
  )
  element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
}

describe('Svelte Combobox', () => {
  it('filters the items as the input value changes and shows the empty state', async () => {
    const onInputValueChange = vi.fn()
    await render({ rootProps: { onInputValueChange } })
    expect(input().getAttribute('role')).toBe('combobox')
    expect(input().getAttribute('aria-expanded')).toBe('false')

    type('an')
    await until(() => byId('item-banana') != null)
    expect(input().getAttribute('aria-expanded')).toBe('true')
    expect(byId('item-banana')).not.toBe(null)
    expect(byId('item-apple')).toBe(null)
    expect(onInputValueChange.mock.calls[0][0]).toBe('an')
    expect(onInputValueChange.mock.calls[0][1].reason).toBe('input-change')

    type('zzz')
    await until(() => byId('item-banana') == null)
    expect(byId('list')!.hasAttribute('data-empty')).toBe(true)
    await until(() => byId('empty')!.textContent === 'No results')
    expect(byId('empty')!.textContent).toBe('No results')
  })

  it('inserts the end Dismiss button once while the popup opens and the items render', async () => {
    await render({ items: Array.from({ length: 40 }, (_, index) => `item-${index}`) })
    let inserted = 0
    const watch = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof HTMLElement && node.getAttribute('aria-label') === 'Dismiss') {
            inserted += 1
          }
        }
      }
    })
    watch.observe(document.body, { childList: true, subtree: true })
    type('item')
    await until(() => byId('item-item-39') != null)
    await settle()
    watch.disconnect()
    expect(inserted).toBeLessThanOrEqual(2)
  })

  it('selects an item, fills the input and closes the popup', async () => {
    const onValueChange = vi.fn()
    await render({ rootProps: { defaultOpen: true, onValueChange } })
    await until(() => byId('item-cherry') != null)

    press(byId('item-cherry')!)
    await until(() => input().getAttribute('aria-expanded') === 'false')

    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('cherry')
    expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
    expect(input().value).toBe('cherry')
  })

  it('highlights items with the arrow keys and selects the highlighted one with Enter', async () => {
    const onValueChange = vi.fn()
    await render({ rootProps: { onValueChange } })
    input().focus()

    input().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    await until(() => byId('item-apple')?.hasAttribute('data-highlighted') ?? false)
    expect(input().getAttribute('aria-activedescendant')).toBe(byId('item-apple')!.id)

    input().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    await until(() => byId('item-banana')!.hasAttribute('data-highlighted'))
    input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await until(() => onValueChange.mock.calls.length > 0)

    expect(onValueChange.mock.calls[0][0]).toBe('banana')
    expect(input().value).toBe('banana')
  })

  it('does not open on an input press with `openOnInputClick={false}`', async () => {
    await render({ rootProps: { openOnInputClick: false } })

    press(input())
    await settle()
    expect(input().getAttribute('aria-expanded')).toBe('false')

    type('a')
    await until(() => input().getAttribute('aria-expanded') === 'true')
    expect(input().getAttribute('aria-expanded')).toBe('true')
  })

  // Upstream's case renders the content through `ReactDOM.createPortal` (a named divergence); a
  // Svelte popup counts a press in a `FloatingPortal` below it as inside through its bubbling.
  it('does not dismiss when pressing portalled content inside the popup but outside the list', async () => {
    await render({ rootProps: { defaultOpen: true }, portalled: true })
    await until(() => byId('portalled') != null)
    const portalled = byId('portalled')!
    expect(byId('popup')!.contains(portalled)).toBe(false)

    press(portalled)
    document.body.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
    await settle()

    expect(input().getAttribute('aria-expanded')).toBe('true')
  })

  it('dismisses when pressing outside the popup', async () => {
    await render({ rootProps: { defaultOpen: true } })
    await until(() => byId('list') != null)
    expect(input().getAttribute('aria-expanded')).toBe('true')

    press(document.body)
    document.body.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
    await until(() => input().getAttribute('aria-expanded') === 'false')

    expect(input().getAttribute('aria-expanded')).toBe('false')
  })
})

describe('Svelte Combobox portal into its own parent', () => {
  it('puts the portal node at the end and the guards and owner before the hidden input', async () => {
    const host = document.createElement('div')
    document.body.append(host)
    const app = mount(ComboboxPortalOrderFixture, { target: host, props: { host } })
    cleanups.push(() => {
      unmount(app)
      host.remove()
    })
    await settle()
    expect(byId('popup')).toBe(null)

    byId('trigger')!.click()
    await until(() => host.querySelectorAll('[data-base-ui-focus-guard]').length === 2)
    await settle()

    // React appends the portal node to the container, then inserts the guards and the owner
    // before the next element it rendered after them: the hidden input.
    const order = Array.from(host.children, (element) => {
      if (element.hasAttribute('data-base-ui-portal')) {
        return 'portal'
      }
      if (element.hasAttribute('data-base-ui-focus-guard')) {
        return 'guard'
      }
      if (element.hasAttribute('aria-owns')) {
        return 'owner'
      }
      return element.localName
    })
    expect(order).toEqual(['button', 'guard', 'owner', 'guard', 'input', 'portal'])
  })
})
