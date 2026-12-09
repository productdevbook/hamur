import { Errored, createSignal, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import { vi } from 'vitest'
import { DirectionProvider } from '../src/direction-provider'
import { Splitter } from '../src/splitter'
import type { SplitterRootActions } from '../src/splitter'

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 10))
  flush()
}
const key = async (element: Element, name: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  await settle()
}
const q = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
const message = (node: () => JSX.Element) => {
  const { container, unmount } = render(() => (
    <Errored fallback={(error) => String((error() as Error).message)}>{node()}</Errored>
  ))
  flush()
  const text = container.textContent
  unmount()
  return text
}

function Two(props: {
  root?: Record<string, any>
  a?: Record<string, any>
  b?: Record<string, any>
  separator?: Record<string, any>
}) {
  return (
    <Splitter.Root data-testid="root" {...props.root}>
      <Splitter.Panel value="a" data-testid="a" {...props.a}>
        A
      </Splitter.Panel>
      <Splitter.Separator data-testid="sep" {...props.separator} />
      <Splitter.Panel value="b" data-testid="b" {...props.b}>
        B
      </Splitter.Panel>
    </Splitter.Root>
  )
}

describe('Splitter idioms', () => {
  it('renders a flex container with no role, panels and a separator in order', async () => {
    const { container } = render(() => <Two root={{ defaultValue: { a: 30, b: 70 } }} />)
    await settle()
    const root = q(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.hasAttribute('role')).toBe(false)
    expect(root.getAttribute('data-orientation')).toBe('horizontal')
    expect(root.style.display).toBe('flex')
    expect(root.style.flexDirection).toBe('row')
    expect([...root.children].map((child) => child.getAttribute('data-testid'))).toEqual([
      'a',
      'sep',
      'b',
    ])
  })

  it('gives each panel its size from defaultValue as flex style and state attributes', async () => {
    const { container } = render(() => <Two root={{ defaultValue: { a: 30, b: 70 } }} />)
    await settle()
    const a = q(container, 'a')
    const b = q(container, 'b')
    expect(a.style.flexGrow).toBe('30')
    expect(b.style.flexGrow).toBe('70')
    expect(a.getAttribute('data-orientation')).toBe('horizontal')
    expect(a.hasAttribute('data-collapsed')).toBe(false)
    expect(a.id).toBeTruthy()
    expect(a.id).not.toBe(b.id)
  })

  it('splits the share of the panels without a size evenly', async () => {
    const { container } = render(() => (
      <Splitter.Root>
        <Splitter.Panel value="a" defaultSize={50} data-testid="a" />
        <Splitter.Separator />
        <Splitter.Panel value="b" data-testid="b" />
        <Splitter.Separator />
        <Splitter.Panel value="c" data-testid="c" />
      </Splitter.Root>
    ))
    await settle()
    expect(q(container, 'a').style.flexGrow).toBe('50')
    expect(q(container, 'b').style.flexGrow).toBe('25')
    expect(q(container, 'c').style.flexGrow).toBe('25')
  })

  it('lays out vertically and names the separator across the axis', async () => {
    const { container } = render(() => (
      <Two root={{ orientation: 'vertical', defaultValue: { a: 50, b: 50 } }} />
    ))
    await settle()
    const root = q(container, 'root')
    expect(root.style.flexDirection).toBe('column')
    expect(q(container, 'a').getAttribute('data-orientation')).toBe('vertical')
    const sep = q(container, 'sep')
    expect(sep.getAttribute('role')).toBe('separator')
    expect(sep.getAttribute('aria-orientation')).toBe('horizontal')
    expect(sep.getAttribute('data-orientation')).toBe('horizontal')
  })

  it('makes the separator a focusable widget with the primary panel values and aria-controls', async () => {
    const { container } = render(() => <Two root={{ defaultValue: { a: 30, b: 70 } }} />)
    await settle()
    const sep = q(container, 'sep')
    expect(sep.getAttribute('tabindex')).toBe('0')
    expect(sep.getAttribute('aria-valuenow')).toBe('30')
    expect(sep.getAttribute('aria-valuemin')).toBe('0')
    expect(sep.getAttribute('aria-valuemax')).toBe('100')
    expect(sep.getAttribute('aria-controls')).toBe(q(container, 'a').id)
    expect(sep.getAttribute('aria-valuetext')).toBeTruthy()
    expect(sep.style.touchAction).toBe('none')
  })

  it('names the separator after its primary panel, and prefers its own name', async () => {
    const { container } = render(() => (
      <>
        <Two a={{ 'aria-label': 'Sidebar' }} root={{ defaultValue: { a: 40, b: 60 } }} />
        <Splitter.Root defaultValue={{ c: 40, d: 60 }}>
          <Splitter.Panel value="c" aria-label="Left" />
          <Splitter.Separator data-testid="own" aria-label="Resize" />
          <Splitter.Panel value="d" />
        </Splitter.Root>
      </>
    ))
    await settle()
    expect(q(container, 'sep').getAttribute('aria-label')).toBe('Sidebar')
    expect(q(container, 'own').getAttribute('aria-label')).toBe('Resize')
  })

  it('takes the panel after the separator with primaryPanel after', async () => {
    const { container } = render(() => (
      <Two separator={{ primaryPanel: 'after' }} root={{ defaultValue: { a: 30, b: 70 } }} />
    ))
    await settle()
    const sep = q(container, 'sep')
    expect(sep.getAttribute('aria-valuenow')).toBe('70')
    expect(sep.getAttribute('aria-controls')).toBe(q(container, 'b').id)
  })

  it('resizes by key with onValueChange and onValueCommitted, and follows its own state', async () => {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const { container } = render(() => (
      <Two root={{ defaultValue: { a: 30, b: 70 }, onValueChange, onValueCommitted }} />
    ))
    await settle()
    const sep = q(container, 'sep')
    sep.focus()
    await key(sep, 'ArrowRight')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual({ a: 31, b: 69 })
    expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
    expect(onValueCommitted).toHaveBeenCalledTimes(1)
    expect(q(container, 'a').style.flexGrow).toBe('31')
    expect(sep.getAttribute('aria-valuenow')).toBe('31')
    await key(sep, 'ArrowRight', { shiftKey: true })
    expect(sep.getAttribute('aria-valuenow')).toBe('41')
    await key(sep, 'ArrowLeft')
    expect(sep.getAttribute('aria-valuenow')).toBe('40')
  })

  it('moves by step and largeStep, and by the vertical arrows in a vertical layout', async () => {
    const { container } = render(() => (
      <Two
        root={{ orientation: 'vertical', defaultValue: { a: 50, b: 50 }, step: 5, largeStep: 20 }}
      />
    ))
    await settle()
    const sep = q(container, 'sep')
    await key(sep, 'ArrowDown')
    expect(sep.getAttribute('aria-valuenow')).toBe('55')
    await key(sep, 'ArrowRight')
    expect(sep.getAttribute('aria-valuenow')).toBe('55')
    await key(sep, 'PageUp')
    expect(sep.getAttribute('aria-valuenow')).toBe('75')
  })

  it('flips the horizontal arrows in rtl', async () => {
    const { container } = render(() => (
      <DirectionProvider direction="rtl">
        <Two root={{ defaultValue: { a: 30, b: 70 } }} />
      </DirectionProvider>
    ))
    await settle()
    const sep = q(container, 'sep')
    await key(sep, 'ArrowLeft')
    expect(sep.getAttribute('aria-valuenow')).toBe('31')
  })

  it('does not move a disabled separator or a disabled splitter', async () => {
    const { container } = render(() => (
      <>
        <Two root={{ defaultValue: { a: 30, b: 70 } }} separator={{ disabled: true }} />
        <Splitter.Root disabled defaultValue={{ c: 30, d: 70 }} data-testid="off">
          <Splitter.Panel value="c" data-testid="c" />
          <Splitter.Separator data-testid="off-sep" />
          <Splitter.Panel value="d" />
        </Splitter.Root>
      </>
    ))
    await settle()
    const sep = q(container, 'sep')
    expect(sep.hasAttribute('data-disabled')).toBe(true)
    await key(sep, 'ArrowRight')
    expect(q(container, 'a').style.flexGrow).toBe('30')
    const off = q(container, 'off-sep')
    expect(q(container, 'off').hasAttribute('data-disabled')).toBe(true)
    expect(off.hasAttribute('data-disabled')).toBe(true)
    await key(off, 'ArrowRight')
    expect(q(container, 'c').style.flexGrow).toBe('30')
  })

  it('stops at minSize and maxSize and marks the separator data-at-min and data-at-max', async () => {
    const { container } = render(() => (
      <Two a={{ minSize: 20, maxSize: 40 }} root={{ defaultValue: { a: 39, b: 61 } }} />
    ))
    await settle()
    const sep = q(container, 'sep')
    await key(sep, 'ArrowRight')
    expect(sep.getAttribute('aria-valuenow')).toBe('40')
    expect(sep.hasAttribute('data-at-max')).toBe(true)
    expect(sep.hasAttribute('data-at-min')).toBe(false)
    await key(sep, 'ArrowRight')
    expect(sep.getAttribute('aria-valuenow')).toBe('40')
    await key(sep, 'Home')
    expect(sep.getAttribute('aria-valuenow')).toBe('20')
    expect(sep.hasAttribute('data-at-min')).toBe(true)
  })

  it('collapses a collapsible panel on the double-click of its separator', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => (
      <Two
        a={{ collapsible: true, minSize: 20 }}
        root={{ defaultValue: { a: 30, b: 70 }, onValueChange }}
      />
    ))
    await settle()
    const sep = q(container, 'sep')
    sep.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }))
    await settle()
    expect(q(container, 'a').hasAttribute('data-collapsed')).toBe(true)
    expect(q(container, 'a').hasAttribute('inert')).toBe(true)
    expect(onValueChange.mock.calls.at(-1)![0]).toEqual({ a: 0, b: 100 })
  })

  it('is controlled by value and reports without moving until the value changes', async () => {
    const [value, setValue] = createSignal({ a: 30, b: 70 })
    const onValueChange = vi.fn()
    const { container } = render(() => (
      <Two
        root={{
          get value() {
            return value()
          },
          onValueChange,
        }}
      />
    ))
    await settle()
    const sep = q(container, 'sep')
    await key(sep, 'ArrowRight')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(sep.getAttribute('aria-valuenow')).toBe('30')
    setValue({ a: 60, b: 40 })
    await settle()
    expect(sep.getAttribute('aria-valuenow')).toBe('60')
    expect(q(container, 'a').style.flexGrow).toBe('60')
  })

  it('keeps the layout when onValueChange cancels', async () => {
    const { container } = render(() => (
      <Two
        root={{
          defaultValue: { a: 30, b: 70 },
          onValueChange: (_: unknown, details: { cancel(): void }) => details.cancel(),
        }}
      />
    ))
    await settle()
    const sep = q(container, 'sep')
    await key(sep, 'ArrowRight')
    expect(sep.getAttribute('aria-valuenow')).toBe('30')
  })

  it('runs the imperative actions through actionsRef', async () => {
    const actions: { current: SplitterRootActions | null } = { current: null }
    const onValueChange = vi.fn()
    const { container } = render(() => (
      <Two
        a={{ collapsible: true, minSize: 20 }}
        root={{ defaultValue: { a: 30, b: 70 }, actionsRef: actions, onValueChange }}
      />
    ))
    await settle()
    expect(actions.current).not.toBeNull()
    actions.current!.resize('a', 50)
    await settle()
    expect(q(container, 'a').style.flexGrow).toBe('50')
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('imperative-action')
    actions.current!.collapse('a')
    await settle()
    expect(q(container, 'a').hasAttribute('data-collapsed')).toBe(true)
    actions.current!.expand('a')
    await settle()
    expect(q(container, 'a').hasAttribute('data-collapsed')).toBe(false)
    actions.current!.reset()
    await settle()
    expect(q(container, 'a').style.flexGrow).toBe('30')
  })

  it('takes render, ref, className, style and children as functions of the state', async () => {
    let rootRef: HTMLElement | null = null
    let panelRef: HTMLElement | null = null
    let separatorRef: HTMLElement | null = null
    const { container } = render(() => (
      <Splitter.Root
        data-testid="root"
        defaultValue={{ a: 30, b: 70 }}
        ref={(element) => (rootRef = element)}
        className={(state) => `r-${state.orientation}-${state.dragging}-${state.disabled}`}
        render={(props) => <section {...props} />}
      >
        <Splitter.Panel
          value="a"
          data-testid="a"
          ref={(element) => (panelRef = element)}
          className={(state) => `p-${state.size}-${state.collapsed}`}
          style={(state) => ({ '--s': String(state.size) })}
        >
          {(state: { size: number }) => `size ${state.size}`}
        </Splitter.Panel>
        <Splitter.Separator
          data-testid="sep"
          ref={(element) => (separatorRef = element)}
          className={(state) => `s-${state.orientation}-${state.atMin}-${state.atMax}`}
        />
        <Splitter.Panel value="b" />
      </Splitter.Root>
    ))
    await settle()
    const root = q(container, 'root')
    expect(root.tagName).toBe('SECTION')
    expect(rootRef).toBe(root)
    expect(root.className).toBe('r-horizontal-false-false')
    expect(panelRef).toBe(q(container, 'a'))
    expect(q(container, 'a').className).toBe('p-30-false')
    expect(q(container, 'a').style.getPropertyValue('--s')).toBe('30')
    expect(q(container, 'a').textContent).toBe('size 30')
    expect(separatorRef).toBe(q(container, 'sep'))
    expect(q(container, 'sep').className).toBe('s-vertical-false-false')
  })

  it('formats the value text with locale and getAriaValueText', async () => {
    const getAriaValueText = vi.fn((formatted: string, value: number) => `${formatted} (${value})`)
    const { container } = render(() => (
      <Two
        root={{ defaultValue: { a: 30, b: 70 }, locale: 'en-US' }}
        separator={{ getAriaValueText }}
      />
    ))
    await settle()
    expect(q(container, 'sep').getAttribute('aria-valuetext')).toBe('30% (30)')
  })

  it('adds a panel later and gives it a share of the layout', async () => {
    const [extra, setExtra] = createSignal(false)
    const { container } = render(() => (
      <Splitter.Root data-testid="root" defaultValue={{ a: 50, b: 50 }}>
        <Splitter.Panel value="a" data-testid="a" />
        <Splitter.Separator />
        <Splitter.Panel value="b" data-testid="b" />
        {extra() ? (
          <>
            <Splitter.Separator />
            <Splitter.Panel value="c" data-testid="c" />
          </>
        ) : null}
      </Splitter.Root>
    ))
    await settle()
    expect(container.querySelectorAll('[role="separator"]')).toHaveLength(1)
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    setExtra(true)
    await settle()
    expect(container.querySelectorAll('[role="separator"]')).toHaveLength(2)
    expect(q(container, 'c')).toBeTruthy()
    vi.restoreAllMocks()
  })

  it('forwards attributes and the author handlers of the separator', async () => {
    const onKeyDown = vi.fn()
    const onFocus = vi.fn()
    const { container } = render(() => (
      <Two
        root={{ defaultValue: { a: 30, b: 70 }, 'data-x': '1' }}
        separator={{ onKeyDown, onFocus, 'data-y': '2' }}
      />
    ))
    await settle()
    const sep = q(container, 'sep')
    expect(q(container, 'root').getAttribute('data-x')).toBe('1')
    expect(sep.getAttribute('data-y')).toBe('2')
    sep.focus()
    await key(sep, 'ArrowRight')
    expect(onFocus).toHaveBeenCalledTimes(1)
    expect(onKeyDown).toHaveBeenCalledTimes(1)
  })

  it('throws outside a Root with the missing context message', async () => {
    const expected =
      'Base UI: SplitterRootContext is missing. Splitter parts must be placed within <Splitter.Root>.'
    expect(message(() => <Splitter.Panel />)).toBe(expected)
    expect(message(() => <Splitter.Separator />)).toBe(expected)
  })
})
