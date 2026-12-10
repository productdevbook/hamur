import { createEffect, createSignal, flush } from 'solid-js'
import { fireEvent, render } from '@solidjs/testing-library'
import { takeDiagnostics } from '../diagnostics'

// BN-195 question 3: when does the DOM catch up with a signal written by a delegated handler?

describe('delegated click handler', () => {
  function Counter(props: { log?: string[] }) {
    const [count, setCount] = createSignal(0)
    return (
      <button
        onClick={() => {
          setCount(count() + 1)
          props.log?.push(`read after write: ${count()}`)
        }}
      >
        {count()}
      </button>
    )
  }

  it('leaves the DOM unchanged when fireEvent.click returns, and updates it on flush()', () => {
    const log: string[] = []
    const view = render(() => <Counter log={log} />)
    const button = view.container.querySelector('button')!

    fireEvent.click(button)

    expect(button.textContent).toBe('0')
    // The signal lags too: a read after a write in the same tick returns the old value.
    expect(log).toEqual(['read after write: 0'])
    flush()
    expect(button.textContent).toBe('1')
  })

  it('updates the DOM on its own in a microtask', async () => {
    const view = render(() => <Counter />)
    const button = view.container.querySelector('button')!

    fireEvent.click(button)
    expect(button.textContent).toBe('0')
    await Promise.resolve()

    expect(button.textContent).toBe('1')
  })

  it('has run the effect applies a click caused once flush() returns', () => {
    const seen: string[] = []
    function Observed() {
      const [open, setOpen] = createSignal(false)
      let button: HTMLButtonElement | undefined
      createEffect(open, (value) => {
        seen.push(`${value}: ${button?.textContent}`)
      })
      return (
        <button
          ref={(element) => {
            button = element
          }}
          onClick={() => setOpen(true)}
        >
          {open() ? 'open' : 'closed'}
        </button>
      )
    }
    const view = render(() => <Observed />)
    seen.length = 0

    fireEvent.click(view.container.querySelector('button')!)
    expect(seen).toEqual([])
    flush()

    expect(seen).toEqual(['true: open'])
  })

  it('allows flush() inside the handler, and focus lands in the new element at once', () => {
    function Disclosure() {
      const [open, setOpen] = createSignal(false)
      let popup: HTMLInputElement | undefined
      return (
        <div>
          <button
            onClick={() => {
              setOpen(true)
              flush()
              popup?.focus()
            }}
          >
            trigger
          </button>
          {open() ? (
            <input
              ref={(element) => {
                popup = element
              }}
            />
          ) : null}
        </div>
      )
    }
    const view = render(() => <Disclosure />)
    expect(view.container.querySelector('input')).toBeNull()

    fireEvent.click(view.container.querySelector('button')!)

    const input = view.container.querySelector('input')!
    expect(input).not.toBeNull()
    expect(document.activeElement).toBe(input)
    // `test/setup.ts` fails the test if flushing in the handler logged a diagnostic.
    expect(takeDiagnostics()).toEqual([])
  })

  it('reports FLUSH_IN_EFFECT_CALLBACK for flush() inside an effect apply', () => {
    const [value, setValue] = createSignal(0)
    render(() => {
      createEffect(value, () => {
        flush()
      })
      return <i />
    })
    setValue(1)
    flush()

    expect(takeDiagnostics().map((event) => event.code)).toContain('FLUSH_IN_EFFECT_CALLBACK')
  })
})
