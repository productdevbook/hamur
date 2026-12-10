import { createApp, createSSRApp, defineComponent, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Checkbox } from '../src/checkbox'
import { CheckboxGroup, useCheckboxGroupContext } from '../src/checkbox-group'
import { Field } from '../src/field'

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockRestore(): void }[] = []
beforeEach(() => {
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  const logged = logs.flatMap((log) => log.mock.calls)
  for (const log of logs) log.mockRestore()
  expect(logged).toEqual([])
})

function mount(render: () => VNode | VNode[]) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  cleanups.push(() => {
    app.unmount()
    container.remove()
  })
  return container
}

const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const press = async (element: Element) => {
  ;(element as HTMLElement).click()
  await nextTick()
  await nextTick()
}

describe('Checkbox: the idioms of the Checkbox before the primitive', () => {
  it('ticks on a press, reporting the value, the reason and the event, and a cancel keeps it', async () => {
    const calls: [boolean, string, Event | undefined][] = []
    const container = mount(() =>
      h(Checkbox.Root, {
        'data-testid': 'root',
        onCheckedChange: (checked: boolean, details: any) => {
          calls.push([checked, details.reason, details.event])
        },
      }),
    )
    const root = byId(container, 'root')!
    expect(root.getAttribute('aria-checked')).toBe('false')
    await press(root)
    expect(root.getAttribute('aria-checked')).toBe('true')
    expect(calls).toHaveLength(1)
    expect(calls[0][0]).toBe(true)
    expect(calls[0][1]).toBe('none')
    expect(calls[0][2]).toBeInstanceOf(Event)

    const cancel = mount(() =>
      h(Checkbox.Root, {
        'data-testid': 'cancel',
        defaultChecked: true,
        onCheckedChange: (_: boolean, details: any) => details.cancel(),
      }),
    )
    const canceled = byId(cancel, 'cancel')!
    await press(canceled)
    expect(canceled.getAttribute('aria-checked')).toBe('true')
  })

  it('follows a controlled `checked` only, and `v-model:checked` after an uncanceled change', async () => {
    const checked = ref(false)
    const model = vi.fn()
    const container = mount(() =>
      h(Checkbox.Root, {
        'data-testid': 'root',
        checked: checked.value,
        'onUpdate:checked': model,
      }),
    )
    const root = byId(container, 'root')!
    await press(root)
    expect(model).toHaveBeenCalledWith(true)
    expect(root.getAttribute('aria-checked')).toBe('false')
    checked.value = true
    await nextTick()
    expect(root.getAttribute('aria-checked')).toBe('true')

    const canceled = vi.fn()
    const other = mount(() =>
      h(Checkbox.Root, {
        'data-testid': 'cancel',
        onCheckedChange: (_: boolean, details: any) => details.cancel(),
        'onUpdate:checked': canceled,
      }),
    )
    await press(byId(other, 'cancel')!)
    expect(canceled).not.toHaveBeenCalled()
  })

  it('submits `value` when ticked and `uncheckedValue` when not, with `name` and `form`', async () => {
    const container = mount(() => [
      h('form', { id: 'outside', 'data-testid': 'form' }),
      h(Checkbox.Root, {
        'data-testid': 'a',
        name: 'a',
        value: 'yes',
        uncheckedValue: 'no',
        form: 'outside',
      }),
      h(Checkbox.Root, { 'data-testid': 'b', name: 'b', defaultChecked: true, form: 'outside' }),
    ])
    const form = byId(container, 'form') as HTMLFormElement
    expect([...new FormData(form).entries()]).toEqual([
      ['a', 'no'],
      ['b', 'on'],
    ])
    await press(byId(container, 'a')!)
    expect(new FormData(form).get('a')).toBe('yes')
  })

  it('ignores a press when disabled or read-only, and marks `required`', async () => {
    const onCheckedChange = vi.fn()
    const container = mount(() => [
      h(Checkbox.Root, { 'data-testid': 'disabled', disabled: true, onCheckedChange }),
      h(Checkbox.Root, { 'data-testid': 'readOnly', readOnly: true, onCheckedChange }),
      h(Checkbox.Root, { 'data-testid': 'required', required: true }),
    ])
    await press(byId(container, 'disabled')!)
    await press(byId(container, 'readOnly')!)
    expect(onCheckedChange).not.toHaveBeenCalled()
    expect(byId(container, 'disabled')!.getAttribute('aria-disabled')).toBe('true')
    expect(byId(container, 'disabled')!.hasAttribute('data-disabled')).toBe(true)
    expect(byId(container, 'readOnly')!.getAttribute('aria-readonly')).toBe('true')
    expect(byId(container, 'required')!.getAttribute('aria-required')).toBe('true')
    expect(container.querySelector('input[required]')).not.toBe(null)
  })

  it('renders `mixed` when indeterminate, with the indicator and the input`s property', async () => {
    const container = mount(() =>
      h(Checkbox.Root, { 'data-testid': 'root', indeterminate: true }, () =>
        h(Checkbox.Indicator, { 'data-testid': 'indicator' }),
      ),
    )
    expect(byId(container, 'root')!.getAttribute('aria-checked')).toBe('mixed')
    expect(byId(container, 'indicator')!.hasAttribute('data-indeterminate')).toBe(true)
    expect(container.querySelector<HTMLInputElement>('input')!.indeterminate).toBe(true)
  })

  it('mounts the indicator while ticked, or always with `keepMounted`', async () => {
    const container = mount(() => [
      h(Checkbox.Root, { 'data-testid': 'root' }, () =>
        h(Checkbox.Indicator, { 'data-testid': 'indicator' }),
      ),
      h(Checkbox.Root, null, () =>
        h(Checkbox.Indicator, { 'data-testid': 'kept', keepMounted: true }),
      ),
    ])
    expect(byId(container, 'indicator')).toBe(null)
    expect(byId(container, 'kept')!.hasAttribute('data-unchecked')).toBe(true)
    await press(byId(container, 'root')!)
    expect(byId(container, 'indicator')!.hasAttribute('data-checked')).toBe(true)
  })

  it('passes `inputRef` and the component ref to the elements', async () => {
    const input = { current: null as HTMLInputElement | null }
    const callback = vi.fn()
    const root = ref<any>(null)
    mount(() =>
      h(Checkbox.Root, { ref: root, inputRef: input, defaultChecked: true }, () =>
        h(Checkbox.Indicator, { ref: callback }),
      ),
    )
    await nextTick()
    expect(input.current).toBeInstanceOf(HTMLInputElement)
    expect(input.current!.type).toBe('checkbox')
    expect(root.value.rootRef.current.getAttribute('role')).toBe('checkbox')
    expect(callback).toHaveBeenCalled()
  })

  it('calls `render`, `className` and `style` with the state, for a native button', async () => {
    const states: any[] = []
    const container = mount(() =>
      h(
        Checkbox.Root,
        {
          defaultChecked: true,
          required: true,
          nativeButton: true,
          className: (state: any) => (state.checked ? 'on' : 'off'),
          style: (state: any) => ({ opacity: state.disabled ? 0.5 : 1 }),
          render: (props: any, state: any) => {
            states.push(state)
            return h('button', { ...props, 'data-testid': 'root' })
          },
        },
        () => h(Checkbox.Indicator, { render: h('em', { 'data-testid': 'indicator' }) }),
      ),
    )
    const root = byId(container, 'root')!
    expect(root.tagName).toBe('BUTTON')
    expect(root.getAttribute('type')).toBe('button')
    expect(root.classList.contains('on')).toBe(true)
    expect(root.style.opacity).toBe('1')
    expect(states.at(-1)).toMatchObject({
      checked: true,
      disabled: false,
      readOnly: false,
      required: true,
      indeterminate: false,
    })
    expect(byId(container, 'indicator')!.tagName).toBe('EM')
  })

  it('names the hidden input from a Field label, and a Field disables it', async () => {
    const container = mount(() =>
      h(Field.Root, { disabled: true }, () => [
        h(Field.Label, { 'data-testid': 'label' }, () => 'Agree'),
        h(Checkbox.Root, { 'data-testid': 'root' }),
      ]),
    )
    await nextTick()
    const input = container.querySelector('input')!
    expect(byId(container, 'label')!.getAttribute('for')).toBe(input.id)
    expect(byId(container, 'root')!.getAttribute('aria-disabled')).toBe('true')
  })

  it('marks a Field dirty and filled once ticked', async () => {
    const container = mount(() =>
      h(Field.Root, { 'data-testid': 'field' }, () => h(Checkbox.Root, { 'data-testid': 'root' })),
    )
    await press(byId(container, 'root')!)
    expect(byId(container, 'field')!.hasAttribute('data-filled')).toBe(true)
    expect(byId(container, 'field')!.hasAttribute('data-dirty')).toBe(true)
  })

  it('takes the Enter key as a submit and not as a tick', async () => {
    const container = mount(() =>
      h('form', { 'data-testid': 'form' }, [
        h(Checkbox.Root, { 'data-testid': 'root' }),
        h('button', { type: 'submit' }),
      ]),
    )
    const submit = vi.fn((event: Event) => event.preventDefault())
    byId(container, 'form')!.addEventListener('submit', submit)
    const root = byId(container, 'root')!
    root.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    )
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(root.getAttribute('aria-checked')).toBe('false')
    expect(submit).toHaveBeenCalledTimes(1)
  })

  it('renders on the server and hydrates in a Field', async () => {
    const App = defineComponent({
      render: () =>
        h(Field.Root, { name: 'terms' }, () => [
          h(Field.Label, null, () => 'Terms'),
          h(
            Checkbox.Root,
            { 'data-testid': 'root', defaultChecked: true, uncheckedValue: 'no', name: 'terms' },
            () => h(Checkbox.Indicator, { 'data-testid': 'indicator' }),
          ),
        ]),
    })
    const container = document.createElement('div')
    container.innerHTML = await renderToString(createSSRApp(App))
    document.body.append(container)
    expect(byId(container, 'root')!.getAttribute('aria-checked')).toBe('true')
    expect(byId(container, 'indicator')).not.toBe(null)
    const app = createSSRApp(App)
    app.mount(container)
    cleanups.push(() => {
      app.unmount()
      container.remove()
    })
    await nextTick()
    await press(byId(container, 'root')!)
    expect(byId(container, 'root')!.getAttribute('aria-checked')).toBe('false')
  })
})

const apples = (props: Record<string, unknown> = {}, parent = false) =>
  h(CheckboxGroup, { 'data-testid': 'group', ...props }, () => [
    parent ? h(Checkbox.Root, { 'data-testid': 'parent', parent: true }) : null,
    h(Checkbox.Root, { 'data-testid': 'fuji', value: 'fuji' }),
    h(Checkbox.Root, { 'data-testid': 'gala', value: 'gala' }),
  ])

describe('CheckboxGroup: the idioms of the CheckboxGroup before the primitive', () => {
  it('ticks its checkboxes by `defaultValue` and reports a press with `onValueChange`', async () => {
    const onValueChange = vi.fn()
    const container = mount(() => apples({ defaultValue: ['fuji'], onValueChange }))
    expect(byId(container, 'fuji')!.getAttribute('aria-checked')).toBe('true')
    await press(byId(container, 'gala')!)
    expect(onValueChange).toHaveBeenCalledWith(['fuji', 'gala'], expect.anything())
    expect(onValueChange.mock.calls[0][1].reason).toBe('none')
    expect(byId(container, 'gala')!.getAttribute('aria-checked')).toBe('true')
  })

  it('follows a controlled `value` only, with `v-model:value`', async () => {
    const value = ref<string[]>([])
    const onValueChange = vi.fn()
    const model = vi.fn()
    const container = mount(() =>
      apples({ value: value.value, onValueChange, 'onUpdate:value': model }),
    )
    await press(byId(container, 'fuji')!)
    expect(onValueChange).toHaveBeenCalledWith(['fuji'], expect.anything())
    expect(model).toHaveBeenCalledWith(['fuji'])
    expect(byId(container, 'fuji')!.getAttribute('aria-checked')).toBe('false')
    value.value = ['gala']
    await nextTick()
    expect(byId(container, 'gala')!.getAttribute('aria-checked')).toBe('true')
  })

  it('keeps the group`s value when a checkbox`s change is canceled', async () => {
    const onValueChange = vi.fn()
    const container = mount(() =>
      h(CheckboxGroup, { onValueChange }, () =>
        h(Checkbox.Root, {
          'data-testid': 'fuji',
          value: 'fuji',
          onCheckedChange: (_: boolean, details: any) => details.cancel(),
        }),
      ),
    )
    await press(byId(container, 'fuji')!)
    expect(byId(container, 'fuji')!.getAttribute('aria-checked')).toBe('false')
  })

  it('drives a parent checkbox from `allValues`, naming the children', async () => {
    const container = mount(() =>
      apples({ allValues: ['fuji', 'gala'], defaultValue: ['fuji'] }, true),
    )
    await nextTick()
    const parent = byId(container, 'parent')!
    expect(parent.getAttribute('aria-checked')).toBe('mixed')
    await vi.waitFor(() => {
      expect(parent.getAttribute('aria-controls')).toBe(
        `${byId(container, 'fuji')!.id} ${byId(container, 'gala')!.id}`,
      )
    })
    await press(parent)
    expect(byId(container, 'gala')!.getAttribute('aria-checked')).toBe('true')
    expect(parent.getAttribute('aria-checked')).toBe('true')
  })

  it('disables its checkboxes, and takes a ref and a `className` function', async () => {
    const group = ref<any>(null)
    const container = mount(() =>
      apples({
        ref: group,
        disabled: true,
        className: (state: any) => (state.disabled ? 'off' : 'on'),
      }),
    )
    await nextTick()
    expect(group.value.$el.getAttribute('role')).toBe('group')
    expect(group.value.$el.classList.contains('off')).toBe(true)
    expect(byId(container, 'fuji')!.getAttribute('aria-disabled')).toBe('true')
  })

  it('submits its value under the Field`s name', async () => {
    const container = mount(() =>
      h('form', { 'data-testid': 'form' }, [
        h(Field.Root, { name: 'apple' }, () => apples({ defaultValue: ['gala'] })),
      ]),
    )
    expect(new FormData(byId(container, 'form') as HTMLFormElement).getAll('apple')).toEqual([
      'gala',
    ])
  })

  it('hands a custom part the group`s value, `allValues` and `setValue`', async () => {
    const Custom = defineComponent({
      setup() {
        const group = useCheckboxGroupContext()!
        return () =>
          h(
            'button',
            { 'data-testid': 'custom', onClick: () => group.setValue(['gala'], {} as never) },
            `${group.value.join()}|${group.allValues?.join()}|${group.disabled}`,
          )
      },
    })
    const container = mount(() =>
      h(CheckboxGroup, { defaultValue: ['fuji'], allValues: ['fuji', 'gala'] }, () => [
        h(Custom),
        h(Checkbox.Root, { 'data-testid': 'gala', value: 'gala' }),
      ]),
    )
    expect(byId(container, 'custom')!.textContent).toBe('fuji|fuji,gala|false')
    await press(byId(container, 'custom')!)
    expect(byId(container, 'custom')!.textContent).toBe('gala|fuji,gala|false')
    expect(byId(container, 'gala')!.getAttribute('aria-checked')).toBe('true')
  })

  it('hands a custom part the parent checkbox`s registry as before', async () => {
    let seen: ReturnType<typeof useCheckboxGroupContext>
    const Custom = defineComponent({
      setup() {
        seen = useCheckboxGroupContext()
        return () => null
      },
    })
    const container = mount(() =>
      h(CheckboxGroup, { defaultValue: ['fuji'], allValues: ['fuji', 'gala'] }, () => [
        h(Custom),
        h(Checkbox.Root, { 'data-testid': 'fuji', value: 'fuji' }),
        h(Checkbox.Root, { 'data-testid': 'gala', value: 'gala' }),
      ]),
    )
    await nextTick()
    const { parent } = seen!
    expect(parent.getParentProps()).toMatchObject({ checked: false, indeterminate: true })
    await vi.waitFor(() => {
      expect(parent.getParentProps()['aria-controls']).toBe(
        `${byId(container, 'fuji')!.id} ${byId(container, 'gala')!.id}`,
      )
    })
    expect(parent.getChildProps('fuji').checked).toBe(true)
    expect(parent.getChildProps('gala').checked).toBe(false)
    parent.getChildProps('gala').onCheckedChange(true, { isCanceled: false } as never)
    await nextTick()
    expect(parent.getParentProps().checked).toBe(true)
    expect(byId(container, 'gala')!.getAttribute('aria-checked')).toBe('true')
    const release = parent.registerChildId('gala', 'extra')
    expect(parent.getParentProps()['aria-controls']).toContain('extra')
    release()
    expect(parent.getParentProps()['aria-controls']).not.toContain('extra')
    expect(parent.disabledStates).toBeInstanceOf(Map)
    parent.getParentProps().onCheckedChange(false, { isCanceled: false } as never)
    await nextTick()
    expect(byId(container, 'fuji')!.getAttribute('aria-checked')).toBe('false')
  })

  it.each([
    { name: 'with a parent', parent: true },
    { name: 'without a parent', parent: false },
  ])('renders on the server and hydrates in a Field, $name', async ({ parent }) => {
    const App = defineComponent({
      render: () =>
        h(Field.Root, { name: 'apple' }, () => [
          h(Field.Label, null, () => 'Apples'),
          apples({ allValues: ['fuji', 'gala'], value: ['fuji'] }, parent),
        ]),
    })
    const container = document.createElement('div')
    container.innerHTML = await renderToString(createSSRApp(App))
    document.body.append(container)
    expect(byId(container, 'fuji')!.getAttribute('aria-checked')).toBe('true')
    const app = createSSRApp(App)
    app.mount(container)
    cleanups.push(() => {
      app.unmount()
      container.remove()
    })
    await nextTick()
    expect(byId(container, 'fuji')!.id).not.toBe('')
  })
})
