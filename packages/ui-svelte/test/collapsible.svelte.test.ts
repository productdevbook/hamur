import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CollapsibleFixture from './fixtures/CollapsibleFixture.svelte'

const cleanups: (() => void)[] = []
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))

/** Lets the frame-deferred transition phases run. */
async function frames() {
  for (let i = 0; i < 4; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 20))
    await tick()
  }
}

async function render(props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state({ ...props })
  const app = mount(CollapsibleFixture, { target: container, props: current })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await tick()
  const get = (id: string) => container.querySelector(`[data-testid=${id}]`) as HTMLElement | null
  return {
    root: () => get('root')!,
    trigger: () => get('trigger')!,
    panel: () => get('panel'),
    update: async (next: Record<string, unknown>) => {
      Object.assign(current, next)
      await tick()
    },
    click: async () => {
      get('trigger')!.click()
      await tick()
      await frames()
    },
  }
}

describe('Svelte Collapsible', () => {
  it('is closed by default and unmounts the closed panel', async () => {
    const view = await render()
    expect(view.panel()).toBe(null)
    expect(view.trigger().getAttribute('aria-expanded')).toBe('false')
    expect(view.trigger().hasAttribute('aria-controls')).toBe(false)
    expect(view.root().hasAttribute('data-closed')).toBe(true)
    expect(view.trigger().hasAttribute('data-panel-open')).toBe(false)
  })

  it('opens and closes with the trigger and links the panel through aria-controls', async () => {
    const onOpenChange = vi.fn()
    const view = await render({ onOpenChange })
    await view.click()
    const panel = view.panel()!
    expect(panel.hasAttribute('data-open')).toBe(true)
    expect(panel.hidden).toBe(false)
    expect(view.trigger().getAttribute('aria-expanded')).toBe('true')
    expect(view.trigger().getAttribute('aria-controls')).toBe(panel.id)
    expect(view.trigger().hasAttribute('data-panel-open')).toBe(true)
    expect(onOpenChange).toHaveBeenLastCalledWith(
      true,
      expect.objectContaining({ reason: 'trigger-press' }),
    )

    await view.click()
    expect(onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'trigger-press' }),
    )
    expect(view.panel()).toBe(null)
    expect(view.trigger().getAttribute('aria-expanded')).toBe('false')
  })

  it('renders an initially open panel in the idle state', async () => {
    const view = await render({ defaultOpen: true })
    const panel = view.panel()!
    expect(panel.hasAttribute('data-open')).toBe(true)
    expect(panel.hasAttribute('data-starting-style')).toBe(false)
    expect(panel.style.getPropertyValue('--collapsible-panel-height')).toBe('auto')
  })

  it('stays controlled: onOpenChange fires but the panel waits for the prop', async () => {
    const onOpenChange = vi.fn()
    const view = await render({ open: false, onOpenChange })
    await view.click()
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(view.panel()).toBe(null)
    await view.update({ open: true })
    await frames()
    expect(view.panel()!.hasAttribute('data-open')).toBe(true)
  })

  it('ignores presses when disabled', async () => {
    const onOpenChange = vi.fn()
    const view = await render({ disabled: true, onOpenChange })
    expect(view.trigger().hasAttribute('disabled')).toBe(true)
    expect(view.trigger().hasAttribute('data-disabled')).toBe(true)
    view.trigger().click()
    await tick()
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('keeps a closed panel in the DOM, hidden, with keepMounted', async () => {
    const view = await render({ keepMounted: true })
    const panel = view.panel()!
    expect(panel.hidden).toBe(true)
    expect(panel.hasAttribute('data-closed')).toBe(true)
    await view.click()
    expect(view.panel()).toBe(panel)
    expect(panel.hidden).toBe(false)
    await view.click()
    expect(view.panel()).toBe(panel)
    expect(panel.hidden).toBe(true)
  })

  it('hides a closed hiddenUntilFound panel with until-found and reveals it on beforematch', async () => {
    const onOpenChange = vi.fn()
    const view = await render({ hiddenUntilFound: true, onOpenChange })
    const panel = view.panel()!
    expect(panel.getAttribute('hidden')).toBe('until-found')

    panel.dispatchEvent(new Event('beforematch', { bubbles: true }))
    panel.removeAttribute('hidden')
    await tick()
    await frames()
    expect(onOpenChange).toHaveBeenCalledWith(true, expect.objectContaining({ reason: 'none' }))
    expect(panel.hasAttribute('data-open')).toBe(true)
    expect(view.trigger().getAttribute('aria-expanded')).toBe('true')
  })

  it('uses the panel id for aria-controls', async () => {
    const view = await render({ defaultOpen: true, panelId: 'my-panel' })
    expect(view.panel()!.id).toBe('my-panel')
    expect(view.trigger().getAttribute('aria-controls')).toBe('my-panel')
  })
})
