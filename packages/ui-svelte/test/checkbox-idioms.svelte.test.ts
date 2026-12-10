import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CheckboxAuditFixture from './fixtures/CheckboxAuditFixture.svelte'

const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
})

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state({ ...props })
  apps.push(mount(CheckboxAuditFixture, { target: container, props: current }))
  flushSync()
  await tick()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid=${id}]`)
  return {
    container,
    current,
    get,
    root: () => get('root')!,
    input: () => container.querySelector<HTMLInputElement>('input[type="checkbox"]')!,
    async click(id = 'root') {
      get(id)!.click()
      await tick()
      await tick()
    },
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await tick()
      await tick()
    },
    formData: () => new FormData(get('form') as HTMLFormElement),
  }
}

describe('Checkbox: checked state', () => {
  it('reports the new state with the none reason and the event, and keeps the state when canceled', async () => {
    const onCheckedChange = vi.fn((_: boolean, details: any) => details.cancel())
    const view = await render({ root: { onCheckedChange } })
    await view.click()
    expect(onCheckedChange).toHaveBeenCalledTimes(1)
    const details = onCheckedChange.mock.calls[0][1]
    expect(onCheckedChange.mock.calls[0][0]).toBe(true)
    expect(details.reason).toBe('none')
    expect(details.event).toBeInstanceOf(Event)
    expect(view.root().getAttribute('aria-checked')).toBe('false')
    expect(view.input().checked).toBe(false)
  })

  it('toggles an uncontrolled defaultChecked checkbox, with the indicator while ticked', async () => {
    const view = await render({ root: { defaultChecked: true } })
    expect(view.root().hasAttribute('data-checked')).toBe(true)
    expect(view.get('indicator')!.hasAttribute('data-checked')).toBe(true)
    await view.click()
    expect(view.root().hasAttribute('data-unchecked')).toBe(true)
    expect(view.input().checked).toBe(false)
  })

  it('follows a controlled checked prop only', async () => {
    const onCheckedChange = vi.fn()
    const view = await render({ root: { checked: false, onCheckedChange } })
    await view.click()
    expect(onCheckedChange).toHaveBeenCalledTimes(1)
    expect(view.root().getAttribute('aria-checked')).toBe('false')
    expect(view.input().checked).toBe(false)
    await view.update({ root: { checked: true, onCheckedChange } })
    expect(view.root().getAttribute('aria-checked')).toBe('true')
    expect(view.input().checked).toBe(true)
  })

  it('binds checked both ways', async () => {
    const view = await render({ variant: 'bound', checked: false })
    await view.click()
    expect(view.current.checked).toBe(true)
    await view.update({ checked: false })
    expect(view.root().getAttribute('aria-checked')).toBe('false')
  })

  it('shows the mixed state on the root and the input', async () => {
    const view = await render({ root: { indeterminate: true } })
    expect(view.root().getAttribute('aria-checked')).toBe('mixed')
    expect(view.root().hasAttribute('data-indeterminate')).toBe(true)
    expect(view.input().indeterminate).toBe(true)
    expect(view.get('indicator')).not.toBe(null)
  })
})

describe('Checkbox: flags', () => {
  it('ignores a press when disabled or read-only and marks them', async () => {
    const onCheckedChange = vi.fn()
    const disabled = await render({ root: { disabled: true, onCheckedChange } })
    await disabled.click()
    expect(disabled.root().hasAttribute('data-disabled')).toBe(true)
    expect(disabled.input().disabled).toBe(true)
    const readOnly = await render({ root: { readOnly: true, onCheckedChange } })
    await readOnly.click()
    expect(readOnly.root().getAttribute('aria-readonly')).toBe('true')
    expect(readOnly.root().hasAttribute('data-readonly')).toBe(true)
    expect(onCheckedChange).not.toHaveBeenCalled()
  })

  it('marks required on the root and the input', async () => {
    const view = await render({ root: { required: true } })
    expect(view.root().getAttribute('aria-required')).toBe('true')
    expect(view.root().hasAttribute('data-required')).toBe(true)
    expect(view.input().required).toBe(true)
  })

  it('renders a native button through render', async () => {
    const view = await render({ variant: 'render' })
    const button = view.root()
    expect(button.tagName).toBe('BUTTON')
    expect(button.getAttribute('type')).toBe('button')
    expect(button.getAttribute('data-seen')).toBe('false')
    await view.click()
    expect(button.getAttribute('data-seen')).toBe('true')
    expect(button.getAttribute('aria-checked')).toBe('true')
  })
})

describe('Checkbox: forms', () => {
  it('submits the value of a ticked checkbox, "on" without one, and nothing unticked', async () => {
    const view = await render({ variant: 'form', root: { name: 'terms', value: 'yes' } })
    expect(view.formData().has('terms')).toBe(false)
    await view.click()
    expect(view.formData().get('terms')).toBe('yes')
    const bare = await render({ variant: 'form', root: { name: 'terms', defaultChecked: true } })
    expect(bare.formData().get('terms')).toBe('on')
  })

  it('submits uncheckedValue only while unticked', async () => {
    const view = await render({ variant: 'form', root: { name: 'terms', uncheckedValue: 'no' } })
    expect(view.formData().get('terms')).toBe('no')
    await view.click()
    expect(view.formData().get('terms')).toBe('on')
  })

  it('hands the hidden input to inputRef', async () => {
    const view = await render({ root: { inputRef: { current: null } } })
    expect(view.current.root.inputRef.current).toBe(view.input())
  })
})

describe('Checkbox: Field', () => {
  it('names the root with the Field label', async () => {
    const view = await render({ variant: 'field' })
    const label = view.get('label')!
    expect(view.input().id).toBeTruthy()
    expect(view.root().getAttribute('aria-labelledby')).toBe(label.id)
  })

  it('disables the checkbox with its Field', async () => {
    const view = await render({ variant: 'field', field: { disabled: true } })
    expect(view.root().hasAttribute('data-disabled')).toBe(true)
    expect(view.input().disabled).toBe(true)
  })

  it('marks dirty and filled once ticked', async () => {
    const view = await render({ variant: 'field' })
    expect(view.root().hasAttribute('data-filled')).toBe(false)
    await view.click()
    expect(view.root().hasAttribute('data-filled')).toBe(true)
    expect(view.root().hasAttribute('data-dirty')).toBe(true)
  })
})

describe('Checkbox: parts', () => {
  it('forwards refs and applies class and style functions of the state', async () => {
    const view = await render({
      ref: null,
      indicatorRef: null,
      root: {
        class: (state: any) => (state.checked ? 'on' : 'off'),
        style: (state: any) => ({ opacity: state.checked ? '1' : '0.5' }),
      },
      indicator: { keepMounted: true },
    })
    expect(view.root().className).toBe('off')
    expect(view.root().style.opacity).toBe('0.5')
    await view.click()
    expect(view.root().className).toBe('on')
    expect(view.root().style.opacity).toBe('1')
    expect(view.current.ref).toBe(view.root())
    expect(view.current.indicatorRef).toBe(view.get('indicator'))
  })

  it('keeps the indicator mounted with keepMounted and marks it unchecked', async () => {
    const view = await render({ indicator: { keepMounted: true } })
    expect(view.get('indicator')!.hasAttribute('data-unchecked')).toBe(true)
  })
})

describe('CheckboxGroup', () => {
  it('reports the value with the none reason and the checkbox event', async () => {
    const onValueChange = vi.fn()
    const view = await render({ variant: 'group', group: { defaultValue: ['a'], onValueChange } })
    await view.click('b')
    const [value, details] = onValueChange.mock.calls[0]
    expect(value).toEqual(['a', 'b'])
    expect(details.reason).toBe('none')
    expect(details.event).toBeInstanceOf(Event)
    expect(view.get('b')!.getAttribute('aria-checked')).toBe('true')
  })

  it('treats a null defaultValue as empty and keeps a canceled value', async () => {
    const view = await render({
      variant: 'group',
      group: { defaultValue: null, onValueChange: (_: string[], details: any) => details.cancel() },
    })
    expect(view.get('a')!.getAttribute('aria-checked')).toBe('false')
    await view.click('a')
    expect(view.get('a')!.getAttribute('aria-checked')).toBe('false')
  })

  it('binds value both ways', async () => {
    const view = await render({ variant: 'group', value: ['a'] })
    expect(view.get('a')!.getAttribute('aria-checked')).toBe('true')
    await view.click('b')
    expect(view.current.value).toEqual(['a', 'b'])
    await view.update({ value: [] })
    expect(view.get('a')!.getAttribute('aria-checked')).toBe('false')
  })

  it('disables its checkboxes and carries the group role', async () => {
    const view = await render({ variant: 'group', group: { disabled: true } })
    expect(view.get('group')!.getAttribute('role')).toBe('group')
    expect(view.get('group')!.hasAttribute('data-disabled')).toBe(true)
    expect(view.get('a')!.hasAttribute('data-disabled')).toBe(true)
    expect(view.container.querySelector<HTMLInputElement>('input')!.disabled).toBe(true)
  })

  it('applies a class function of the state', async () => {
    const view = await render({
      variant: 'group',
      group: { class: (state: any) => (state.disabled ? 'off' : 'on') },
    })
    expect(view.get('group')!.className).toBe('on')
  })

  it('submits the checked values under the Field name', async () => {
    const view = await render({ variant: 'group-field', group: { defaultValue: ['a'] } })
    await view.click('b')
    expect(view.container.querySelectorAll('input[type="checkbox"]:checked').length).toBe(2)
    expect(view.get('group')!.hasAttribute('data-filled')).toBe(true)
  })
})
