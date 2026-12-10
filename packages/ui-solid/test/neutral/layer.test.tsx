/**
 * The neutral layer on Solid: neutral JSX (what upstream's test files compile to here) rendered
 * through `adapter.tsx`, with a hand-made Solid component (`fixtures/Pressable.tsx`) standing in
 * for a part until the ports land.
 */
import * as React from 'react'
import { fireEvent, screen } from '@mui/internal-test-utils'
import { act as adapterAct } from '@hamur/ui-behavior-tests/adapter'
import { createRenderer } from '#test-utils'
// Upstream's internals with no Solid counterpart resolve to the stub (see `vitest.neutral.mts`).
import { MenuGroupContext } from '../../../../tests/ui-upstream/react/src/menu/group/MenuGroupContext'
import { Pressable } from './fixtures/Pressable'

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

function Toggle() {
  const [on, setOn] = React.useState(false)
  return (
    <button type="button" aria-pressed={on} onClick={() => setOn(!on)}>
      toggle
    </button>
  )
}

function Controlled(props: { follow: boolean }) {
  const [pressed, setPressed] = React.useState(false)
  return (
    <Pressable.Root
      pressed={pressed}
      onPressedChange={(next: boolean) => {
        if (props.follow) {
          setPressed(next)
        }
      }}
    >
      press
    </Pressable.Root>
  )
}

describe('neutral layer on Solid', () => {
  const { render } = createRenderer()

  describe('intrinsic elements', () => {
    it('renders props, attributes, styles and text', async () => {
      await render(
        <div
          className="box"
          data-flag
          aria-hidden={false}
          style={{ marginTop: 4, opacity: 0.5 }}
          id="root"
        >
          <label htmlFor="field">Label</label>
          {'text '}
          {3}
          {null}
          {false}
        </div>,
      )
      const root = document.getElementById('root')!

      expect(root).toHaveAttribute('class', 'box')
      expect(root).toHaveAttribute('data-flag', 'true')
      expect(root).toHaveAttribute('aria-hidden', 'false')
      expect(root.style.marginTop).toBe('4px')
      expect(root.style.opacity).toBe('0.5')
      expect(screen.getByText('Label')).toHaveAttribute('for', 'field')
      expect(root.textContent).toBe('Labeltext 3')
    })

    it('calls an event handler and renders the state it sets', async () => {
      await render(<Counter />)
      const button = screen.getByRole('button')
      expect(button).toHaveTextContent('0')

      await fireEvent.click(button)

      expect(button).toHaveTextContent('1')
    })

    it('has rendered an update and the effects it caused by the time act resolves', async () => {
      await render(<Derived />)
      const button = screen.getByRole('button')
      expect(button).toHaveTextContent('0')

      // Solid flushes on its own in a microtask, which would hide an `act` that does not flush, so
      // that microtask never runs here; a native click, not `fireEvent`, which flushes too.
      vi.useFakeTimers({ toFake: ['queueMicrotask'] })
      try {
        await adapterAct(() => button.click())
        expect(button).toHaveTextContent('10')
      } finally {
        vi.useRealTimers()
      }
    })

    it('updates the DOM by the time a user-event call resolves', async () => {
      const { user } = await render(<Toggle />)
      const button = screen.getByRole('button')
      expect(button).toHaveAttribute('aria-pressed', 'false')

      await user.click(button)

      expect(button).toHaveAttribute('aria-pressed', 'true')
    })

    it('maps onChange of a text input to every input', async () => {
      const handleChange = vi.fn()
      await render(<input type="text" onChange={handleChange} />)

      await fireEvent.change(screen.getByRole('textbox'), { target: { value: 'a' } })

      expect(handleChange).toHaveBeenCalled()
      expect(handleChange.mock.calls[0][0].type).toBe('input')
    })

    it('sets ref objects and calls ref callbacks with the element', async () => {
      const ref = React.createRef<HTMLDivElement>()
      const callback = vi.fn()
      await render(
        <div>
          <span ref={ref} data-testid="object" />
          <span ref={callback} data-testid="callback" />
        </div>,
      )

      expect(ref.current).toBe(screen.getByTestId('object'))
      expect(callback).toHaveBeenCalledWith(screen.getByTestId('callback'))
    })
  })

  describe('rerender and setProps', () => {
    it('updates an element in place on rerender', async () => {
      const { rerender } = await render(<div data-testid="box" title="a" />)
      const box = screen.getByTestId('box')

      await rerender(<div data-testid="box" title="b" />)

      expect(screen.getByTestId('box')).toBe(box)
      expect(box).toHaveAttribute('title', 'b')
    })

    it('mounts a new element when the type at a position changes', async () => {
      const { rerender } = await render(<div data-testid="box" />)
      const box = screen.getByTestId('box')

      await rerender(<span data-testid="box" />)

      expect(screen.getByTestId('box')).not.toBe(box)
      expect(screen.getByTestId('box').tagName).toBe('SPAN')
    })

    it('keeps a component instance and its state across a rerender', async () => {
      const { rerender } = await render(<Pressable.Root title="a">press</Pressable.Root>)
      const button = screen.getByRole('button')
      await fireEvent.click(button)
      expect(button).toHaveAttribute('aria-pressed', 'true')

      await rerender(<Pressable.Root data-testid="root">press</Pressable.Root>)

      expect(screen.getByRole('button')).toBe(button)
      expect(button).toHaveAttribute('aria-pressed', 'true')
      expect(button).toHaveAttribute('data-testid', 'root')
    })

    it('writes new props to a mounted component with setProps', async () => {
      const { setProps } = await render(<Pressable.Root pressed={false}>press</Pressable.Root>)
      const button = screen.getByRole('button')
      expect(button).toHaveAttribute('aria-pressed', 'false')

      await setProps({ pressed: true })

      expect(screen.getByRole('button')).toBe(button)
      expect(button).toHaveAttribute('aria-pressed', 'true')
    })

    it('keeps keyed children when they reorder', async () => {
      const { rerender } = await render(
        <ul>
          <li key="a">a</li>
          <li key="b">b</li>
        </ul>,
      )
      const [a, b] = screen.getAllByRole('listitem')

      await rerender(
        <ul>
          <li key="b">b</li>
          <li key="a">a</li>
        </ul>,
      )

      const items = screen.getAllByRole('listitem')
      expect(items[0]).toBe(b)
      expect(items[1]).toBe(a)
    })
  })

  describe('unmount', () => {
    it('removes the tree and runs the effect cleanups', async () => {
      const cleanup = vi.fn()
      function Effect() {
        React.useEffect(() => cleanup, [])
        return <p>mounted</p>
      }
      const { unmount } = await render(<Effect />)
      expect(screen.getByText('mounted')).toBeInTheDocument()

      unmount()

      expect(screen.queryByText('mounted')).toBe(null)
      expect(cleanup).toHaveBeenCalledTimes(1)
    })
  })

  describe('hooks', () => {
    it('runs effects once the DOM is in place, a child before its parent', async () => {
      const log: string[] = []
      function Child() {
        React.useEffect(() => {
          log.push(`child ${document.getElementById('child') !== null}`)
        }, [])
        return <span id="child" />
      }
      function Parent() {
        React.useEffect(() => {
          log.push('parent')
        }, [])
        return (
          <div>
            <Child />
          </div>
        )
      }

      await render(<Parent />)

      expect(log).toEqual(['child true', 'parent'])
    })

    it('runs an effect again when its dependency changes', async () => {
      const seen: number[] = []
      function Watcher() {
        const [count, setCount] = React.useState(0)
        React.useEffect(() => {
          seen.push(count)
        }, [count])
        return (
          <button type="button" onClick={() => setCount(count + 1)}>
            inc
          </button>
        )
      }
      await render(<Watcher />)
      expect(seen).toEqual([0])

      await fireEvent.click(screen.getByRole('button'))

      expect(seen).toEqual([0, 1])
    })
  })

  describe('a Solid component', () => {
    it('renders its element with the internal and the user ref', async () => {
      const ref = React.createRef<HTMLButtonElement>()
      await render(<Pressable.Root ref={ref}>press</Pressable.Root>)
      const button = screen.getByRole('button')

      expect(ref.current).toBe(button)
      expect(button).toHaveAttribute('data-internal-ref')
    })

    it('calls its own handler after the user handler, and toggles when uncontrolled', async () => {
      const calls: string[] = []
      await render(
        <Pressable.Root
          onClick={() => calls.push('click')}
          onPressedChange={(pressed: boolean) => calls.push(`change ${pressed}`)}
        >
          press
        </Pressable.Root>,
      )
      const button = screen.getByRole('button')

      await fireEvent.click(button)

      expect(calls).toEqual(['click', 'change true'])
      expect(button).toHaveAttribute('aria-pressed', 'true')
      expect(button).toHaveAttribute('data-pressed', '')
    })

    it('stays as given when controlled, and follows the state a test component holds', async () => {
      const { rerender } = await render(<Controlled follow={false} />)
      const button = screen.getByRole('button')

      await fireEvent.click(button)
      expect(button).toHaveAttribute('aria-pressed', 'false')

      await rerender(<Controlled follow />)
      await fireEvent.click(button)
      expect(button).toHaveAttribute('aria-pressed', 'true')
    })

    it('takes className as a function of its state', async () => {
      await render(
        <Pressable.Root className={(state: { pressed: boolean }) => (state.pressed ? 'on' : 'off')}>
          press
        </Pressable.Root>,
      )
      const button = screen.getByRole('button')
      expect(button).toHaveClass('off')

      await fireEvent.click(button)

      expect(button).toHaveClass('on')
    })

    it('calls a function child with its state and renders what it returns', async () => {
      await render(
        <Pressable.Root>
          {(state: { pressed: boolean }) => <b>{state.pressed ? 'on' : 'off'}</b>}
        </Pressable.Root>,
      )
      const button = screen.getByRole('button')
      expect(button).toHaveTextContent('off')

      await fireEvent.click(button)

      expect(button).toHaveTextContent('on')
    })

    it('gives children its context, also inside an intrinsic element', async () => {
      await render(
        <Pressable.Root>
          <em>
            <Pressable.Indicator />
          </em>
        </Pressable.Root>,
      )
      const indicator = document.querySelector('[data-indicator]')!
      expect(indicator).toHaveAttribute('data-indicator', 'off')

      await fireEvent.click(screen.getByRole('button'))

      expect(document.querySelector('[data-indicator]')).toBe(indicator)
      expect(indicator).toHaveAttribute('data-indicator', 'on')
    })

    it('renders a render function with the props and the live state, keeping the children', async () => {
      await render(
        <Pressable.Root
          render={(props: Record<string, any>, state: { pressed: boolean }) => (
            <a {...props} href="#x" data-state={state.pressed ? 'on' : 'off'} />
          )}
        >
          <i>press</i>
        </Pressable.Root>,
      )
      const label = screen.getByText('press')
      const link = label.parentElement!
      expect(link.tagName).toBe('A')
      expect(link).toHaveAttribute('data-internal-ref')
      expect(link).toHaveAttribute('data-state', 'off')

      await fireEvent.click(link)

      expect(screen.getByText('press')).toBe(label)
      expect(label.parentElement).toBe(link)
      expect(link).toHaveAttribute('data-state', 'on')
      expect(link).toHaveAttribute('aria-pressed', 'true')
    })

    it('renders a render element with its own props merged with the part’s', async () => {
      const ref = React.createRef<HTMLSpanElement>()
      await render(
        <Pressable.Root className="part" render={<span className="own" ref={ref} />}>
          press
        </Pressable.Root>,
      )
      const span = screen.getByText('press')

      expect(span.tagName).toBe('SPAN')
      expect(span).toHaveClass('part')
      expect(span).toHaveClass('own')
      expect(ref.current).toBe(span)

      await fireEvent.click(span)

      expect(span).toHaveAttribute('aria-pressed', 'true')
    })
  })

  describe('portal', () => {
    it('mounts its content in the body, and a click there reaches the logical parent', async () => {
      const handleClick = vi.fn()
      const { container, unmount } = await render(
        <div onClick={handleClick}>
          <Pressable.Portal>
            <button type="button">inside</button>
          </Pressable.Portal>
        </div>,
      )
      const button = screen.getByRole('button')
      expect(container.contains(button)).toBe(false)
      expect(document.body.contains(button)).toBe(true)

      await fireEvent.click(button)
      expect(handleClick).toHaveBeenCalledTimes(1)

      unmount()
      expect(document.body.contains(button)).toBe(false)
    })
  })

  describe('routing', () => {
    it('resolves a component without a Solid port to the stub, which fails where it renders', async () => {
      await expect(render(<MenuGroupContext.Provider value={null} />)).rejects.toThrow(
        'MenuGroupContext.Provider has no port for this adapter',
      )
    })
  })
})
