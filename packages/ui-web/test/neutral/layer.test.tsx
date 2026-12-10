/**
 * The neutral layer on the web package: neutral JSX (what upstream's test files compile to here)
 * rendered as DOM nodes through `behavior-tests/src/neutral/web-adapter.ts`, with the conformance
 * primitive's elements (`fixtures/Fixture.ts`) standing in for a part until the waves land.
 */
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@mui/internal-test-utils'
import { act as adapterAct } from '@hamur/ui-behavior-tests/adapter'
import { createRenderer } from '#test-utils'
import { Fixture } from './fixtures/Fixture'

function Counter() {
  const [count, setCount] = React.useState(0)
  return (
    <button type="button" onClick={() => setCount((value) => value + 1)}>
      {count}
    </button>
  )
}

function Derived() {
  const [count, setCount] = React.useState(0)
  const [derived, setDerived] = React.useState(0)
  React.useEffect(() => {
    setDerived(count * 10)
  }, [count])
  return (
    <button type="button" onClick={() => setCount((value) => value + 1)}>
      {derived}
    </button>
  )
}

describe('neutral layer on web', () => {
  const { render } = createRenderer()

  it('renders native elements with their attributes, class, style and events', async () => {
    const onClick = vi.fn()
    await render(
      <button
        type="button"
        className="a b"
        id="x"
        aria-pressed={false}
        data-on
        disabled={false}
        style={{ width: 10, opacity: 0.5, '--tone': 'red' }}
        onClick={onClick}
      >
        label
      </button>,
    )
    const button = screen.getByRole('button')
    expect(button.getAttribute('class')).toBe('a b')
    expect(button.getAttribute('aria-pressed')).toBe('false')
    expect(button.getAttribute('data-on')).toBe('true')
    expect(button.hasAttribute('disabled')).toBe(false)
    expect(button.style.width).toBe('10px')
    expect(button.style.opacity).toBe('0.5')
    expect(button.style.getPropertyValue('--tone')).toBe('red')
    await fireEvent.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('re-renders a function component of the test file on a state change', async () => {
    await render(<Counter />)
    const button = screen.getByRole('button')
    expect(button.textContent).toBe('0')
    await fireEvent.click(button)
    expect(screen.getByRole('button')).toBe(button)
    expect(button.textContent).toBe('1')
  })

  it('runs an effect that sets state after the render', async () => {
    await render(<Derived />)
    const button = screen.getByRole('button')
    await fireEvent.click(button)
    await adapterAct(() => {})
    expect(button.textContent).toBe('10')
  })

  it('updates the same elements on setProps and removes what the new tree drops', async () => {
    const { container, setProps } = await render(
      <ul>
        <li key="a">a</li>
        <li key="b">b</li>
      </ul>,
    )
    const first = container.querySelector('li')
    await setProps({ children: [<li key="b">b</li>, <li key="a">a2</li>] })
    const items = container.querySelectorAll('li')
    expect([...items].map((item) => item.textContent)).toEqual(['b', 'a2'])
    expect(items[1]).toBe(first)
  })

  it('calls a ref with the element and clears it on unmount', async () => {
    const ref = React.createRef<HTMLSpanElement>()
    const { unmount } = await render(<span ref={ref} />)
    expect(ref.current?.tagName).toBe('SPAN')
    unmount()
    expect(ref.current).toBe(null)
  })

  describe('a part of the package', () => {
    it('renders the custom element, writes its options and hears its change event', async () => {
      const onCheckedChange = vi.fn()
      const { container } = await render(
        <Fixture.Root defaultChecked data-testid="root" onCheckedChange={onCheckedChange}>
          <Fixture.Item data-testid="item" />
        </Fixture.Root>,
      )
      const root = container.querySelector('[role="switch"]') as HTMLElement
      expect(root.tagName).toBe('NEUTRAL-CONFORMANCE')
      expect(root.getAttribute('aria-checked')).toBe('true')
      expect(screen.getByTestId('item').getAttribute('data-slot')).toBe('conformance-item')
      await fireEvent.click(root)
      expect(onCheckedChange).toHaveBeenCalledTimes(1)
      expect(onCheckedChange.mock.calls[0][0]).toBe(false)
      expect(root.getAttribute('aria-checked')).toBe('false')
    })

    it('writes a changed option to the element on setProps', async () => {
      const { container, setProps } = await render(<Fixture.Root checked={false} />)
      const root = container.querySelector('[role="switch"]') as HTMLElement
      expect(root.getAttribute('aria-checked')).toBe('false')
      await setProps({ children: undefined, checked: true })
      expect(root.getAttribute('aria-checked')).toBe('true')
    })

    it('throws for `render`, which an element has no spelling for', async () => {
      await expect(render(<Fixture.Root render={<em />} />)).rejects.toThrow(/no `render` prop/)
    })
  })
})
