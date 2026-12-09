import { createContext, createSignal, flush, useContext } from 'solid-js'
import type { ParentProps } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { takeDiagnostics } from '../diagnostics'

// BN-195 question 10: a null default plus an adapter check, and a getter object as the value.

interface SwitchRootContext {
  readonly checked: boolean
}

// Upstream's text for a part outside its root.
const MISSING =
  'Base UI: SwitchRootContext is missing. Switch parts must be placed within <Switch.Root>.'

const SwitchContext = createContext<SwitchRootContext | null>(null)

function useSwitchRootContext() {
  const context = useContext(SwitchContext)
  if (context === null) {
    throw new Error(MISSING)
  }
  return context
}

describe('context', () => {
  it('returns the null default outside a provider, so the adapter check can throw upstream’s text', () => {
    let seen: unknown = 'unset'
    render(() => {
      seen = useContext(SwitchContext)
      return <i />
    })
    expect(seen).toBeNull()

    expect(() => render(() => <Thumb />)).toThrow(MISSING)
  })

  it('throws Solid’s own error for a context created without a default', () => {
    const Bare = createContext<SwitchRootContext>()
    let thrown: unknown
    render(() => {
      try {
        useContext(Bare)
      } catch (error) {
        thrown = error
      }
      return <i />
    })
    expect(thrown).toBeInstanceOf(Error)
    expect((thrown as Error).message).not.toBe(MISSING)
    expect((thrown as Error).constructor.name).toBe('ContextNotFoundError')
    expect((thrown as Error).message).toContain('no provider above this read')
  })

  function Thumb() {
    const context = useSwitchRootContext()
    return <span>{String(context.checked)}</span>
  }

  it('keeps a getter object reactive without replacing it, passed as a variable', () => {
    const [checked, setChecked] = createSignal(false)
    const context: SwitchRootContext = {
      get checked() {
        return checked()
      },
    }
    const seen: SwitchRootContext[] = []
    function Spy() {
      seen.push(useSwitchRootContext())
      return <Thumb />
    }

    const view = render(() => (
      <SwitchContext value={context}>
        <Spy />
      </SwitchContext>
    ))
    expect(view.container.textContent).toBe('false')

    setChecked(true)
    flush()

    expect(view.container.textContent).toBe('true')
    expect(seen).toEqual([context])
    expect(seen[0]).toBe(context)
  })

  it('keeps a getter object reactive when it is written inline in the JSX', () => {
    const [checked, setChecked] = createSignal(false)
    const seen: SwitchRootContext[] = []
    function Root(props: ParentProps) {
      return (
        <SwitchContext
          value={{
            get checked() {
              return checked()
            },
          }}
        >
          {props.children}
        </SwitchContext>
      )
    }
    function Spy() {
      seen.push(useSwitchRootContext())
      return <Thumb />
    }

    const view = render(() => (
      <Root>
        <Spy />
      </Root>
    ))
    setChecked(true)
    flush()

    expect(view.container.textContent).toBe('true')
    expect(seen).toHaveLength(1)
  })

  it('does not update a consumer that read the context once when the provider replaces the object', () => {
    const [value, setValue] = createSignal<SwitchRootContext>({ checked: false })
    const view = render(() => (
      <SwitchContext value={value()}>
        <Thumb />
      </SwitchContext>
    ))
    expect(view.container.textContent).toBe('false')

    setValue({ checked: true })
    flush()

    // The part body ran once and kept the first object, which is why one object of getters is made per root.
    expect(view.container.textContent).toBe('false')
    // Solid says so in dev: the `value` of a provider is read once.
    expect(takeDiagnostics().map((event) => event.code)).toEqual(['STRICT_READ_UNTRACKED'])
  })
})
