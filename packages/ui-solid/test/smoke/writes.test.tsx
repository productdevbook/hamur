import {
  createEffect,
  createMemo,
  createSignal,
  flush,
  getOwner,
  onCleanup,
  onSettled,
} from 'solid-js'
import type { Component } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { Store } from '@hamur/ui-core'
import { takeDiagnostics } from '../diagnostics'

// BN-195 question 1: where may a signal write happen without `ownedWrite`?

describe('signal writes', () => {
  interface Source {
    name: string
    Probe: Component<{ write: () => void; children: unknown }>
  }

  const sources: Source[] = [
    {
      name: 'an effect apply',
      Probe(props) {
        createEffect(
          () => 1,
          () => {
            props.write()
          },
        )
        return <i>{props.children as string}</i>
      },
    },
    {
      name: 'a ref callback',
      Probe(props) {
        return (
          <i
            ref={() => {
              props.write()
            }}
          >
            {props.children as string}
          </i>
        )
      },
    },
    {
      name: 'onSettled',
      Probe(props) {
        onSettled(() => {
          props.write()
        })
        return <i>{props.children as string}</i>
      },
    },
  ]

  it.each(sources)(
    'allows a signal write and a core store listener write from $name without ownedWrite',
    ({ Probe }) => {
      const [direct, setDirect] = createSignal(0)
      const [viaStore, setViaStore] = createSignal(0)
      const store = new Store({ value: 0 })
      store.subscribe((state) => setViaStore(state.value))

      const view = render(() => (
        <Probe
          write={() => {
            setDirect(1)
            store.set('value', 2)
          }}
        >
          {direct()}|{viaStore()}
        </Probe>
      ))
      flush()

      expect(view.container.textContent).toBe('1|2')
      // `test/setup.ts` fails the test if any of these logged a dev diagnostic.
      expect(takeDiagnostics()).toEqual([])
    },
  )

  it('runs a ref callback under an owner that forbids onCleanup', () => {
    let owner: unknown = null
    render(() => (
      <i
        ref={() => {
          owner = getOwner()
          try {
            onCleanup(() => {})
          } catch {
            // the diagnostic is the finding
          }
        }}
      />
    ))
    expect(owner).not.toBeNull()
    expect(takeDiagnostics().map((event) => event.code)).toContain('CLEANUP_IN_FORBIDDEN_SCOPE')
  })

  it('throws REACTIVE_WRITE_IN_OWNED_SCOPE when a store listener is fired from a memo', () => {
    const [viaStore, setViaStore] = createSignal(0)
    const store = new Store({ value: 0 })
    store.subscribe((state) => setViaStore(state.value))
    let thrown: unknown

    render(() => {
      const memo = createMemo(() => {
        try {
          store.set('value', 3)
        } catch (error) {
          thrown = error
        }
        return 1
      })
      return <i>{memo()}</i>
    })
    flush()

    expect(String(thrown)).toContain('[REACTIVE_WRITE_IN_OWNED_SCOPE]')
    expect(store.state.value).toBe(3)
    expect(viaStore()).toBe(0)
    expect(takeDiagnostics().map((event) => event.code)).toEqual(['REACTIVE_WRITE_IN_OWNED_SCOPE'])
  })

  it('throws REACTIVE_WRITE_IN_OWNED_SCOPE when a store listener is fired from an effect compute', () => {
    const store = new Store({ value: 0 })
    const [, setViaStore] = createSignal(0)
    store.subscribe((state) => setViaStore(state.value))
    let thrown: unknown

    render(() => {
      createEffect(
        () => {
          try {
            store.set('value', 4)
          } catch (error) {
            thrown = error
          }
          return 1
        },
        () => {},
      )
      return <i />
    })
    flush()

    expect(String(thrown)).toContain('[REACTIVE_WRITE_IN_OWNED_SCOPE]')
    expect(takeDiagnostics().map((event) => event.code)).toEqual(['REACTIVE_WRITE_IN_OWNED_SCOPE'])
  })
})
