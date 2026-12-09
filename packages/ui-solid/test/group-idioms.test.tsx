import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { vi } from 'vitest'
import { DirectionProvider } from '../src/direction-provider'
import { Field } from '../src/field'
import { Fieldset } from '../src/fieldset'
import { Radio } from '../src/radio'
import { RadioGroup } from '../src/radio-group'
import { Toggle } from '../src/toggle'
import { ToggleGroup } from '../src/toggle-group'
import { Toolbar } from '../src/toolbar'

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
}
const key = async (element: Element, name: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  element.dispatchEvent(
    new KeyboardEvent('keyup', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  await settle()
}
const buttons = (container: Element) => [...container.querySelectorAll('button')]
const radios = (container: Element) => [
  ...container.querySelectorAll<HTMLElement>('[role="radio"]'),
]
const stops = (elements: Element[]) => elements.map((element) => element.getAttribute('tabindex'))

describe('ToggleGroup idioms', () => {
  it('renders role group with state attributes, class and style functions, render and ref', async () => {
    let ref: HTMLElement | null = null
    const { container } = render(() => (
      <ToggleGroup
        multiple
        orientation="vertical"
        disabled
        ref={(element) => (ref = element)}
        className={(state) => `g-${state.orientation}-${state.multiple}-${state.disabled}`}
        style={(state) => ({ '--o': state.orientation })}
        render={(props) => <section {...props} />}
      >
        <Toggle value="a" />
      </ToggleGroup>
    ))
    await settle()
    const group = container.firstElementChild as HTMLElement
    expect(group.tagName).toBe('SECTION')
    expect(ref).toBe(group)
    expect(group.getAttribute('role')).toBe('group')
    expect(group.className).toBe('g-vertical-true-true')
    expect(group.style.getPropertyValue('--o')).toBe('vertical')
    expect(group.hasAttribute('data-disabled')).toBe(true)
    expect(group.hasAttribute('data-multiple')).toBe(true)
    expect(group.getAttribute('data-orientation')).toBe('vertical')
  })

  it('moves focus with the arrow keys, loops, and jumps with Home and End', async () => {
    const { container } = render(() => (
      <ToggleGroup>
        <Toggle value="a" />
        <Toggle value="b" />
        <Toggle value="c" />
      </ToggleGroup>
    ))
    await settle()
    const items = buttons(container)
    expect(stops(items)).toEqual(['0', '-1', '-1'])
    items[0].focus()
    await key(items[0], 'ArrowRight')
    expect(document.activeElement).toBe(items[1])
    expect(stops(items)).toEqual(['-1', '0', '-1'])
    await key(items[1], 'ArrowLeft')
    expect(document.activeElement).toBe(items[0])
    await key(items[0], 'ArrowLeft')
    expect(document.activeElement).toBe(items[2])
    await key(items[2], 'Home')
    expect(document.activeElement).toBe(items[0])
    await key(items[0], 'End')
    expect(document.activeElement).toBe(items[2])
    await key(items[2], 'ArrowDown')
    expect(document.activeElement).toBe(items[2])
  })

  it('stops at the end with loopFocus false and follows vertical orientation', async () => {
    const { container } = render(() => (
      <ToggleGroup loopFocus={false} orientation="vertical">
        <Toggle value="a" />
        <Toggle value="b" />
      </ToggleGroup>
    ))
    await settle()
    const [a, b] = buttons(container)
    a.focus()
    await key(a, 'ArrowRight')
    expect(document.activeElement).toBe(a)
    await key(a, 'ArrowDown')
    expect(document.activeElement).toBe(b)
    await key(b, 'ArrowDown')
    expect(document.activeElement).toBe(b)
  })

  it('skips disabled toggles and reverses the arrow keys in rtl', async () => {
    const { container } = render(() => (
      <DirectionProvider direction="rtl">
        <ToggleGroup>
          <Toggle value="a" />
          <Toggle value="b" disabled />
          <Toggle value="c" />
        </ToggleGroup>
      </DirectionProvider>
    ))
    await settle()
    const [a, , c] = buttons(container)
    a.focus()
    await key(a, 'ArrowLeft')
    expect(document.activeElement).toBe(c)
    await key(c, 'ArrowRight')
    expect(document.activeElement).toBe(a)
  })

  it('follows the signals of value and disabled, reporting changes', async () => {
    const [value, setValue] = createSignal<string[]>(['a'])
    const [disabled, setDisabled] = createSignal(false)
    const onValueChange = vi.fn()
    const { container } = render(() => (
      <ToggleGroup value={value()} disabled={disabled()} onValueChange={onValueChange}>
        <Toggle value="a" />
        <Toggle value="b" />
      </ToggleGroup>
    ))
    await settle()
    const [a, b] = buttons(container)
    expect([a, b].map((x) => x.getAttribute('aria-pressed'))).toEqual(['true', 'false'])
    b.click()
    await settle()
    expect(onValueChange.mock.lastCall?.[0]).toEqual(['b'])
    expect(onValueChange.mock.lastCall?.[1].reason).toBe('none')
    expect(a.getAttribute('aria-pressed')).toBe('true')
    setValue(['b'])
    await settle()
    expect([a, b].map((x) => x.getAttribute('aria-pressed'))).toEqual(['false', 'true'])
    setDisabled(true)
    await settle()
    expect(container.firstElementChild?.hasAttribute('data-disabled')).toBe(true)
    expect(a.hasAttribute('data-disabled')).toBe(true)
    b.click()
    await settle()
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('takes a toggle in and out of the roving list as it mounts and unmounts', async () => {
    const [show, setShow] = createSignal(true)
    const { container } = render(() => (
      <ToggleGroup>
        {show() ? <Toggle value="a" /> : null}
        <Toggle value="b" />
        <Toggle value="c" />
      </ToggleGroup>
    ))
    await settle()
    expect(stops(buttons(container))).toEqual(['0', '-1', '-1'])
    setShow(false)
    await settle()
    expect(stops(buttons(container))).toEqual(['0', '-1'])
  })

  it('runs in a Toolbar as items of the toolbar', async () => {
    const { container } = render(() => (
      <Toolbar.Root>
        <Toolbar.Button />
        <ToggleGroup defaultValue={['a']}>
          <Toggle value="a" />
          <Toggle value="b" />
        </ToggleGroup>
      </Toolbar.Root>
    ))
    await settle()
    const items = buttons(container)
    expect(stops(items)).toEqual(['0', '-1', '-1'])
    items[0].focus()
    await key(items[0], 'ArrowRight')
    expect(document.activeElement).toBe(items[1])
    await key(items[1], 'ArrowRight')
    expect(document.activeElement).toBe(items[2])
  })

  it('is disabled by a disabled Toolbar.Group', async () => {
    const { container } = render(() => (
      <Toolbar.Root>
        <Toolbar.Group disabled>
          <ToggleGroup>
            <Toggle value="a" />
          </ToggleGroup>
        </Toolbar.Group>
      </Toolbar.Root>
    ))
    await settle()
    const groups = container.querySelectorAll('[role="group"]')
    expect(groups[1].hasAttribute('data-disabled')).toBe(true)
    expect(buttons(container)[0].hasAttribute('data-disabled')).toBe(true)
  })
})

describe('RadioGroup idioms', () => {
  it('moves the checked radio with arrows, loops, skips disabled and ignores Home and End', async () => {
    const { container } = render(() => (
      <RadioGroup defaultValue="a">
        <Radio.Root value="a" />
        <Radio.Root value="b" disabled />
        <Radio.Root value="c" />
      </RadioGroup>
    ))
    await settle()
    const [a, , c] = radios(container)
    a.focus()
    await key(a, 'ArrowRight')
    expect(document.activeElement).toBe(c)
    expect(c.getAttribute('aria-checked')).toBe('true')
    await key(c, 'ArrowRight')
    expect(document.activeElement).toBe(a)
    expect(a.getAttribute('aria-checked')).toBe('true')
    await key(a, 'End')
    expect(document.activeElement).toBe(a)
  })

  it('reverses the arrows in rtl', async () => {
    const { container } = render(() => (
      <DirectionProvider direction="rtl">
        <RadioGroup defaultValue="a">
          <Radio.Root value="a" />
          <Radio.Root value="b" />
        </RadioGroup>
      </DirectionProvider>
    ))
    await settle()
    const [a, b] = radios(container)
    a.focus()
    await key(a, 'ArrowLeft')
    expect(document.activeElement).toBe(b)
    expect(b.getAttribute('aria-checked')).toBe('true')
  })

  it('gives a group without a value one tab stop on the first radio, and leaves none when disabled', async () => {
    const [disabled, setDisabled] = createSignal(false)
    const { container } = render(() => (
      <RadioGroup disabled={disabled()}>
        <Radio.Root value="a" />
        <Radio.Root value="b" />
      </RadioGroup>
    ))
    await settle()
    expect(stops(radios(container))).toEqual(['0', '-1'])
    setDisabled(true)
    await settle()
    expect(stops(radios(container))).toEqual(['-1', '-1'])
  })

  it('puts the tab stop on the checked radio and keeps one when a sibling unmounts', async () => {
    const [show, setShow] = createSignal(true)
    const { container } = render(() => (
      <RadioGroup defaultValue="b">
        {show() ? <Radio.Root value="a" /> : null}
        <Radio.Root value="b" />
      </RadioGroup>
    ))
    await settle()
    expect(stops(radios(container))).toEqual(['-1', '0'])
    setShow(false)
    await settle()
    expect(stops(radios(container))).toEqual(['0'])
  })

  it('exposes role radiogroup, aria flags, state attributes, ref, render and class', async () => {
    let ref: HTMLElement | null = null
    const { container } = render(() => (
      <RadioGroup
        required
        readOnly
        disabled
        ref={(element) => (ref = element)}
        className={(state) => `r-${state.required}-${state.readOnly}-${state.disabled}`}
        render={(props) => <section {...props} />}
      >
        <Radio.Root value="a" />
      </RadioGroup>
    ))
    await settle()
    const group = container.firstElementChild as HTMLElement
    expect(group.tagName).toBe('SECTION')
    expect(ref).toBe(group)
    expect(group.getAttribute('role')).toBe('radiogroup')
    expect(group.getAttribute('aria-required')).toBe('true')
    expect(group.getAttribute('aria-readonly')).toBe('true')
    expect(group.getAttribute('aria-disabled')).toBe('true')
    expect(group.className).toBe('r-true-true-true')
    for (const name of ['data-required', 'data-readonly', 'data-disabled']) {
      expect(group.hasAttribute(name)).toBe(true)
    }
  })

  it('is named by a Fieldset legend and by a Field label', async () => {
    const { container } = render(() => (
      <>
        <Fieldset.Root>
          <Fieldset.Legend>Legend</Fieldset.Legend>
          <RadioGroup>
            <Radio.Root value="a" />
          </RadioGroup>
        </Fieldset.Root>
        <Field.Root>
          <Field.Label>Label</Field.Label>
          <RadioGroup>
            <Radio.Root value="a" />
          </RadioGroup>
        </Field.Root>
      </>
    ))
    await settle()
    const groups = [...container.querySelectorAll('[role="radiogroup"]')]
    const legendId = groups[0].getAttribute('aria-labelledby')!
    expect(document.getElementById(legendId)?.textContent).toBe('Legend')
    const labelId = groups[1].getAttribute('aria-labelledby')!
    expect(document.getElementById(labelId)?.textContent).toBe('Label')
  })

  it('passes the hidden input of the checked radio to inputRef, and again as the check moves', async () => {
    const inputRef = vi.fn()
    const { container } = render(() => (
      <RadioGroup defaultValue="a" inputRef={inputRef}>
        <Radio.Root value="a" />
        <Radio.Root value="b" />
      </RadioGroup>
    ))
    await settle()
    const inputs = [...container.querySelectorAll<HTMLInputElement>('input[type="radio"]')]
    expect(inputRef.mock.lastCall?.[0]).toBe(inputs[0])
    radios(container)[1].click()
    await settle()
    expect(inputRef.mock.lastCall?.[0]).toBe(inputs[1])
  })

  it('touches a Field when focus leaves the group', async () => {
    const { container } = render(() => (
      <>
        <Field.Root validationMode="onBlur">
          <RadioGroup required>
            <Radio.Root value="a" />
          </RadioGroup>
        </Field.Root>
        <button type="button">outside</button>
      </>
    ))
    await settle()
    const radio = radios(container)[0]
    radio.focus()
    await settle()
    expect(container.querySelector('[role="radiogroup"]')?.hasAttribute('data-touched')).toBe(false)
    container.querySelector('button')!.focus()
    await settle()
    expect(container.querySelector('[role="radiogroup"]')?.hasAttribute('data-touched')).toBe(true)
  })
})
