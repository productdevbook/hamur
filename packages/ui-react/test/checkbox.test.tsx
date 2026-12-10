import * as React from 'react'
import { act } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Checkbox } from '../src/checkbox'
import { CheckboxGroup } from '../src/checkbox-group'
import { Field } from '../src/field'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

const cleanups: (() => void)[] = []
// Every test also asserts that React logged nothing: a hydration mismatch, a render-phase update.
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

async function render(element: React.ReactElement) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => root.render(element))
  cleanups.push(() => {
    act(() => root.unmount())
    container.remove()
  })
  return {
    container,
    rerender: (next: React.ReactElement) => act(async () => root.render(next)),
  }
}

const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const press = (element: Element) => act(async () => (element as HTMLElement).click())

describe('Checkbox: the idioms of the Checkbox before the primitive', () => {
  it('ticks on a press, reporting the value, the reason and the event, and a cancel keeps it', async () => {
    const calls: [boolean, string, Event | undefined][] = []
    const onCheckedChange = vi.fn((checked: boolean, details: Checkbox.Root.ChangeEventDetails) => {
      calls.push([checked, details.reason, details.event])
    })
    const { container } = await render(
      <Checkbox.Root data-testid="root" onCheckedChange={onCheckedChange} />,
    )
    const root = byId(container, 'root')!
    expect(root!.getAttribute('aria-checked')).toBe('false')
    await press(root)
    expect(root!.getAttribute('aria-checked')).toBe('true')
    expect(calls).toHaveLength(1)
    expect(calls[0][0]).toBe(true)
    expect(calls[0][1]).toBe('none')
    expect(calls[0][2]).toBeInstanceOf(Event)

    const cancel = await render(
      <Checkbox.Root
        data-testid="cancel"
        defaultChecked
        onCheckedChange={(_, details) => details.cancel()}
      />,
    )
    const canceled = byId(cancel.container, 'cancel')!
    await press(canceled)
    expect(canceled!.getAttribute('aria-checked')).toBe('true')
  })

  it('follows a controlled `checked` only', async () => {
    const onCheckedChange = vi.fn()
    const { container, rerender } = await render(
      <Checkbox.Root data-testid="root" checked={false} onCheckedChange={onCheckedChange} />,
    )
    const root = byId(container, 'root')!
    await press(root)
    expect(onCheckedChange).toHaveBeenCalledWith(true, expect.anything())
    expect(root!.getAttribute('aria-checked')).toBe('false')
    await rerender(<Checkbox.Root data-testid="root" checked onCheckedChange={onCheckedChange} />)
    expect(root!.getAttribute('aria-checked')).toBe('true')
  })

  it('submits `value` when ticked and `uncheckedValue` when not, with `name` and `form`', async () => {
    const { container } = await render(
      <React.Fragment>
        <form id="outside" data-testid="form" />
        <Checkbox.Root data-testid="a" name="a" value="yes" uncheckedValue="no" form="outside" />
        <Checkbox.Root data-testid="b" name="b" defaultChecked form="outside" />
      </React.Fragment>,
    )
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
    const { container } = await render(
      <React.Fragment>
        <Checkbox.Root data-testid="disabled" disabled onCheckedChange={onCheckedChange} />
        <Checkbox.Root data-testid="readOnly" readOnly onCheckedChange={onCheckedChange} />
        <Checkbox.Root data-testid="required" required />
      </React.Fragment>,
    )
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
    const { container } = await render(
      <Checkbox.Root data-testid="root" indeterminate>
        <Checkbox.Indicator data-testid="indicator" />
      </Checkbox.Root>,
    )
    expect(byId(container, 'root')!.getAttribute('aria-checked')).toBe('mixed')
    expect(byId(container, 'indicator')!.hasAttribute('data-indeterminate')).toBe(true)
    expect(container.querySelector<HTMLInputElement>('input')!.indeterminate).toBe(true)
  })

  it('mounts the indicator while ticked, or always with `keepMounted`', async () => {
    const { container } = await render(
      <React.Fragment>
        <Checkbox.Root data-testid="root">
          <Checkbox.Indicator data-testid="indicator" />
        </Checkbox.Root>
        <Checkbox.Root>
          <Checkbox.Indicator data-testid="kept" keepMounted />
        </Checkbox.Root>
      </React.Fragment>,
    )
    expect(byId(container, 'indicator')).toBe(null)
    expect(byId(container, 'kept')!.hasAttribute('data-unchecked')).toBe(true)
    await press(byId(container, 'root')!)
    expect(byId(container, 'indicator')!.hasAttribute('data-checked')).toBe(true)
  })

  it('passes object and callback refs, and `inputRef`, to the elements', async () => {
    const root = React.createRef<HTMLElement>()
    const input = React.createRef<HTMLInputElement>()
    const indicator = vi.fn()
    await render(
      <Checkbox.Root ref={root} inputRef={input} defaultChecked>
        <Checkbox.Indicator ref={indicator} />
      </Checkbox.Root>,
    )
    expect(root.current!.getAttribute('role')).toBe('checkbox')
    expect(input.current).toBeInstanceOf(HTMLInputElement)
    expect(input.current!.type).toBe('checkbox')
    expect(indicator).toHaveBeenCalledWith(expect.any(HTMLSpanElement))
  })

  it('calls `render`, `className` and `style` functions with the state', async () => {
    const states: Checkbox.Root.State[] = []
    const { container } = await render(
      <Checkbox.Root
        defaultChecked
        required
        className={(state) => (state.checked ? 'on' : 'off')}
        style={(state) => ({ opacity: state.disabled ? 0.5 : 1 })}
        render={(props, state) => {
          states.push(state)
          return <button type="button" data-testid="root" {...props} />
        }}
        nativeButton
      >
        <Checkbox.Indicator render={<em data-testid="indicator" />} />
      </Checkbox.Root>,
    )
    const root = byId(container, 'root')!
    expect(root.tagName).toBe('BUTTON')
    expect(root!.classList.contains('on')).toBe(true)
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
    const { container } = await render(
      <Field.Root disabled>
        <Field.Label data-testid="label">Agree</Field.Label>
        <Checkbox.Root data-testid="root" />
      </Field.Root>,
    )
    const input = container.querySelector('input')!
    expect(byId(container, 'label')!.getAttribute('for')).toBe(input.id)
    expect(byId(container, 'root')!.getAttribute('aria-disabled')).toBe('true')
  })
})

function Apples(props: CheckboxGroup.Props & { parent?: boolean }) {
  const { parent, ...rest } = props
  return (
    <CheckboxGroup data-testid="group" {...rest}>
      {parent && <Checkbox.Root data-testid="parent" parent />}
      <Checkbox.Root data-testid="fuji" value="fuji" />
      <Checkbox.Root data-testid="gala" value="gala" />
    </CheckboxGroup>
  )
}

describe('CheckboxGroup: the idioms of the CheckboxGroup before the primitive', () => {
  it('ticks its checkboxes by `defaultValue` and reports a press with `onValueChange`', async () => {
    const onValueChange = vi.fn()
    const { container } = await render(
      <Apples defaultValue={['fuji']} onValueChange={onValueChange} />,
    )
    expect(byId(container, 'fuji')!.getAttribute('aria-checked')).toBe('true')
    await press(byId(container, 'gala')!)
    expect(onValueChange).toHaveBeenCalledWith(['fuji', 'gala'], expect.anything())
    expect(onValueChange.mock.calls[0][1].reason).toBe('none')
    expect(byId(container, 'gala')!.getAttribute('aria-checked')).toBe('true')
  })

  it('follows a controlled `value` only', async () => {
    const onValueChange = vi.fn()
    const { container, rerender } = await render(
      <Apples value={[]} onValueChange={onValueChange} />,
    )
    await press(byId(container, 'fuji')!)
    expect(onValueChange).toHaveBeenCalledWith(['fuji'], expect.anything())
    expect(byId(container, 'fuji')!.getAttribute('aria-checked')).toBe('false')
    await rerender(<Apples value={['gala']} onValueChange={onValueChange} />)
    expect(byId(container, 'gala')!.getAttribute('aria-checked')).toBe('true')
  })

  it('drives a parent checkbox from `allValues`, naming the children', async () => {
    const { container } = await render(
      <Apples parent allValues={['fuji', 'gala']} defaultValue={['fuji']} />,
    )
    const parent = byId(container, 'parent')!
    expect(parent!.getAttribute('aria-checked')).toBe('mixed')
    expect(parent!.getAttribute('aria-controls')).toBe(
      `${byId(container, 'fuji')!.id} ${byId(container, 'gala')!.id}`,
    )
    await press(parent)
    expect(byId(container, 'gala')!.getAttribute('aria-checked')).toBe('true')
    expect(parent!.getAttribute('aria-checked')).toBe('true')
  })

  it('disables its checkboxes, and takes a ref and a `className` function', async () => {
    const ref = React.createRef<HTMLDivElement>()
    const { container } = await render(
      <Apples ref={ref} disabled className={(state) => (state.disabled ? 'off' : 'on')} />,
    )
    expect(ref.current!.getAttribute('role')).toBe('group')
    expect(ref.current!.classList.contains('off')).toBe(true)
    expect(byId(container, 'fuji')!.getAttribute('aria-disabled')).toBe('true')
  })

  it('submits its value under the Field`s name', async () => {
    const { container } = await render(
      <form data-testid="form">
        <Field.Root name="apple">
          <Apples defaultValue={['gala']} />
        </Field.Root>
      </form>,
    )
    expect(new FormData(byId(container, 'form') as HTMLFormElement).getAll('apple')).toEqual([
      'gala',
    ])
  })

  it.each([
    { name: 'with a parent', parent: true },
    { name: 'without a parent', parent: false },
  ])('renders on the server and hydrates in a Field, $name', async ({ parent }) => {
    const element = (
      <Field.Root name="apple">
        <Field.Label>Apples</Field.Label>
        <Apples parent={parent} allValues={['fuji', 'gala']} value={['fuji']} />
      </Field.Root>
    )
    const container = document.createElement('div')
    container.innerHTML = renderToString(element)
    document.body.append(container)
    expect(byId(container, 'fuji')!.getAttribute('aria-checked')).toBe('true')
    let root: ReturnType<typeof hydrateRoot> | undefined
    await act(async () => {
      root = hydrateRoot(container, element)
    })
    cleanups.push(() => {
      act(() => root!.unmount())
      container.remove()
    })
    expect(byId(container, 'fuji')!.id).not.toBe('')
  })
})
