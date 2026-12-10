import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ToolbarAuditFixture from './fixtures/ToolbarAuditFixture.svelte'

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

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const refs = Object.fromEntries(
    ['root', 'a', 'b', 'separator', 'group', 'input', 'link'].map((name) => [name, null]),
  )
  const current = $state<Record<string, any>>({ refs, ...props })
  apps.push(mount(ToolbarAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid=${id}]`)!
  return {
    container,
    current,
    get,
    async key(id: string, key: string) {
      get(id).focus()
      get(id).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      await settle()
    },
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
  }
}

describe('Toolbar: root and group', () => {
  it('renders the role, the orientation and the disabled state', async () => {
    const view = await render({ root: { orientation: 'vertical', disabled: true } })
    const root = view.get('root')
    expect(root.getAttribute('role')).toBe('toolbar')
    expect(root.getAttribute('aria-orientation')).toBe('vertical')
    expect(root.getAttribute('data-orientation')).toBe('vertical')
    expect(root.hasAttribute('data-disabled')).toBe(true)
    expect(view.get('group').hasAttribute('data-disabled')).toBe(true)
    expect(view.get('group').getAttribute('data-orientation')).toBe('vertical')
    const plain = await render()
    expect(plain.get('root').getAttribute('aria-orientation')).toBe('horizontal')
    expect(plain.get('root').hasAttribute('data-disabled')).toBe(false)
  })

  it('follows a changing disabled and orientation', async () => {
    const view = await render()
    await view.update({ root: { disabled: true, orientation: 'vertical' } })
    expect(view.get('a').hasAttribute('data-disabled')).toBe(true)
    expect(view.get('a').getAttribute('data-orientation')).toBe('vertical')
    expect(view.get('separator').getAttribute('aria-orientation')).toBe('horizontal')
  })

  it('disables the items of a group, and passes state to render, class and style', async () => {
    const view = await render({ group: { disabled: true } })
    expect(view.get('input').hasAttribute('data-disabled')).toBe(true)
    expect(view.get('link').hasAttribute('data-disabled')).toBe(false)
    expect(view.get('a').hasAttribute('data-disabled')).toBe(false)
    const rendered = await render({ variant: 'render', root: { disabled: true } })
    expect(rendered.get('root').tagName).toBe('SECTION')
    expect(rendered.get('root').getAttribute('data-seen')).toBe('true-horizontal')
    expect(rendered.get('a').tagName).toBe('SPAN')
    expect(rendered.get('a').getAttribute('data-seen')).toBe('true-true')
    const styled = await render({
      root: {
        class: (state: any) => (state.disabled ? 'off' : 'on'),
        style: (state: any) => ({ opacity: state.disabled ? '0.5' : '1' }),
      },
    })
    expect(styled.get('root').className).toBe('on')
    expect(styled.get('root').style.opacity).toBe('1')
  })

  it('binds ref on every part, and passes attributes and handlers on', async () => {
    const onkeydown = vi.fn()
    const view = await render({
      root: { 'aria-label': 'Format', onkeydown },
      a: { 'aria-label': 'Bold' },
    })
    for (const part of ['root', 'a', 'b', 'separator', 'group', 'input', 'link']) {
      expect(view.current.refs[part]).toBe(view.get(part))
    }
    expect(view.get('root').getAttribute('aria-label')).toBe('Format')
    expect(view.get('a').getAttribute('aria-label')).toBe('Bold')
    await view.key('a', 'ArrowRight')
    expect(onkeydown).toHaveBeenCalled()
  })

  it('throws outside a Toolbar.Root', () => {
    const container = document.createElement('div')
    expect(() =>
      mount(ToolbarAuditFixture, { target: container, props: { variant: 'outside' } }),
    ).toThrow(
      'Base UI: ToolbarRootContext is missing. Toolbar parts must be placed within <Toolbar.Root>.',
    )
    errors.splice(0)
  })
})

describe('Toolbar: roving focus', () => {
  it('has one tab stop that follows the arrows and loops, with no Home and End', async () => {
    const view = await render()
    expect(view.container.querySelectorAll('[tabindex="0"]').length).toBe(1)
    expect(view.get('a').tabIndex).toBe(0)
    await view.key('a', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('b'))
    expect(view.get('b').tabIndex).toBe(0)
    expect(view.get('a').tabIndex).toBe(-1)
    await view.key('b', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('input'))
    await view.key('input', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('link'))
    await view.key('link', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('a'))
    await view.key('a', 'ArrowLeft')
    expect(document.activeElement).toBe(view.get('link'))
    await view.key('link', 'End')
    expect(document.activeElement).toBe(view.get('link'))
  })

  it('does not loop without loopFocus and follows a vertical orientation', async () => {
    const view = await render({ root: { loopFocus: false, orientation: 'vertical' } })
    await view.key('a', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('a'))
    await view.key('a', 'ArrowDown')
    expect(document.activeElement).toBe(view.get('b'))
    await view.key('a', 'ArrowUp')
    expect(document.activeElement).toBe(view.get('a'))
  })

  it('reverses the arrows in a right-to-left direction', async () => {
    const view = await render({ variant: 'direction' })
    await view.key('a', 'ArrowLeft')
    expect(document.activeElement).toBe(view.get('b'))
    await view.key('b', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('a'))
  })

  it('moves the tab stop to an item that takes focus', async () => {
    const view = await render()
    view.get('link').focus()
    await settle()
    expect(view.get('link').tabIndex).toBe(0)
    expect(view.get('a').tabIndex).toBe(-1)
  })

  it('skips an item that is disabled and not focusable, and keeps a focusable one', async () => {
    const skipped = await render({ b: { disabled: true, focusableWhenDisabled: false } })
    expect(skipped.get('b').hasAttribute('disabled')).toBe(true)
    expect(skipped.get('b').hasAttribute('aria-disabled')).toBe(false)
    await skipped.key('a', 'ArrowRight')
    expect(document.activeElement).toBe(skipped.get('input'))
    const kept = await render({ b: { disabled: true } })
    expect(kept.get('b').hasAttribute('disabled')).toBe(false)
    expect(kept.get('b').getAttribute('aria-disabled')).toBe('true')
    expect(kept.get('b').hasAttribute('data-focusable')).toBe(true)
    await kept.key('a', 'ArrowRight')
    expect(document.activeElement).toBe(kept.get('b'))
  })

  it('moves the tab stop off an item that becomes disabled', async () => {
    const view = await render({ a: { focusableWhenDisabled: false } })
    await view.update({ a: { focusableWhenDisabled: false, disabled: true } })
    expect(view.container.querySelectorAll('[tabindex="0"]').length).toBe(1)
    expect(view.get('a').tabIndex).toBe(-1)
    expect(view.get('b').tabIndex).toBe(0)
  })
})

describe('Toolbar: items', () => {
  it('shows a disabled button as aria-disabled and data-disabled', async () => {
    const view = await render({ a: { disabled: true } })
    expect(view.get('a').getAttribute('aria-disabled')).toBe('true')
    expect(view.get('a').getAttribute('data-disabled')).toBe('')
  })

  it('ignores a press, and every key but Tab, on a disabled input', async () => {
    const view = await render({ input: { disabled: true } })
    const input = view.get('input')
    expect(input.getAttribute('aria-disabled')).toBe('true')
    const down = new KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true })
    input.dispatchEvent(down)
    expect(down.defaultPrevented).toBe(true)
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    input.dispatchEvent(tab)
    expect(tab.defaultPrevented).toBe(false)
    const click = new MouseEvent('click', { bubbles: true, cancelable: true })
    input.dispatchEvent(click)
    expect(click.defaultPrevented).toBe(true)
  })

  it('renders a separator across the toolbar, or with its own orientation', async () => {
    const view = await render({ separator: { orientation: 'horizontal' } })
    expect(view.get('separator').getAttribute('role')).toBe('separator')
    expect(view.get('separator').getAttribute('aria-orientation')).toBe('horizontal')
    const crossing = await render()
    expect(crossing.get('separator').getAttribute('aria-orientation')).toBe('vertical')
  })

  it('presses a toggle and a switch a Toolbar.Button renders, once per Space', async () => {
    const view = await render({ variant: 'wrapped' })
    expect(view.container.querySelectorAll('[tabindex="0"]').length).toBe(1)
    await view.key('toggle', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('switch'))
    view.get('toggle').focus()
    view.get('toggle').dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
    view.get('toggle').dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true }))
    await settle()
    expect(view.get('toggle').getAttribute('aria-pressed')).toBe('true')
    view.get('switch').click()
    await settle()
    expect(view.get('switch').getAttribute('aria-checked')).toBe('true')
  })

  it('passes disabled to the component a disabled Toolbar.Button renders', async () => {
    const view = await render({ variant: 'wrapped', a: { disabled: true } })
    expect(view.get('toggle').hasAttribute('data-disabled')).toBe(true)
  })
})
