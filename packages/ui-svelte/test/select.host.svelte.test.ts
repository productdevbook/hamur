import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import SelectHostFixture from './fixtures/SelectHostFixture.svelte'
import { isJSDOM } from './upstream/helpers'

// A Select whose popup portals into the element the Select is declared in, as the compare page
// does. Each case is a difference parity found against upstream.

const cleanups: (() => void)[] = []
afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup())
})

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

async function render(props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(SelectHostFixture, { target: container, props })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await settle()
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const host = () => byId('host')!
const portalNode = () =>
  host().querySelector(':scope > [data-base-ui-portal]') as HTMLElement | null
const hiddenInput = () => host().querySelector(':scope > input') as HTMLInputElement

/** The host's children, named. */
const order = () =>
  Array.from(host().children).map((element) => {
    if (element.hasAttribute('data-base-ui-portal')) return 'portal'
    if (element.hasAttribute('data-base-ui-focus-guard')) return 'guard'
    if (element.hasAttribute('aria-owns')) return 'owner'
    return element.tagName.toLowerCase()
  })

function keydown(element: Element, key: string) {
  element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
}

describe('Svelte Select portalled into its own parent', () => {
  it('puts the portal node after the hidden input, and the outside guards before it', async () => {
    await render({ rootProps: { defaultOpen: true } })
    await until(() => host().querySelectorAll(':scope > [data-base-ui-focus-guard]').length === 2)

    // React appends a portal node to the container's end, and inserts the guards, which it
    // renders where the Portal is declared, before the next node there: the hidden input.
    expect(order()).toEqual(['button', 'guard', 'owner', 'guard', 'input', 'portal'])
    expect(hiddenInput().nextElementSibling).toBe(portalNode())
  })

  it('leaves the guards unmarked when the popup was mounted before it opened', async () => {
    await render()
    const trigger = byId('trigger')!
    // Focus mounts the closed popup for typeahead.
    trigger.focus()
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBe(null)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')

    keydown(trigger, 'ArrowDown')
    await until(() => host().querySelectorAll(':scope > [data-base-ui-focus-guard]').length === 2)
    await settle()
    expect(trigger.getAttribute('aria-expanded')).toBe('true')

    // Upstream marks in the pass that opens the popup, before the guards and owner exist.
    expect(byId('before')!.hasAttribute('data-base-ui-inert')).toBe(true)
    expect(hiddenInput().hasAttribute('data-base-ui-inert')).toBe(true)
    const added = host().querySelectorAll(
      ':scope > [data-base-ui-focus-guard], :scope > [aria-owns]',
    )
    expect(added).toHaveLength(3)
    for (const element of added) {
      expect(element.hasAttribute('data-base-ui-inert')).toBe(false)
    }
  })

  it('marks the guards when the popup mounts as it opens', async () => {
    await render()
    const trigger = byId('trigger')!
    expect(byId('popup')).toBe(null)

    keydown(trigger, 'ArrowDown')
    await until(() => host().querySelectorAll(':scope > [data-base-ui-focus-guard]').length === 2)
    await settle()
    expect(trigger.getAttribute('aria-expanded')).toBe('true')

    const added = host().querySelectorAll(
      ':scope > [data-base-ui-focus-guard], :scope > [aria-owns]',
    )
    expect(added).toHaveLength(3)
    for (const element of added) {
      expect(element.hasAttribute('data-base-ui-inert')).toBe(true)
    }
  })

  it('does not position the positioner mounted closed', async () => {
    await render()
    byId('trigger')!.focus()
    await until(() => byId('positioner') != null)
    await settle()
    const positioner = byId('positioner')!
    expect(positioner.hidden).toBe(true)

    // Upstream clears the anchor after the positioner's ref ran, so no pass writes the origin.
    expect(positioner.style.getPropertyValue('--transform-origin')).toBe('')
    expect(positioner.style.getPropertyValue('--available-width')).toBe('100vw')
  })

  // jsdom has no layout, so the popup falls back from aligning with the trigger.
  it.skipIf(isJSDOM)('seeds the available size again once an aligned popup closes', async () => {
    await render()
    const trigger = byId('trigger')!
    // Focus keeps the popup mounted once it closes.
    trigger.focus()
    keydown(trigger, 'ArrowDown')
    await until(
      () => byId('positioner')?.style.getPropertyValue('--available-width').endsWith('px') === true,
    )
    const positioner = byId('positioner')!
    expect(positioner.getAttribute('data-side')).toBe('none')
    expect(positioner.style.getPropertyValue('--available-width')).toMatch(/px$/)

    keydown(byId('popup')!, 'Escape')
    await until(() => positioner.hasAttribute('hidden'))
    await settle()
    expect(byId('trigger')!.getAttribute('aria-expanded')).toBe('false')

    // The aligned style lacks the variables; the closed one brings back upstream's constants.
    expect(positioner.style.getPropertyValue('--available-width')).toBe('100vw')
    expect(positioner.style.getPropertyValue('--available-height')).toBe('100vh')
  })

  it('does not position again when an equal middleware is rebuilt as it closes', async () => {
    await render({ alignItemWithTrigger: false })
    const trigger = byId('trigger')!
    trigger.focus()
    keydown(trigger, 'ArrowDown')
    await until(() => byId('positioner')?.style.getPropertyValue('--transform-origin') !== '')
    await settle()
    const positioner = byId('positioner')!
    const writes: string[] = []
    const setProperty = positioner.style.setProperty.bind(positioner.style)
    positioner.style.setProperty = (name: string, value: string | null, priority?: string) => {
      writes.push(name)
      setProperty(name, value, priority)
    }

    keydown(byId('popup')!, 'Escape')
    await until(() => positioner.hasAttribute('hidden'))
    await settle()
    expect(byId('trigger')!.getAttribute('aria-expanded')).toBe('false')

    expect(writes).not.toContain('--transform-origin')
  })
})
