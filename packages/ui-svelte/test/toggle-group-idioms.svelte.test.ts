import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ToggleGroupAuditFixture from './fixtures/ToggleGroupAuditFixture.svelte'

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
  const current = $state<Record<string, any>>({ ref: null, ...props })
  apps.push(mount(ToggleGroupAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid=${id}]`)!
  return {
    container,
    current,
    get,
    async click(id: string) {
      get(id).click()
      await settle()
    },
    async key(id: string, key: string) {
      get(id).focus()
      get(id).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      await settle()
    },
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
  }
}

const pressed = (element: HTMLElement) => element.getAttribute('aria-pressed')

describe('ToggleGroup: value', () => {
  it('reports the next array, the none reason and the event', async () => {
    const onValueChange = vi.fn()
    const view = await render({ group: { defaultValue: ['a'], onValueChange } })
    await view.click('b')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    const [value, details] = onValueChange.mock.calls[0]
    expect(value).toEqual(['b'])
    expect(details.reason).toBe('none')
    expect(details.event).toBeInstanceOf(Event)
    expect(pressed(view.get('a'))).toBe('false')
    expect(pressed(view.get('b'))).toBe('true')
  })

  it('follows a controlled value, and keeps it when the prop does not change', async () => {
    const onValueChange = vi.fn()
    const view = await render({ group: { value: ['a'], onValueChange } })
    await view.click('b')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(pressed(view.get('a'))).toBe('true')
    expect(pressed(view.get('b'))).toBe('false')
    await view.update({ group: { value: ['c'], onValueChange } })
    expect(pressed(view.get('a'))).toBe('false')
    expect(pressed(view.get('c'))).toBe('true')
  })

  it('keeps the value, and the toggles, when the change is canceled', async () => {
    const view = await render({
      group: {
        defaultValue: ['a'],
        multiple: true,
        onValueChange: (_: unknown, details: any) => details.cancel(),
      },
    })
    await view.click('b')
    expect(pressed(view.get('a'))).toBe('true')
    expect(pressed(view.get('b'))).toBe('false')
  })

  it('presses several toggles with multiple, and one without it', async () => {
    const multiple = await render({ group: { multiple: true } })
    await multiple.click('a')
    await multiple.click('c')
    expect(pressed(multiple.get('a'))).toBe('true')
    expect(pressed(multiple.get('c'))).toBe('true')
    const single = await render({ group: {} })
    await single.click('a')
    await single.click('c')
    expect(pressed(single.get('a'))).toBe('false')
    expect(pressed(single.get('c'))).toBe('true')
  })
})

describe('ToggleGroup: states', () => {
  it('renders the role and the state attributes', async () => {
    const view = await render()
    const group = view.get('group')
    expect(group.getAttribute('role')).toBe('group')
    expect(group.getAttribute('data-orientation')).toBe('horizontal')
    expect(group.hasAttribute('data-multiple')).toBe(false)
    expect(group.hasAttribute('data-disabled')).toBe(false)
    await view.update({ group: { multiple: true, disabled: true, orientation: 'vertical' } })
    expect(group.getAttribute('data-orientation')).toBe('vertical')
    expect(group.hasAttribute('data-multiple')).toBe(true)
    expect(group.hasAttribute('data-disabled')).toBe(true)
    expect(view.get('a').hasAttribute('data-disabled')).toBe(true)
  })

  it('ignores presses while disabled', async () => {
    const onValueChange = vi.fn()
    const view = await render({ group: { disabled: true, onValueChange } })
    await view.click('a')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('passes the state to a render snippet, class and style', async () => {
    const view = await render({ variant: 'render', group: { multiple: true } })
    expect(view.get('group').tagName).toBe('SECTION')
    expect(view.get('group').getAttribute('data-seen')).toBe('true-false-horizontal')
    const styled = await render({
      group: {
        class: (state: any) => (state.multiple ? 'many' : 'one'),
        style: (state: any) => ({ opacity: state.disabled ? '0.5' : '1' }),
        multiple: true,
      },
    })
    expect(styled.get('group').className).toBe('many')
    expect(styled.get('group').style.opacity).toBe('1')
  })

  it('binds ref, and passes attributes and handlers on', async () => {
    const onkeydown = vi.fn()
    const view = await render({ group: { 'aria-label': 'Format', id: 'g', onkeydown } })
    expect(view.current.ref).toBe(view.get('group'))
    expect(view.get('group').getAttribute('aria-label')).toBe('Format')
    expect(view.get('group').id).toBe('g')
    await view.key('a', 'ArrowRight')
    expect(onkeydown).toHaveBeenCalled()
  })
})

describe('ToggleGroup: roving focus', () => {
  it('moves the tab stop with the arrows, Home and End, and loops', async () => {
    const view = await render()
    expect(view.get('a').tabIndex).toBe(0)
    expect(view.get('b').tabIndex).toBe(-1)
    await view.key('a', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('b'))
    expect(view.get('b').tabIndex).toBe(0)
    expect(view.get('a').tabIndex).toBe(-1)
    await view.key('b', 'End')
    expect(document.activeElement).toBe(view.get('c'))
    await view.key('c', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('a'))
    await view.key('c', 'Home')
    expect(document.activeElement).toBe(view.get('a'))
  })

  it('does not loop with loopFocus off and follows the orientation', async () => {
    const view = await render({ group: { loopFocus: false, orientation: 'vertical' } })
    await view.key('a', 'ArrowDown')
    expect(document.activeElement).toBe(view.get('b'))
    await view.key('c', 'ArrowDown')
    expect(document.activeElement).toBe(view.get('c'))
    await view.key('c', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('c'))
  })

  it('reverses the horizontal arrows in a right-to-left direction', async () => {
    const view = await render({ variant: 'direction' })
    await view.key('a', 'ArrowLeft')
    expect(document.activeElement).toBe(view.get('b'))
    await view.key('b', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('a'))
  })

  it('moves the tab stop to a toggle that takes focus', async () => {
    const view = await render()
    view.get('c').focus()
    await settle()
    expect(view.get('c').tabIndex).toBe(0)
    expect(view.get('a').tabIndex).toBe(-1)
  })
})

describe('ToggleGroup: in a toolbar', () => {
  it('is disabled by the toolbar and by its group', async () => {
    const view = await render({ variant: 'toolbar', toolbar: { disabled: true } })
    expect(view.get('group').hasAttribute('data-disabled')).toBe(true)
    expect(view.get('a').hasAttribute('data-disabled')).toBe(true)
    const grouped = await render({ variant: 'toolbar', toolbarGroup: { disabled: true } })
    expect(
      grouped.container.querySelector('[data-testid=group]')!.hasAttribute('data-disabled'),
    ).toBe(true)
  })

  it('leaves the roving focus to the toolbar', async () => {
    const view = await render({ variant: 'toolbar' })
    expect(view.container.querySelectorAll('[tabindex="0"]').length).toBe(1)
    await view.key('a', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('b'))
    await view.key('b', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('button'))
    expect(view.container.querySelectorAll('[tabindex="0"]').length).toBe(1)
  })

  it('presses the toggles of the group', async () => {
    const onValueChange = vi.fn()
    const view = await render({ variant: 'toolbar', group: { onValueChange } })
    await view.click('b')
    expect(onValueChange.mock.calls[0][0]).toEqual(['b'])
  })
})
