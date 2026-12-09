import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import FocusTrapAuditFixture from './fixtures/FocusTrapAuditFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => void errors.push(args))
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  expect(errors.splice(0)).toEqual([])
})

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 60))
  await tick()
}

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state<Record<string, any>>({ ...props })
  apps.push(mount(FocusTrapAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
  return {
    container,
    get,
    trap: () => get('trap'),
    guards: () => [...container.querySelectorAll<HTMLElement>('[data-base-ui-focus-guard]')],
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    async key(element: HTMLElement, key: string) {
      element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      await settle()
    },
  }
}

describe('FocusTrap: structure', () => {
  it('renders an active region with a tab stop and a guard on each side', async () => {
    const view = await render()
    const trap = view.trap()
    expect(trap.tagName).toBe('DIV')
    expect(trap.getAttribute('tabindex')).toBe('-1')
    expect(trap.hasAttribute('data-active')).toBe(true)
    const guards = view.guards()
    expect(guards).toHaveLength(2)
    expect(trap.firstElementChild).toBe(guards[0])
    expect(trap.lastElementChild).toBe(guards[1])
    expect(guards[0].getAttribute('tabindex')).toBe('0')
    expect(guards[0].tagName).toBe('SPAN')
  })

  it('renders no tab stop, state attribute or guards when inactive', async () => {
    const view = await render({ trap: { defaultActive: false } })
    expect(view.trap().hasAttribute('tabindex')).toBe(false)
    expect(view.trap().hasAttribute('data-active')).toBe(false)
    expect(view.guards()).toHaveLength(0)
    expect(view.trap().children).toHaveLength(2)
  })

  it('follows a controlled active', async () => {
    const view = await render({ trap: { active: false } })
    expect(view.guards()).toHaveLength(0)
    await view.update({ trap: { active: true } })
    expect(view.guards()).toHaveLength(2)
    expect(view.trap().hasAttribute('data-active')).toBe(true)
    await view.update({ trap: { active: false } })
    expect(view.guards()).toHaveLength(0)
  })
})

describe('FocusTrap: focus', () => {
  it('focuses the first tabbable element on activation', async () => {
    const view = await render()
    expect(document.activeElement).toBe(view.get('name'))
  })

  it('moves no focus with initialFocus false', async () => {
    const view = await render({ trap: { initialFocus: false } })
    expect(document.activeElement).toBe(document.body)
    expect(view.guards()).toHaveLength(2)
  })

  it('focuses the element an initialFocus function returns', async () => {
    const view = await render({
      trap: { initialFocus: () => document.querySelector('[data-testid="save"]') },
    })
    expect(document.activeElement).toBe(view.get('save'))
  })

  it('focuses the element of an initialFocus ref', async () => {
    const ref = {
      get current() {
        return document.querySelector<HTMLElement>('[data-testid="save"]')
      },
    }
    const view = await render({ trap: { initialFocus: ref } })
    expect(document.activeElement).toBe(view.get('save'))
  })

  it('wraps from the last guard to the first tabbable element and back', async () => {
    const view = await render()
    const [first, last] = view.guards()
    view.get('save').focus()
    last.focus()
    await settle()
    expect(document.activeElement).toBe(view.get('name'))
    first.focus()
    await settle()
    expect(document.activeElement).toBe(view.get('save'))
  })

  it('returns focus to where it was when it deactivates', async () => {
    const view = await render({ trap: { active: false } })
    view.get('before').focus()
    expect(document.activeElement).toBe(view.get('before'))
    await view.update({ trap: { active: true } })
    expect(document.activeElement).toBe(view.get('name'))
    await view.update({ trap: { active: false } })
    expect(document.activeElement).toBe(view.get('before'))
  })
})

describe('FocusTrap: modal', () => {
  it('makes the rest of the page inert while active and frees it after', async () => {
    const view = await render({ trap: { active: true } })
    expect(view.get('before').closest('[inert]')).not.toBeNull()
    expect(view.get('after').closest('[inert]')).not.toBeNull()
    expect(view.get('name').closest('[inert]')).toBeNull()
    await view.update({ trap: { active: false } })
    expect(view.get('before').closest('[inert]')).toBeNull()
  })

  it('leaves the page alone with modal false', async () => {
    const view = await render({ trap: { modal: false } })
    expect(view.get('before').closest('[inert]')).toBeNull()
    expect(view.get('after').closest('[inert]')).toBeNull()
  })

  it('keeps an inside element out of inert', async () => {
    const view = await render({ outsideItem: true })
    expect(view.get('toolbar').closest('[inert]')).toBeNull()
    expect(view.get('before').closest('[inert]')).not.toBeNull()
  })

  it('frees the page when it unmounts', async () => {
    const outside = document.createElement('p')
    document.body.append(outside)
    await render()
    expect(outside.closest('[inert]')).not.toBeNull()
    unmount(apps.pop()!)
    flushSync()
    await settle()
    expect(outside.closest('[inert]')).toBeNull()
  })
})

describe('FocusTrap: Escape', () => {
  it('reports escape-key and deactivates an uncontrolled trap', async () => {
    const onActiveChange = vi.fn()
    const view = await render({ trap: { onActiveChange } })
    await view.key(view.get('name'), 'Escape')
    expect(onActiveChange).toHaveBeenCalledTimes(1)
    expect(onActiveChange.mock.calls[0][0]).toBe(false)
    expect(onActiveChange.mock.calls[0][1].reason).toBe('escape-key')
    expect(view.guards()).toHaveLength(0)
  })

  it('stays active when the change is canceled', async () => {
    const view = await render({ trap: { onActiveChange: (_: boolean, d: any) => d.cancel() } })
    await view.key(view.get('name'), 'Escape')
    expect(view.guards()).toHaveLength(2)
  })

  it('keeps a controlled trap active until the parent changes it', async () => {
    const onActiveChange = vi.fn()
    const view = await render({ trap: { active: true, onActiveChange } })
    await view.key(view.get('name'), 'Escape')
    expect(onActiveChange).toHaveBeenCalledTimes(1)
    expect(view.guards()).toHaveLength(2)
  })
})

describe('FocusTrap: Svelte idioms', () => {
  it('binds ref to the region', async () => {
    const records: Record<string, any> = {}
    const view = await render({ record: (name: string, value: unknown) => (records[name] = value) })
    expect(records.region).toBe(view.trap())
  })

  it('passes class and style as values and as functions of the state', async () => {
    const view = await render({
      trap: {
        active: true,
        class: (state: { active: boolean; modal: boolean }) =>
          `${state.active ? 'on' : 'off'}-${state.modal ? 'modal' : 'free'}`,
        style: (state: { active: boolean }) => `--active: ${state.active}`,
      },
    })
    expect(view.trap().className).toBe('on-modal')
    expect(view.trap().style.getPropertyValue('--active')).toBe('true')
    await view.update({
      trap: { active: false, modal: false, class: (s: any) => `a${s.active}`, style: 'color: red' },
    })
    expect(view.trap().className).toBe('afalse')
    expect(view.trap().style.color).toBe('red')
  })

  it('renders through a render snippet with props and state', async () => {
    const view = await render({ renderTrap: true })
    const trap = view.trap()
    expect(trap.tagName).toBe('SECTION')
    expect(trap.getAttribute('data-rendered-active')).toBe('true')
    expect(trap.getAttribute('data-rendered-modal')).toBe('true')
    expect(trap.getAttribute('tabindex')).toBe('-1')
    expect(view.guards()).toHaveLength(2)
  })

  it('passes attributes and handlers through to the region', async () => {
    const onclick = vi.fn()
    const onkeydown = vi.fn()
    const view = await render({
      trap: {
        id: 'region',
        'aria-label': 'Edit name',
        title: 'edit',
        onclick,
        onkeydown,
        modal: false,
      },
    })
    expect(view.trap().id).toBe('region')
    expect(view.trap().getAttribute('aria-label')).toBe('Edit name')
    expect(view.trap().title).toBe('edit')
    view.get('save').click()
    expect(onclick).toHaveBeenCalledTimes(1)
    await view.key(view.get('name'), 'a')
    expect(onkeydown).toHaveBeenCalledTimes(1)
  })

  it('runs an attachment on the region', async () => {
    const attached: HTMLElement[] = []
    const view = await render({ attach: (node: HTMLElement) => void attached.push(node) })
    expect(attached).toEqual([view.trap()])
  })
})
