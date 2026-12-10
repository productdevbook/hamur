import * as React from 'react'
import { act } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Radio } from '../src/radio'
import { RadioGroup } from '../src/radio-group'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

const cleanups: (() => void)[] = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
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

const frame = () =>
  act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))
const radio = (container: Element, value: string) =>
  container.querySelector(`[data-testid="${value}"]`) as HTMLElement
const indicator = (container: Element, value: string) =>
  radio(container, value).querySelector('[data-indicator]') as HTMLElement | null
const input = (container: Element, value: string) =>
  radio(container, value).nextElementSibling as HTMLInputElement
const press = (element: Element) => act(async () => (element as HTMLElement).click())
const key = (element: Element, type: 'keydown' | 'keyup', name: string) =>
  act(async () => {
    element.dispatchEvent(new KeyboardEvent(type, { key: name, bubbles: true, cancelable: true }))
  })

function Item(props: Radio.Root.Props & { keepMounted?: boolean }) {
  const { keepMounted, ...rest } = props
  return (
    <Radio.Root data-testid={String(props.value)} {...rest}>
      <Radio.Indicator data-indicator="" keepMounted={keepMounted} />
    </Radio.Root>
  )
}

function Group(props: RadioGroup.Props & { item?: Partial<React.ComponentProps<typeof Item>> }) {
  const { item, ...rest } = props
  return (
    <RadioGroup {...rest}>
      <Item value="a" {...item} />
      <Item value="b" />
      <Item value="c" />
    </RadioGroup>
  )
}

describe('Radio: the idioms of the Radio before the primitive', () => {
  it('selects on a press, reporting the click, and a cancel keeps the value', async () => {
    const calls: [unknown, string, Event | undefined][] = []
    const { container } = await render(
      <Group
        name="letter"
        onValueChange={(value, details) => calls.push([value, details.reason, details.event])}
      />,
    )
    expect(radio(container, 'a').getAttribute('aria-checked')).toBe('false')
    await press(radio(container, 'b'))
    expect(calls).toHaveLength(1)
    expect(calls[0][0]).toBe('b')
    expect(calls[0][1]).toBe('none')
    expect(calls[0][2]?.type).toBe('click')
    expect(radio(container, 'b').getAttribute('aria-checked')).toBe('true')
    expect(radio(container, 'b').hasAttribute('data-checked')).toBe(true)
    expect(radio(container, 'a').hasAttribute('data-unchecked')).toBe(true)
    expect(input(container, 'b').checked).toBe(true)
    expect(input(container, 'b').name).toBe('letter')
    expect(input(container, 'b').value).toBe('b')

    const canceling = await render(
      <Group defaultValue="a" onValueChange={(_, details) => details.cancel()} />,
    )
    await press(radio(canceling.container, 'c'))
    expect(radio(canceling.container, 'a').getAttribute('aria-checked')).toBe('true')
    expect(input(canceling.container, 'c').checked).toBe(false)
  })

  it('follows a controlled group value and starts from `defaultValue`', async () => {
    const onValueChange = vi.fn()
    const { container, rerender } = await render(<Group value="a" onValueChange={onValueChange} />)
    await press(radio(container, 'b'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(radio(container, 'a').getAttribute('aria-checked')).toBe('true')
    await rerender(<Group value="c" onValueChange={onValueChange} />)
    expect(radio(container, 'c').getAttribute('aria-checked')).toBe('true')
    expect(input(container, 'c').checked).toBe(true)
    const initial = await render(<Group defaultValue="b" />)
    expect(radio(initial.container, 'b').getAttribute('aria-checked')).toBe('true')
  })

  it('checks a radio outside a group only when its value is empty', async () => {
    const { container } = await render(
      <div>
        <Item value="" />
        <Item value="x" />
      </div>,
    )
    expect(radio(container, '').getAttribute('aria-checked')).toBe('true')
    expect(indicator(container, '')).not.toBe(null)
    expect(radio(container, 'x').getAttribute('aria-checked')).toBe('false')
    expect(indicator(container, 'x')).toBe(null)
  })

  it.each([
    { name: 'the Radio', group: {}, item: { disabled: true } },
    { name: 'the RadioGroup', group: { disabled: true }, item: {} },
  ])('ignores presses when $name is disabled', async (row) => {
    const onValueChange = vi.fn()
    const { container } = await render(
      <Group {...row.group} item={row.item} onValueChange={onValueChange} />,
    )
    expect(radio(container, 'a').hasAttribute('data-disabled')).toBe(true)
    expect(radio(container, 'a').getAttribute('aria-disabled')).toBe('true')
    expect(input(container, 'a').disabled).toBe(true)
    await press(radio(container, 'a'))
    expect(onValueChange).not.toHaveBeenCalled()
    expect(radio(container, 'a').getAttribute('aria-checked')).toBe('false')
  })

  it('ignores presses while read-only and marks a required input', async () => {
    const onValueChange = vi.fn()
    const { container } = await render(
      <Group item={{ readOnly: true, required: true }} onValueChange={onValueChange} />,
    )
    expect(radio(container, 'a').hasAttribute('data-readonly')).toBe(true)
    expect(radio(container, 'a').hasAttribute('data-required')).toBe(true)
    expect(input(container, 'a').required).toBe(true)
    await press(radio(container, 'a'))
    expect(onValueChange).not.toHaveBeenCalled()
    await press(radio(container, 'b'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('selects with Space and not with Enter', async () => {
    const { container } = await render(<Group />)
    const element = radio(container, 'b')
    await key(element, 'keydown', 'Enter')
    expect(element.getAttribute('aria-checked')).toBe('false')
    await key(element, 'keydown', ' ')
    await key(element, 'keyup', ' ')
    expect(element.getAttribute('aria-checked')).toBe('true')
  })

  it('moves the one tab stop with the arrow keys and selects the focused radio', async () => {
    const { container } = await render(<Group defaultValue="a" />)
    const tabIndexes = () => ['a', 'b', 'c'].map((value) => radio(container, value).tabIndex)
    expect(tabIndexes()).toEqual([0, -1, -1])
    await act(async () => radio(container, 'a').focus())
    await key(radio(container, 'a'), 'keydown', 'ArrowDown')
    expect(document.activeElement).toBe(radio(container, 'b'))
    expect(radio(container, 'b').getAttribute('aria-checked')).toBe('true')
    expect(tabIndexes()).toEqual([-1, 0, -1])
  })

  it('renders a native button with `nativeButton`', async () => {
    const { container } = await render(
      <Group item={{ nativeButton: true, render: <button />, disabled: true }} />,
    )
    const element = radio(container, 'a')
    expect(element.tagName).toBe('BUTTON')
    expect(element.getAttribute('type')).toBe('button')
    expect(element.hasAttribute('disabled')).toBe(true)
    expect(element.hasAttribute('aria-disabled')).toBe(false)
  })

  it('mounts the Indicator with the enter style and unmounts it on an uncheck', async () => {
    const { container } = await render(<Group defaultValue="a" />)
    expect(indicator(container, 'a')!.hasAttribute('data-starting-style')).toBe(false)
    expect(indicator(container, 'b')).toBe(null)
    await press(radio(container, 'b'))
    expect(indicator(container, 'b')!.hasAttribute('data-starting-style')).toBe(true)
    await frame()
    await frame()
    expect(indicator(container, 'b')!.hasAttribute('data-starting-style')).toBe(false)
    expect(indicator(container, 'a')).toBe(null)
  })

  it('keeps the Indicator in the DOM with `keepMounted`', async () => {
    const { container } = await render(
      <RadioGroup defaultValue="a">
        <Item value="a" keepMounted />
        <Item value="b" keepMounted />
      </RadioGroup>,
    )
    expect(indicator(container, 'b')!.hasAttribute('data-unchecked')).toBe(true)
    await press(radio(container, 'b'))
    await frame()
    await frame()
    expect(indicator(container, 'a')!.hasAttribute('data-unchecked')).toBe(true)
    expect(indicator(container, 'b')!.hasAttribute('data-checked')).toBe(true)
  })

  it('passes the state to `render`, `className` and `style` functions of each part', async () => {
    const seen: unknown[] = []
    const className = (state: Radio.Root.State) => {
      seen.push(state)
      return state.checked ? 'is-checked' : 'is-unchecked'
    }
    const { container } = await render(
      <RadioGroup defaultValue="a" readOnly>
        <Radio.Root
          value="a"
          data-testid="a"
          className={className}
          style={(state) => ({ opacity: state.readOnly ? 0.5 : 1 })}
        >
          <Radio.Indicator
            data-indicator=""
            className={className}
            render={(props, state) => <i {...props} data-status={String(state.transitionStatus)} />}
          />
        </Radio.Root>
      </RadioGroup>,
    )
    expect(radio(container, 'a').className).toBe('is-checked')
    expect(radio(container, 'a').style.opacity).toBe('0.5')
    expect(indicator(container, 'a')!.tagName).toBe('I')
    expect(indicator(container, 'a')!.className).toBe('is-checked')
    expect(indicator(container, 'a')!.getAttribute('data-status')).toBe('undefined')
    expect(seen).toContainEqual({
      checked: true,
      disabled: false,
      readOnly: true,
      required: false,
      touched: false,
      dirty: false,
      valid: null,
      filled: false,
      focused: false,
    })
  })

  it('sets object and callback refs on each part and the input', async () => {
    const root = React.createRef<HTMLElement>()
    const inputRef = React.createRef<HTMLInputElement>()
    const called: (HTMLElement | null)[] = []
    await render(
      <Radio.Root value="" ref={root} inputRef={inputRef}>
        <Radio.Indicator ref={(el: HTMLElement | null) => called.push(el)} />
      </Radio.Root>,
    )
    expect(root.current?.getAttribute('role')).toBe('radio')
    expect(inputRef.current?.type).toBe('radio')
    expect(called[0]?.tagName).toBe('SPAN')
  })

  it('takes its name and description from the Field, and marks it touched and filled', async () => {
    const { container } = await render(
      <Field.Root>
        <Field.Label>Letter</Field.Label>
        <Group />
        <Field.Description>Pick one</Field.Description>
      </Field.Root>,
    )
    const label = container.querySelector('label')!
    const description = container.querySelector('p')!
    expect(radio(container, 'a').getAttribute('aria-describedby')).toBe(description.id)
    expect(container.querySelector('[role="radiogroup"]')!.getAttribute('aria-labelledby')).toBe(
      label.id,
    )
    await act(async () => radio(container, 'b').focus())
    expect(radio(container, 'b').hasAttribute('data-focused')).toBe(true)
    await press(radio(container, 'b'))
    expect(radio(container, 'b').hasAttribute('data-filled')).toBe(true)
    expect(radio(container, 'b').hasAttribute('data-touched')).toBe(true)
  })

  it('marks the radios of an invalid Field invalid', async () => {
    const { container } = await render(
      <Field.Root invalid>
        <Group />
      </Field.Root>,
    )
    expect(radio(container, 'a').getAttribute('aria-invalid')).toBe('true')
    expect(radio(container, 'a').hasAttribute('data-invalid')).toBe(true)
  })

  it('renders on the server, and hydrates with no warning', async () => {
    const element = <Group defaultValue="b" name="letter" item={{ keepMounted: true }} />
    const html = renderToString(element)
    expect(html).toContain('aria-checked="true"')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    let root: ReturnType<typeof hydrateRoot> | undefined
    await act(async () => {
      root = hydrateRoot(container, element)
    })
    expect(error).not.toHaveBeenCalled()
    expect(warn).not.toHaveBeenCalled()
    error.mockRestore()
    warn.mockRestore()
    await press(radio(container, 'c'))
    expect(input(container, 'c').checked).toBe(true)
    act(() => root!.unmount())
    container.remove()
  })
})
