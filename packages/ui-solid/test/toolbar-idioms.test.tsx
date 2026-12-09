import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { vi } from 'vitest'
import { DirectionProvider } from '../src/direction-provider'
import { Menu } from '../src/menu'
import { Toggle } from '../src/toggle'
import { ToggleGroup } from '../src/toggle-group'
import { Toolbar } from '../src/toolbar'

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
}
const key = async (element: Element, name: string) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
  )
  element.dispatchEvent(new KeyboardEvent('keyup', { key: name, bubbles: true, cancelable: true }))
  await settle()
}
const stops = (elements: Element[]) => elements.map((element) => element.getAttribute('tabindex'))
const items = (container: Element) => [
  ...container.querySelectorAll<HTMLElement>('button, a, input'),
]

describe('Toolbar idioms', () => {
  it('renders role toolbar with state attributes, render, ref, className and style', async () => {
    let ref: HTMLElement | null = null
    const { container } = render(() => (
      <Toolbar.Root
        orientation="vertical"
        disabled
        ref={(element) => (ref = element)}
        className={(state) => `t-${state.orientation}-${state.disabled}`}
        style={(state) => ({ '--o': state.orientation })}
        render={(props) => <section {...props} />}
      />
    ))
    await settle()
    const root = container.firstElementChild as HTMLElement
    expect(root.tagName).toBe('SECTION')
    expect(ref).toBe(root)
    expect(root.getAttribute('role')).toBe('toolbar')
    expect(root.getAttribute('aria-orientation')).toBe('vertical')
    expect(root.getAttribute('data-orientation')).toBe('vertical')
    expect(root.hasAttribute('data-disabled')).toBe(true)
    expect(root.className).toBe('t-vertical-true')
    expect(root.style.getPropertyValue('--o')).toBe('vertical')
  })

  it('moves focus with arrows by orientation, loops, honours loopFocus and rtl', async () => {
    const { container } = render(() => (
      <>
        <Toolbar.Root>
          <Toolbar.Button />
          <Toolbar.Link href="#a" />
          <Toolbar.Button />
        </Toolbar.Root>
        <Toolbar.Root orientation="vertical" loopFocus={false}>
          <Toolbar.Button />
          <Toolbar.Button />
        </Toolbar.Root>
        <DirectionProvider direction="rtl">
          <Toolbar.Root>
            <Toolbar.Button />
            <Toolbar.Button />
          </Toolbar.Root>
        </DirectionProvider>
      </>
    ))
    await settle()
    const [a, b, c, d, e, f, g] = items(container)
    expect(stops([a, b, c])).toEqual(['0', '-1', '-1'])
    a.focus()
    await key(a, 'ArrowRight')
    expect(document.activeElement).toBe(b)
    expect(stops([a, b, c])).toEqual(['-1', '0', '-1'])
    await key(b, 'ArrowRight')
    expect(document.activeElement).toBe(c)
    await key(c, 'ArrowRight')
    expect(document.activeElement).toBe(a)
    d.focus()
    await key(d, 'ArrowRight')
    expect(document.activeElement).toBe(d)
    await key(d, 'ArrowDown')
    expect(document.activeElement).toBe(e)
    await key(e, 'ArrowDown')
    expect(document.activeElement).toBe(e)
    f.focus()
    await key(f, 'ArrowLeft')
    expect(document.activeElement).toBe(g)
  })

  it('disables items from the root, a group and the item, keeping focusable ones in the order', async () => {
    const [disabled, setDisabled] = createSignal(false)
    const { container } = render(() => (
      <Toolbar.Root disabled={disabled()}>
        <Toolbar.Button data-testid="plain" />
        <Toolbar.Button disabled data-testid="focusable" />
        <Toolbar.Button disabled focusableWhenDisabled={false} data-testid="skipped" />
        <Toolbar.Group disabled>
          <Toolbar.Button data-testid="grouped" />
          <Toolbar.Input data-testid="input" />
        </Toolbar.Group>
        <Toolbar.Button data-testid="last" />
      </Toolbar.Root>
    ))
    await settle()
    const id = (name: string) => container.querySelector<HTMLElement>(`[data-testid="${name}"]`)!
    expect(id('plain').hasAttribute('data-disabled')).toBe(false)
    expect(id('plain').getAttribute('data-orientation')).toBe('horizontal')
    expect(id('focusable').getAttribute('aria-disabled')).toBe('true')
    expect(id('focusable').hasAttribute('data-disabled')).toBe(true)
    expect(id('focusable').hasAttribute('data-focusable')).toBe(true)
    expect(id('focusable').hasAttribute('disabled')).toBe(false)
    expect(id('skipped').hasAttribute('disabled')).toBe(true)
    expect(id('skipped').hasAttribute('data-focusable')).toBe(false)
    expect(id('grouped').getAttribute('aria-disabled')).toBe('true')
    expect(id('input').getAttribute('aria-disabled')).toBe('true')
    expect(container.querySelector('[role="group"]')?.hasAttribute('data-disabled')).toBe(true)
    const plain = id('plain')
    plain.focus()
    await key(plain, 'ArrowRight')
    expect(document.activeElement).toBe(id('focusable'))
    await key(id('focusable'), 'ArrowRight')
    expect(document.activeElement).toBe(id('grouped'))
    setDisabled(true)
    await settle()
    expect(id('plain').getAttribute('aria-disabled')).toBe('true')
    expect(container.firstElementChild?.hasAttribute('data-disabled')).toBe(true)
  })

  it('presses a button, calls its handlers, and ignores a press while disabled', async () => {
    const onClick = vi.fn()
    const onDisabledClick = vi.fn()
    const { container } = render(() => (
      <Toolbar.Root>
        <Toolbar.Button onClick={onClick} />
        <Toolbar.Button disabled onClick={onDisabledClick} />
      </Toolbar.Root>
    ))
    await settle()
    const [a, b] = items(container)
    a.click()
    b.click()
    await settle()
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onDisabledClick).not.toHaveBeenCalled()
  })

  it('renders a non-native button with nativeButton false, and a render element gets disabled', async () => {
    const seen: unknown[] = []
    const { container } = render(() => (
      <Toolbar.Root>
        <Toolbar.Button nativeButton={false} render={(props) => <div {...props} />} />
        <Toolbar.Button
          disabled
          render={(props) => {
            seen.push((props as Record<string, unknown>).disabled)
            return <button type="button" {...props} />
          }}
        />
      </Toolbar.Root>
    ))
    await settle()
    const div = container.querySelector('div[role="button"]') as HTMLElement
    expect(div).toBeTruthy()
    expect(div.getAttribute('tabindex')).toBe('0')
    expect(seen.some((value) => value === true)).toBe(true)
  })

  it('keeps a typed value in the input, names the link and takes the tab stop', async () => {
    const { container } = render(() => (
      <Toolbar.Root>
        <Toolbar.Link href="#x" />
        <Toolbar.Input defaultValue="abc" />
      </Toolbar.Root>
    ))
    await settle()
    const [link, input] = items(container) as [HTMLAnchorElement, HTMLInputElement]
    expect(link.getAttribute('data-orientation')).toBe('horizontal')
    expect(input.value).toBe('abc')
    expect(stops([link, input])).toEqual(['0', '-1'])
    input.focus()
    await settle()
    expect(stops([link, input])).toEqual(['-1', '0'])
  })

  it('renders the separator across the toolbar, and takes its own orientation', async () => {
    const { container } = render(() => (
      <Toolbar.Root orientation="vertical">
        <Toolbar.Separator />
        <Toolbar.Separator orientation="vertical" />
      </Toolbar.Root>
    ))
    await settle()
    const [a, b] = [...container.querySelectorAll('[role="separator"]')]
    expect(a.getAttribute('aria-orientation')).toBe('horizontal')
    expect(b.getAttribute('aria-orientation')).toBe('vertical')
  })

  it('throws for a part outside a root', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(() => <Toolbar.Button />)).toThrow(/ToolbarRootContext is missing/)
    spy.mockRestore()
  })

  it('shares its tab stop with a Toggle rendered by a button, and a Menu trigger', async () => {
    const { container } = render(() => (
      <Toolbar.Root>
        <Toolbar.Button render={(props) => <Toggle {...(props as object)} value="x" />} />
        <Menu.Root>
          <Toolbar.Button render={(props) => <Menu.Trigger {...(props as object)} />} />
        </Menu.Root>
        <Toolbar.Button />
      </Toolbar.Root>
    ))
    await settle()
    const list = items(container)
    expect(stops(list)).toEqual(['0', '-1', '-1'])
    list[0].focus()
    await key(list[0], 'ArrowRight')
    expect(document.activeElement).toBe(list[1])
    await key(list[1], 'ArrowRight')
    expect(document.activeElement).toBe(list[2])
  })

  it('moves focus through the toggles of a ToggleGroup inside it', async () => {
    const { container } = render(() => (
      <Toolbar.Root>
        <Toolbar.Button />
        <ToggleGroup>
          <Toggle value="a" />
          <Toggle value="b" />
        </ToggleGroup>
      </Toolbar.Root>
    ))
    await settle()
    const list = items(container)
    expect(stops(list)).toEqual(['0', '-1', '-1'])
    list[0].focus()
    await key(list[0], 'ArrowRight')
    await key(list[1], 'ArrowRight')
    expect(document.activeElement).toBe(list[2])
    expect(stops(list)).toEqual(['-1', '-1', '0'])
  })

  it('takes items in and out of the order as they mount', async () => {
    const [show, setShow] = createSignal(true)
    const { container } = render(() => (
      <Toolbar.Root>
        {show() ? <Toolbar.Button /> : null}
        <Toolbar.Button />
      </Toolbar.Root>
    ))
    await settle()
    expect(stops(items(container))).toEqual(['0', '-1'])
    setShow(false)
    await settle()
    expect(stops(items(container))).toEqual(['0'])
  })
})
