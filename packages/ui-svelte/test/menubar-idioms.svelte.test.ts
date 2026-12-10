import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import MenubarAuditFixture from './fixtures/MenubarAuditFixture.svelte'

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
  await new Promise((resolve) => setTimeout(resolve, 0))
  await tick()
}

async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
  await tick()
}

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const refs = Object.fromEntries(['root', 'file', 'edit', 'view'].map((name) => [name, null]))
  const current = $state<Record<string, any>>({ refs, ...props })
  apps.push(mount(MenubarAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = (id: string) =>
    (container.querySelector<HTMLElement>(`[data-testid=${id}]`) ??
      document.querySelector<HTMLElement>(`[data-testid=${id}]`))!
  return {
    container,
    current,
    get,
    async key(id: string, key: string) {
      get(id).focus()
      get(id).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      await settle()
    },
    async click(id: string) {
      get(id).dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'mouse' }),
      )
      get(id).dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
      get(id).dispatchEvent(
        new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerType: 'mouse' }),
      )
      get(id).dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }))
      get(id).click()
      await settle()
    },
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
  }
}

describe('Menubar: root', () => {
  it('renders the role, the orientation, the modal state and an id', async () => {
    const view = await render()
    const root = view.get('root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('menubar')
    expect(root.getAttribute('aria-orientation')).toBe('horizontal')
    expect(root.getAttribute('data-orientation')).toBe('horizontal')
    expect(root.hasAttribute('data-modal')).toBe(true)
    expect(root.hasAttribute('data-has-submenu-open')).toBe(false)
    expect(root.id).not.toBe('')
    const custom = await render({ root: { id: 'bar', modal: false, orientation: 'vertical' } })
    expect(document.getElementById('bar')!.getAttribute('aria-orientation')).toBe('vertical')
    expect(document.getElementById('bar')!.hasAttribute('data-modal')).toBe(false)
    expect(custom.get('root')).toBe(document.getElementById('bar'))
    expect(view.get('root')).not.toBe(custom.get('root'))
  })

  it('follows a changing orientation and modal', async () => {
    const view = await render()
    await view.update({ root: { orientation: 'vertical', modal: false } })
    expect(view.get('root').getAttribute('aria-orientation')).toBe('vertical')
    expect(view.get('root').hasAttribute('data-modal')).toBe(false)
  })

  it('passes state to render, class and style', async () => {
    const view = await render({ variant: 'render', root: { orientation: 'vertical' } })
    expect(view.get('root').tagName).toBe('SECTION')
    expect(view.get('root').getAttribute('data-seen')).toBe('vertical-true-false')
    const styled = await render({
      root: {
        class: (state: any) => (state.modal ? 'modal' : 'plain'),
        style: (state: any) => ({ opacity: state.modal ? '0.5' : '1' }),
      },
    })
    expect(styled.get('root').className).toBe('modal')
    expect(styled.get('root').style.opacity).toBe('0.5')
  })

  it('binds ref, and passes attributes and handlers on', async () => {
    const onkeydown = vi.fn()
    const view = await render({ root: { 'aria-label': 'App', onkeydown } })
    expect(view.current.refs.root).toBe(view.get('root'))
    expect(view.get('root').getAttribute('aria-label')).toBe('App')
    await view.key('file', 'ArrowRight')
    expect(onkeydown).toHaveBeenCalled()
  })
})

describe('Menubar: context', () => {
  it('gives parts inside the current values', async () => {
    const view = await render()
    expect(view.get('probe').textContent).toBe('true-false-horizontal-false-function')
    await view.update({ root: { modal: false, disabled: true, orientation: 'vertical' } })
    expect(view.get('probe').textContent).toBe('false-true-vertical-false-function')
  })

  it('follows a submenu opening', async () => {
    const view = await render()
    await view.click('file')
    await until(() => view.get('root').hasAttribute('data-has-submenu-open'))
    expect(view.get('root').hasAttribute('data-has-submenu-open')).toBe(true)
    expect(view.get('probe').textContent).toBe('true-false-horizontal-true-function')
  })

  it('throws outside a Menubar unless optional', async () => {
    const view = await render({ variant: 'outside', probe: {} }).catch((error) => error)
    expect(String(view)).toContain('Menubar')
    errors.splice(0)
  })
})

describe('Menubar: triggers', () => {
  it('gives the triggers the menuitem role and one tab stop', async () => {
    const view = await render()
    for (const id of ['file', 'edit', 'view']) {
      expect(view.get(id).getAttribute('role')).toBe('menuitem')
      expect(view.get(id).getAttribute('aria-haspopup')).toBe('menu')
    }
    expect(view.get('file').tabIndex).toBe(0)
    expect(view.get('edit').tabIndex).toBe(-1)
    expect(view.get('view').tabIndex).toBe(-1)
  })

  it('moves along the menubar with the arrows, Home and End, and loops', async () => {
    const view = await render()
    await view.key('file', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('edit'))
    expect(view.get('edit').tabIndex).toBe(0)
    expect(view.get('file').tabIndex).toBe(-1)
    await view.key('edit', 'End')
    expect(document.activeElement).toBe(view.get('view'))
    await view.key('view', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('file'))
    await view.key('file', 'ArrowLeft')
    expect(document.activeElement).toBe(view.get('view'))
    await view.key('view', 'Home')
    expect(document.activeElement).toBe(view.get('file'))
  })

  it('does not loop without loopFocus and follows a vertical orientation', async () => {
    const view = await render({ root: { loopFocus: false, orientation: 'vertical' } })
    await view.key('file', 'ArrowDown')
    expect(document.activeElement).toBe(view.get('edit'))
    await view.key('edit', 'ArrowUp')
    expect(document.activeElement).toBe(view.get('file'))
    await view.key('file', 'ArrowUp')
    expect(document.activeElement).toBe(view.get('file'))
  })

  it('reverses the arrows in a right-to-left direction', async () => {
    const view = await render({ variant: 'direction' })
    await view.key('file', 'ArrowLeft')
    expect(document.activeElement).toBe(view.get('edit'))
    await view.key('edit', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('file'))
  })

  it('moves the tab stop to a trigger that takes focus', async () => {
    const view = await render()
    view.get('view').focus()
    await settle()
    expect(view.get('view').tabIndex).toBe(0)
    expect(view.get('file').tabIndex).toBe(-1)
  })

  it('disables every trigger with the menubar', async () => {
    const view = await render({ root: { disabled: true } })
    for (const id of ['file', 'edit', 'view']) {
      expect(view.get(id).hasAttribute('data-disabled')).toBe(true)
    }
    await view.update({ root: { disabled: false } })
    expect(view.get('file').hasAttribute('data-disabled')).toBe(false)
  })
})

describe('Menubar: menus', () => {
  it('opens a menu on click and moves to the next with the arrow', async () => {
    const view = await render()
    await view.click('file')
    await until(() => view.get('file-popup') != null)
    expect(view.get('file').getAttribute('aria-expanded')).toBe('true')
    expect(view.get('root').hasAttribute('data-has-submenu-open')).toBe(true)
    await view.key('file', 'ArrowRight')
    await until(() => view.get('edit-popup') != null)
    expect(view.get('edit').getAttribute('aria-expanded')).toBe('true')
  })

  it('opens the hovered menu while another is open', async () => {
    const view = await render()
    await view.click('file')
    await until(() => view.get('file-popup') != null)
    view.get('edit').dispatchEvent(new MouseEvent('mousemove', { bubbles: true }))
    view.get('edit').dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
    await until(() => document.activeElement === view.get('edit'))
    expect(document.activeElement).toBe(view.get('edit'))
  })

  it('closes with Escape and leaves no submenu open', async () => {
    const view = await render()
    await view.click('file')
    await until(() => view.get('file-popup') != null)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await until(() => !view.get('root').hasAttribute('data-has-submenu-open'))
    expect(view.get('root').hasAttribute('data-has-submenu-open')).toBe(false)
  })
})
