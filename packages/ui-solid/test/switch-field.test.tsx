import { createSignal, flush, Show } from 'solid-js'
import { vi } from 'vitest'
import { render } from '@solidjs/testing-library'
import { Field } from '../src/field'
import { Switch } from '../src/switch'

const switchOf = (container: HTMLElement) => container.querySelector('[role="switch"]')!

describe('Switch in a Field: `aria-labelledby` through the `fieldLabel` reference', () => {
  it("names the Field label's generated id", () => {
    const { container } = render(() => (
      <Field.Root>
        <Field.Label>Notifications</Field.Label>
        <Switch.Root />
      </Field.Root>
    ))
    flush()
    const label = container.querySelector('label')!
    expect(label.id).not.toBe('')
    expect(switchOf(container).getAttribute('aria-labelledby')).toBe(label.id)
  })

  it("names the author's id on the Field label", () => {
    const { container } = render(() => (
      <Field.Root>
        <Field.Label id="author-label">Notifications</Field.Label>
        <Switch.Root />
      </Field.Root>
    ))
    flush()
    expect(switchOf(container).getAttribute('aria-labelledby')).toBe('author-label')
  })

  it('has no `aria-labelledby` in a Field without a label', () => {
    const { container } = render(() => (
      <Field.Root>
        <Switch.Root />
      </Field.Root>
    ))
    flush()
    expect(switchOf(container).hasAttribute('aria-labelledby')).toBe(false)
  })

  it('drops the reference when the label leaves', () => {
    const [shown, setShown] = createSignal(true)
    const { container } = render(() => (
      <Field.Root>
        <Show when={shown()}>
          <Field.Label id="author-label">Notifications</Field.Label>
        </Show>
        <Switch.Root />
      </Field.Root>
    ))
    flush()
    expect(switchOf(container).getAttribute('aria-labelledby')).toBe('author-label')
    setShown(false)
    flush()
    expect(switchOf(container).hasAttribute('aria-labelledby')).toBe(false)
  })
})

describe('Switch: Solid handler forms', () => {
  it('calls `onClick={[handler, data]}` as `handler(data, event)` and still toggles', () => {
    const handler = vi.fn()
    const { container } = render(() => <Switch.Root onClick={[handler, 'data']} />)
    flush()
    expect(switchOf(container).getAttribute('aria-checked')).toBe('false')
    ;(switchOf(container) as HTMLElement).click()
    flush()
    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler.mock.calls[0][0]).toBe('data')
    expect(handler.mock.calls[0][1]).toBeInstanceOf(MouseEvent)
    expect(switchOf(container).getAttribute('aria-checked')).toBe('true')
  })

  it('keeps the switch as it was when the tuple handler calls `preventBaseUIHandler()`', () => {
    const { container } = render(() => (
      <Switch.Root onClick={[(_: unknown, event: any) => event.preventBaseUIHandler(), 0]} />
    ))
    flush()
    ;(switchOf(container) as HTMLElement).click()
    flush()
    expect(switchOf(container).getAttribute('aria-checked')).toBe('false')
  })
})

describe.each([
  { by: 'its prop', disabled: true, field: false },
  { by: 'its Field', disabled: false, field: true },
  { by: 'neither', disabled: false, field: false },
])('Switch disabled by $by', ({ disabled, field }) => {
  const off = disabled || field
  it(`calls the press handlers ${off ? 'on none of' : 'on all of'} the events and toggles ${off ? 'never' : 'once'}`, () => {
    const handlers = {
      onClick: vi.fn(),
      onKeyDown: vi.fn(),
      onKeyUp: vi.fn(),
      onMouseDown: vi.fn(),
      onPointerDown: vi.fn(),
    }
    const onPointerUp = vi.fn()
    const onClickCapture = vi.fn()
    const { container } = render(() => (
      <Field.Root disabled={field}>
        <Switch.Root
          disabled={disabled}
          {...handlers}
          onPointerUp={onPointerUp}
          {...{ onClickCapture }}
        />
      </Field.Root>
    ))
    flush()
    const root = switchOf(container) as HTMLElement
    root.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    root.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
    root.dispatchEvent(new KeyboardEvent('keyup', { key: 'a', bubbles: true }))
    root.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
    root.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    flush()
    for (const handler of Object.values(handlers)) {
      expect(handler).toHaveBeenCalledTimes(off ? 0 : 1)
    }
    expect(onPointerUp).toHaveBeenCalledTimes(1)
    expect(onClickCapture).toHaveBeenCalledTimes(1)
    expect(root.getAttribute('aria-checked')).toBe(off ? 'false' : 'true')
  })
})
