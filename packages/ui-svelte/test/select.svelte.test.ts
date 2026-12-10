import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import SelectFixture from './fixtures/SelectFixture.svelte'

const cleanups: (() => void)[] = []
afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup())
})

async function render(props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(SelectFixture, { target: container, props })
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
const option = (name: string) =>
  Array.from(document.querySelectorAll<HTMLElement>('[role="option"]')).find(
    // The indicator renders a check mark next to a selected item's text.
    (element) => element.textContent?.replace('✔️', '').trim() === name,
  ) ?? null

/** A press as the browser sends it: pointer down, then the click. */
function press(element: Element) {
  element.dispatchEvent(
    Object.assign(new MouseEvent('pointerdown', { bubbles: true, button: 0 }), {
      pointerType: 'mouse',
    }),
  )
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
}

describe('Svelte Select', () => {
  it('selects an item, reports the value and closes the popup', async () => {
    const onValueChange = vi.fn()
    await render({ rootProps: { defaultOpen: true, onValueChange } })
    await until(() => option('b') != null)
    expect(byId('trigger')!.getAttribute('aria-expanded')).toBe('true')

    press(option('b')!)
    await until(() => byId('value')!.textContent === 'b')

    expect(byId('value')!.textContent).toBe('b')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('b')
    expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
    expect(byId('trigger')!.getAttribute('aria-expanded')).toBe('false')
  })

  it('toggles items pressed one after another in one task', async () => {
    const onValueChange = vi.fn()
    await render({
      rootProps: { multiple: true, defaultOpen: true, defaultValue: [], onValueChange },
      items: ['a', 'b', 'c'],
    })
    await until(() => option('c') != null)

    // The handlers read the value the first press wrote, with no render in between.
    press(option('a')!)
    press(option('c')!)
    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([['a'], ['a', 'c']])

    await until(() => option('c')!.hasAttribute('data-selected'))
    expect(option('c')!.hasAttribute('data-selected')).toBe(true)
    expect(option('b')!.hasAttribute('data-selected')).toBe(false)
    expect(byId('indicator-a')).not.toBe(null)
    expect(byId('indicator-b')).toBe(null)
    expect(byId('value')!.textContent).toBe('a, c')
  })

  it('submits the selected value through the hidden input and keeps it after a read-only autofill', async () => {
    const container = await render({
      inField: true,
      rootProps: { name: 'fruit', defaultValue: 'b', readOnly: true },
    })
    const input = container.querySelector<HTMLInputElement>('input[name="fruit"]')!
    expect(input.value).toBe('b')

    input.value = 'a'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await settle()
    expect(input.value).toBe('b')
    expect(byId('value')!.textContent).toBe('b')
  })

  it('mounts the closed items once the trigger is focused, for typeahead', async () => {
    await render({ rootProps: { defaultValue: 'a' } })
    const trigger = byId('trigger')!
    expect(document.querySelector('[role="option"]')).toBe(null)

    trigger.focus()
    await until(() => document.querySelector('[role="option"]') != null)

    expect(document.querySelector('[role="option"]')).not.toBe(null)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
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

    expect(document.querySelector('[role="listbox"]')).not.toBe(null)
    expect(byId('trigger')!.getAttribute('aria-expanded')).toBe('true')
  })

  it('dismisses when pressing outside the popup', async () => {
    await render({ rootProps: { defaultOpen: true } })
    await until(() => document.querySelector('[role="listbox"]') != null)
    expect(byId('trigger')!.getAttribute('aria-expanded')).toBe('true')

    press(document.body)
    document.body.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
    await until(() => byId('trigger')!.getAttribute('aria-expanded') === 'false')

    expect(byId('trigger')!.getAttribute('aria-expanded')).toBe('false')
  })

  it('renders the icon as a hidden triangle unless it has children', async () => {
    await render()
    expect(byId('icon')!.getAttribute('aria-hidden')).toBe('true')
    expect(byId('icon')!.textContent).toBe('▼')
  })

  it('renders the children of the icon in place of its triangle', async () => {
    await render({ iconText: '+' })
    expect(byId('icon')!.textContent).toBe('+')
  })

  it('labels a group by its group label', async () => {
    await render({ rootProps: { defaultOpen: true }, groupLabel: 'Fruits' })
    await until(() => byId('group-label') != null)

    const label = byId('group-label')!
    expect(label.id).not.toBe('')
    expect(byId('group')!.getAttribute('aria-labelledby')).toBe(label.id)
  })
})
