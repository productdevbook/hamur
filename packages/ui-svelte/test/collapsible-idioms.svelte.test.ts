import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CollapsibleAuditFixture from './fixtures/CollapsibleAuditFixture.svelte'
import CollapsibleBindFixture from './fixtures/CollapsibleBindFixture.svelte'

const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
})

async function frames() {
  for (let i = 0; i < 4; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 20))
    await tick()
  }
}

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state({ ...props })
  apps.push(mount(CollapsibleAuditFixture, { target: container, props: current }))
  flushSync()
  await tick()
  const get = (id: string) => container.querySelector(`[data-testid=${id}]`) as HTMLElement | null
  return {
    root: () => get('root')!,
    trigger: () => get('trigger')!,
    panel: () => get('panel'),
    async click() {
      get('trigger')!.click()
      await tick()
      await frames()
    },
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await tick()
      await frames()
    },
  }
}

describe('Collapsible: open state', () => {
  it('reports the press and its event, and keeps the state when canceled', async () => {
    const onOpenChange = vi.fn((_: boolean, details: any) => details.cancel())
    const view = await render({ root: { onOpenChange } })
    await view.click()
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    const details = onOpenChange.mock.calls[0][1]
    expect(details.reason).toBe('trigger-press')
    expect(details.event).toBeInstanceOf(Event)
    expect(view.panel()).toBe(null)
    expect(view.trigger().getAttribute('aria-expanded')).toBe('false')
  })

  it('toggles an uncontrolled defaultOpen collapsible', async () => {
    const view = await render({ root: { defaultOpen: true } })
    expect(view.panel()!.hasAttribute('data-open')).toBe(true)
    await view.click()
    expect(view.panel()).toBe(null)
    expect(view.root().hasAttribute('data-closed')).toBe(true)
    await view.click()
    expect(view.panel()!.hasAttribute('data-open')).toBe(true)
  })

  it('follows a controlled open and ignores a press', async () => {
    const view = await render({ root: { open: true } })
    await view.click()
    expect(view.panel()!.hasAttribute('data-open')).toBe(true)
    await view.update({ root: { open: false } })
    expect(view.panel()).toBe(null)
  })

  it('binds open in both directions', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const props = $state({ open: false })
    apps.push(mount(CollapsibleBindFixture, { target: container, props }))
    await tick()
    const out = () => container.querySelector('[data-testid=out]')!.textContent
    const trigger = container.querySelector('[data-testid=trigger]') as HTMLElement
    trigger.click()
    await tick()
    await frames()
    expect(props.open).toBe(true)
    expect(out()).toBe('true')
    props.open = false
    await tick()
    await frames()
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })
})

describe('Collapsible: enter and exit', () => {
  it('marks the enter with data-starting-style and unmounts after the exit', async () => {
    const view = await render()
    view.trigger().click()
    await tick()
    expect(view.root().hasAttribute('data-starting-style')).toBe(true)
    await frames()
    expect(view.panel()!.hasAttribute('data-starting-style')).toBe(false)
    await view.click()
    expect(view.panel()).toBe(null)
  })

  it('writes the size variables on an open panel', async () => {
    const view = await render({ root: { defaultOpen: true } })
    expect(view.panel()!.style.getPropertyValue('--collapsible-panel-height')).toBe('auto')
    expect(view.panel()!.style.getPropertyValue('--collapsible-panel-width')).toBe('auto')
  })

  it('stops the keyframes of an initially open panel over the author style', async () => {
    const view = await render({
      root: { defaultOpen: true },
      panel: { style: 'animation-name: spin; color: red' },
    })
    expect(view.panel()!.style.animationName).toBe('none')
    expect(view.panel()!.style.color).toBe('red')
  })

  it.each([
    { name: 'an object', style: { color: 'red' } },
    { name: 'a function', style: () => ({ color: 'red' }) },
  ])('accepts $name as the panel style', async ({ style }) => {
    const view = await render({ panel: { style }, root: { defaultOpen: true } })
    expect(view.panel()!.style.color).toBe('red')
    expect(view.panel()!.style.animationName).toBe('none')
  })
})

describe('Collapsible: panel visibility', () => {
  it('keeps a closed panel hidden with keepMounted and drops aria-controls', async () => {
    const view = await render({ panel: { keepMounted: true } })
    expect(view.panel()!.hidden).toBe(true)
    expect(view.trigger().hasAttribute('aria-controls')).toBe(false)
    await view.click()
    expect(view.panel()!.hidden).toBe(false)
    expect(view.trigger().getAttribute('aria-controls')).toBe(view.panel()!.id)
  })

  it('opens a hiddenUntilFound panel on beforematch with the none reason', async () => {
    const onOpenChange = vi.fn()
    const view = await render({ root: { onOpenChange }, panel: { hiddenUntilFound: true } })
    expect(view.panel()!.getAttribute('hidden')).toBe('until-found')
    view.panel()!.dispatchEvent(new Event('beforematch', { bubbles: true }))
    await frames()
    expect(onOpenChange).toHaveBeenCalledWith(true, expect.objectContaining({ reason: 'none' }))
    expect(view.root().hasAttribute('data-open')).toBe(true)
  })

  it('uses the author panel id and a generated one for an empty id', async () => {
    const view = await render({ root: { defaultOpen: true }, panel: { id: 'mine' } })
    expect(view.panel()!.id).toBe('mine')
    expect(view.trigger().getAttribute('aria-controls')).toBe('mine')
    const other = await render({ root: { defaultOpen: true }, panel: { id: '' } })
    expect(other.panel()!.id).not.toBe('')
    expect(other.trigger().getAttribute('aria-controls')).toBe(other.panel()!.id)
  })
})

describe('Collapsible: trigger', () => {
  it('disables from the root or the trigger', async () => {
    for (const props of [{ root: { disabled: true } }, { trigger: { disabled: true } }]) {
      const onOpenChange = vi.fn()
      const view = await render({ ...props, root: { ...props.root, onOpenChange } })
      expect(view.trigger().hasAttribute('data-disabled')).toBe(true)
      view.trigger().click()
      await tick()
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(view.panel()).toBe(null)
    }
  })

  it('works as a non-native button with Enter', async () => {
    const view = await render({ renderPart: 'span', trigger: { nativeButton: false } })
    expect(view.trigger().tagName).toBe('SPAN')
    expect(view.trigger().getAttribute('role')).toBe('button')
    expect(view.trigger().getAttribute('tabindex')).toBe('0')
    view.trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await tick()
    await frames()
    expect(view.panel()!.hasAttribute('data-open')).toBe(true)
  })
})

describe('Collapsible: render, class, style and refs', () => {
  it.each(['root', 'trigger', 'panel'])('renders the %s with a render snippet', async (part) => {
    const view = await render({ renderPart: part, root: { defaultOpen: true } })
    const element =
      part === 'root' ? view.root() : part === 'trigger' ? view.trigger() : view.panel()!
    expect(element.tagName).toBe('I')
    expect(element.getAttribute('data-rendered')).toBe('true')
  })

  it('resolves class and style functions with the state', async () => {
    const view = await render({
      root: {
        defaultOpen: true,
        class: (state: any) => (state.open ? 'on' : 'off'),
        style: (state: any) => ({ '--s': String(state.open) }),
      },
    })
    expect(view.root().classList.contains('on')).toBe(true)
    expect(view.root().style.getPropertyValue('--s')).toBe('true')
    await view.click()
    expect(view.root().classList.contains('off')).toBe(true)
  })

  it('binds a ref to each part', async () => {
    const record = vi.fn()
    const view = await render({ record, root: { defaultOpen: true } })
    const refs = record.mock.calls.at(-1)![1]
    expect(refs.root).toBe(view.root())
    expect(refs.trigger).toBe(view.trigger())
    expect(refs.panel).toBe(view.panel())
  })
})
