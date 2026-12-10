import { mount, tick, unmount } from 'svelte'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import PopoverHoverFixture from './fixtures/PopoverHoverFixture.svelte'
import PopoverManyFixture from './fixtures/PopoverMany.svelte'
import PopoverRefsFixture from './fixtures/PopoverRefs.svelte'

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

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

describe('Svelte Popover opened by hover, then clicked', () => {
  it('leaves the guards and owner that the click adds unmarked, after the portal node', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const app = mount(PopoverHoverFixture, { target: container })
    cleanups.push(() => {
      unmount(app)
      container.remove()
    })
    await settle()
    const user = userEvent.setup()
    const wrap = byId('wrap')!
    const trigger = byId('trigger')!

    await user.hover(trigger)
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBe(null)
    // A hover-opened popup has no focus manager yet, so no guards.
    expect(wrap.querySelectorAll('[data-base-ui-focus-guard]')).toHaveLength(0)

    await user.click(trigger)
    await until(
      () => wrap.querySelectorAll('[data-base-ui-focus-guard][data-type="outside"]').length === 2,
    )
    await settle()
    const outsideGuards = wrap.querySelectorAll('[data-base-ui-focus-guard][data-type="outside"]')
    expect(outsideGuards).toHaveLength(2)

    // Upstream marks before the guards and owner that the click adds exist.
    const owner = wrap.querySelector('[aria-owns]')
    expect(owner).not.toBe(null)
    for (const element of [...outsideGuards, owner!]) {
      expect(element.hasAttribute('data-base-ui-inert')).toBe(false)
    }
    // The sibling that was already there is marked.
    expect(byId('outside')!.hasAttribute('data-base-ui-inert')).toBe(true)

    // The trigger's guard mounted after the portal node, so it follows the node and comes before
    // the outside guards.
    const triggerGuard = wrap.querySelector('[data-base-ui-portal]')!.nextElementSibling!
    expect(triggerGuard.hasAttribute('data-base-ui-focus-guard')).toBe(true)
    expect(triggerGuard.hasAttribute('data-type')).toBe(false)
    expect(triggerGuard.nextElementSibling).toBe(outsideGuards[0])
  })

  it('removes the outside guards and owner it moved after the portal node when it unmounts open', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const app = mount(PopoverHoverFixture, { target: container })
    cleanups.push(() => {
      unmount(app)
      container.remove()
    })
    await settle()
    const user = userEvent.setup()
    const wrap = byId('wrap')!
    const outsideGuards = () =>
      wrap.querySelectorAll('[data-base-ui-focus-guard][data-type="outside"]')

    await user.click(byId('trigger')!)
    await until(() => outsideGuards().length === 2)
    // The portal node is the wrapper's last element until the guards follow it.
    expect(outsideGuards()).toHaveLength(2)
    expect(wrap.querySelector('[data-base-ui-portal]')!.nextElementSibling).toBe(outsideGuards()[0])

    // The fixture's outside button unmounts the open popover.
    byId('outside')!.click()
    await settle()
    expect(byId('trigger')).toBe(null)

    expect(wrap.querySelector('[data-base-ui-portal]')).toBe(null)
    expect(outsideGuards()).toHaveLength(0)
    expect(wrap.querySelector('[aria-owns]')).toBe(null)
  })
})

function render(component: any, props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(component, { target: container, props })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  return container
}

const press = async (element: HTMLElement) => {
  element.click()
  await settle()
}

describe('Svelte Popover id references', () => {
  it('names the popup from the trigger only while the popup is open', async () => {
    render(PopoverRefsFixture)
    await settle()
    const trigger = byId('trigger')!
    expect(trigger.hasAttribute('aria-controls')).toBe(false)
    await press(trigger)
    const popup = byId('popup')!
    expect(popup.id).not.toBe('')
    expect(trigger.getAttribute('aria-controls')).toBe(popup.id)
    await press(trigger)
    expect(trigger.hasAttribute('aria-controls')).toBe(false)
  })

  it('labels the popup by the title and describes it by the description', async () => {
    render(PopoverRefsFixture, { title: {} })
    await settle()
    await press(byId('trigger')!)
    const popup = byId('popup')!
    const title = popup.querySelector('h2')!
    expect(title.id).not.toBe('')
    expect(popup.getAttribute('aria-labelledby')).toBe(title.id)
    expect(popup.getAttribute('aria-describedby')).toBe('description')
  })

  it("names the author's id on the title", async () => {
    render(PopoverRefsFixture, { title: { id: 'author-title' } })
    await settle()
    await press(byId('trigger')!)
    expect(byId('popup')!.getAttribute('aria-labelledby')).toBe('author-title')
  })

  it('leaves aria-labelledby out without a title', async () => {
    render(PopoverRefsFixture)
    await settle()
    await press(byId('trigger')!)
    expect(byId('popup')!.hasAttribute('aria-labelledby')).toBe(false)
  })
})

describe('Svelte Popover asleep', () => {
  it('adds no document listener for 100 closed popovers, and the first press opens one', async () => {
    // Svelte registers its delegated listeners on the document with the first mount of a page.
    render(PopoverManyFixture, { count: 1 })
    const added = vi.spyOn(document, 'addEventListener')
    cleanups.push(() => added.mockRestore())
    render(PopoverManyFixture, { count: 100 })
    await settle()
    expect(added).toHaveBeenCalledTimes(0)
    expect(document.querySelector('[role="dialog"]')).toBe(null)

    await press(byId('trigger-7')!)
    expect(byId('trigger-7')!.getAttribute('aria-expanded')).toBe('true')
    expect(byId('popup-7')).not.toBe(null)
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1)
  })
})
