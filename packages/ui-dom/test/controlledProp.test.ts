import { afterEach, describe, expect, it, vi } from 'vitest'
import { Store } from '@hamur/ui-core'
import { syncControlledProp } from '../src/popups/controlledProp'

interface State {
  openProp: boolean | undefined
  triggerIdProp: string | null | undefined
}

function createStore(state: Partial<State> = {}) {
  return new Store<State>({ openProp: undefined, triggerIdProp: undefined, ...state })
}

const switchMessage = (key: string, fromControlled: boolean) =>
  `A component is changing the ${fromControlled ? '' : 'un'}controlled state of ${key} to be ${
    fromControlled ? 'un' : ''
  }controlled. Elements should not switch from uncontrolled to controlled (or vice versa).`

afterEach(() => {
  vi.restoreAllMocks()
})

describe('syncControlledProp', () => {
  it('writes a controlled value that differs from the store', () => {
    const store = createStore({ openProp: false })
    const listener = vi.fn()
    store.subscribe(listener)

    syncControlledProp(store, 'openProp', false)
    expect(listener).not.toHaveBeenCalled()

    syncControlledProp(store, 'openProp', true)
    expect(store.state.openProp).toBe(true)
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('leaves the store alone while the prop is undefined', () => {
    const store = createStore({ openProp: true })
    const listener = vi.fn()
    store.subscribe(listener)
    vi.spyOn(console, 'error').mockImplementation(() => {})

    syncControlledProp(store, 'openProp', undefined)
    expect(store.state.openProp).toBe(true)
    expect(listener).not.toHaveBeenCalled()
  })

  it('follows a prop that turns from controlled to undefined and back', () => {
    const store = createStore()
    vi.spyOn(console, 'error').mockImplementation(() => {})

    syncControlledProp(store, 'openProp', true)
    expect(store.state.openProp).toBe(true)
    syncControlledProp(store, 'openProp', undefined)
    expect(store.state.openProp).toBe(true)
    syncControlledProp(store, 'openProp', false)
    expect(store.state.openProp).toBe(false)
  })

  it('follows a prop that turns defined after the first sync', () => {
    const store = createStore()
    vi.spyOn(console, 'error').mockImplementation(() => {})

    syncControlledProp(store, 'triggerIdProp', undefined)
    expect(store.state.triggerIdProp).toBe(undefined)
    syncControlledProp(store, 'triggerIdProp', 'a')
    expect(store.state.triggerIdProp).toBe('a')
    syncControlledProp(store, 'triggerIdProp', null)
    expect(store.state.triggerIdProp).toBe(null)
  })

  it('warns once when a controlled prop turns uncontrolled', () => {
    const store = createStore()
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})

    syncControlledProp(store, 'openProp', true)
    syncControlledProp(store, 'openProp', true)
    expect(error).not.toHaveBeenCalled()

    syncControlledProp(store, 'openProp', undefined)
    syncControlledProp(store, 'openProp', undefined)
    expect(error).toHaveBeenCalledTimes(1)
    expect(error).toHaveBeenCalledWith(switchMessage('openProp', true))
  })

  it('warns once when an uncontrolled prop turns controlled', () => {
    const store = createStore()
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})

    syncControlledProp(store, 'triggerIdProp', undefined)
    expect(error).not.toHaveBeenCalled()

    syncControlledProp(store, 'triggerIdProp', 'a')
    syncControlledProp(store, 'triggerIdProp', 'b')
    expect(error).toHaveBeenCalledTimes(1)
    expect(error).toHaveBeenCalledWith(switchMessage('triggerIdProp', false))
  })

  it('warns again on each switch away from the first mode, not on the switch back', () => {
    const store = createStore()
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})

    syncControlledProp(store, 'openProp', true)
    syncControlledProp(store, 'openProp', undefined)
    expect(error).toHaveBeenCalledTimes(1)
    syncControlledProp(store, 'openProp', false)
    expect(error).toHaveBeenCalledTimes(1)
    syncControlledProp(store, 'openProp', undefined)
    expect(error).toHaveBeenCalledTimes(2)
  })

  it('takes the mode per store and per key', () => {
    const first = createStore()
    const second = createStore()
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})

    syncControlledProp(first, 'openProp', true)
    syncControlledProp(first, 'triggerIdProp', undefined)
    syncControlledProp(second, 'openProp', undefined)
    expect(error).not.toHaveBeenCalled()

    syncControlledProp(first, 'triggerIdProp', 'a')
    expect(error).toHaveBeenCalledTimes(1)
    expect(error).toHaveBeenLastCalledWith(switchMessage('triggerIdProp', false))
  })
})
