import { afterEach, describe, expect, it, vi } from 'vitest'
import { createControllableState } from '../src/controllable-state'
import type { ReactiveHost } from '../src/controllable-state'

/**
 * A host without a framework: cells are plain values, `untrack` counts the untracked reads,
 * `schedule` queues until `flush()` and `destroy()` runs the cleanups.
 */
function createFakeHost() {
  const queue: Array<() => void> = []
  const cleanups: Array<() => void> = []
  const host: ReactiveHost & { flush(): void; destroy(): void; untracked: number } = {
    untracked: 0,
    untrack(fn) {
      host.untracked += 1
      return fn()
    },
    onCleanup(fn) {
      cleanups.push(fn)
    },
    schedule(fn) {
      queue.push(fn)
    },
    cell(initial) {
      let value = initial
      return {
        get: () => value,
        set: (next) => {
          value = next
        },
      }
    },
    flush() {
      queue.splice(0).forEach((fn) => fn())
    },
    destroy() {
      cleanups.splice(0).forEach((fn) => fn())
    },
  }
  return host
}

const fn = () => 'called'

const SWITCH_TO_CONTROLLED = [
  'Base UI: A component is changing the uncontrolled value state of $name to be controlled.',
  'Elements should not switch from uncontrolled to controlled (or vice versa).',
  'Decide between using a controlled or uncontrolled $name element for the lifetime of the component.',
  "The nature of the state is determined during the first render. It's considered controlled if the value is not `undefined`.",
  'More info: https://fb.me/react-controlled-components',
].join('\n')

function message(template: string, name: string) {
  return template.replaceAll('$name', name)
}

describe('createControllableState', () => {
  let errorSpy: ReturnType<typeof vi.spyOn>

  afterEach(() => {
    errorSpy?.mockRestore()
  })

  function spyOnError() {
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    return errorSpy
  }

  it('returns the prop while controlled and ignores set', () => {
    const host = createFakeHost()
    let prop: string | undefined = 'a'
    const state = createControllableState(host, {
      controlled: () => prop,
      default: () => 'default',
      name: 'Controlled',
    })

    expect(state.value).toBe('a')
    expect(state.isControlled).toBe(true)
    state.set('b')
    expect(state.value).toBe('a')
    prop = 'c'
    expect(state.value).toBe('c')
  })

  it('holds the default, then the set value, while uncontrolled', () => {
    const host = createFakeHost()
    const state = createControllableState(host, {
      controlled: () => undefined as string | undefined,
      default: () => 'default',
      name: 'Uncontrolled',
    })

    expect(state.value).toBe('default')
    expect(state.isControlled).toBe(false)
    state.set('next')
    expect(state.value).toBe('next')
  })

  it('reads the default once, untracked, and keeps a function default as a value', () => {
    const host = createFakeHost()
    const getDefault = vi.fn(() => fn)
    const state = createControllableState(host, {
      controlled: () => undefined,
      default: getDefault,
      name: 'FunctionDefault',
    })

    const untrackedBefore = host.untracked
    expect(state.value).toBe(fn)
    expect(host.untracked).toBeGreaterThan(untrackedBefore)
    expect(state.value).toBe(fn)
    // Once for the value, and again per read in development to see a changed default.
    expect(getDefault.mock.calls.length).toBe(3)
  })

  it('decides the mode on first use: a prop defined later than that does not control it', () => {
    const host = createFakeHost()
    let prop: string | undefined
    const state = createControllableState(host, {
      controlled: () => prop,
      default: () => 'default',
      name: 'LateProp',
    })
    spyOnError()

    expect(state.value).toBe('default')
    prop = 'late'
    expect(state.value).toBe('default')
    expect(state.isControlled).toBe(false)
  })

  it('takes the mode from the first use, not from creation', () => {
    const host = createFakeHost()
    let prop: string | undefined
    const state = createControllableState(host, {
      controlled: () => prop,
      default: () => 'default',
      name: 'BoundLater',
    })
    // An Angular input is bound after the directive is constructed.
    prop = 'bound'

    expect(state.value).toBe('bound')
    expect(state.isControlled).toBe(true)
  })

  it('falls back to the default when a controlled value becomes undefined', () => {
    const host = createFakeHost()
    let prop: string | undefined = 'a'
    const state = createControllableState(host, {
      controlled: () => prop,
      default: () => 'default',
      name: 'Fallback',
    })
    spyOnError()

    expect(state.value).toBe('a')
    prop = undefined
    expect(state.value).toBe('default')
    state.set('ignored')
    expect(state.value).toBe('default')
  })

  it('warns after the update when an uncontrolled state becomes controlled', () => {
    const host = createFakeHost()
    const spy = spyOnError()
    let prop: string | undefined
    const state = createControllableState(host, {
      controlled: () => prop,
      default: () => 'default',
      name: 'ToControlled',
      state: 'value',
    })

    expect(state.value).toBe('default')
    prop = 'now'
    expect(state.value).toBe('default')
    expect(spy).not.toHaveBeenCalled()
    host.flush()
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith(message(SWITCH_TO_CONTROLLED, 'ToControlled'))
  })

  it('warns when a controlled state becomes uncontrolled, naming the state', () => {
    const host = createFakeHost()
    const spy = spyOnError()
    let prop: string | undefined = 'a'
    const state = createControllableState(host, {
      controlled: () => prop,
      default: () => 'default',
      name: 'ToUncontrolled',
      state: 'inputValue',
    })

    expect(state.value).toBe('a')
    host.flush()
    expect(spy).not.toHaveBeenCalled()
    prop = undefined
    void state.value
    host.flush()
    expect(spy).toHaveBeenCalledWith(
      [
        'Base UI: A component is changing the controlled inputValue state of ToUncontrolled to be uncontrolled.',
        'Elements should not switch from uncontrolled to controlled (or vice versa).',
        'Decide between using a controlled or uncontrolled ToUncontrolled element for the lifetime of the component.',
        "The nature of the state is determined during the first render. It's considered controlled if the value is not `undefined`.",
        'More info: https://fb.me/react-controlled-components',
      ].join('\n'),
    )
  })

  it('does not warn when the prop switched back before the update was applied', () => {
    const host = createFakeHost()
    const spy = spyOnError()
    let prop: string | undefined
    const state = createControllableState(host, {
      controlled: () => prop,
      default: () => 'default',
      name: 'SwitchedBack',
    })

    void state.value
    prop = 'now'
    void state.value
    prop = undefined
    host.flush()
    expect(spy).not.toHaveBeenCalled()
  })

  it('warns when the default of an uncontrolled state changes, comparing serialized values', () => {
    const host = createFakeHost()
    const spy = spyOnError()
    let defaultValue: string[] = ['a']
    const state = createControllableState(host, {
      controlled: () => undefined,
      default: () => defaultValue,
      name: 'DefaultChange',
      state: 'selectedValue',
    })

    expect(state.value).toEqual(['a'])
    // A new array with the same items is not a change.
    defaultValue = ['a']
    void state.value
    host.flush()
    expect(spy).not.toHaveBeenCalled()

    defaultValue = ['b']
    expect(state.value).toEqual(['a'])
    host.flush()
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith(
      'Base UI: A component is changing the default selectedValue state of an uncontrolled DefaultChange after being initialized. ' +
        'To suppress this warning opt to use a controlled DefaultChange.',
    )
  })

  it('compares a Vue vnode in a default by what it renders, not by its mounted element', () => {
    const host = createFakeHost()
    const spy = spyOnError()
    const vnode = (el: object | null) => ({
      __v_isVNode: true,
      type: 'span',
      props: null,
      children: 'Apple',
      el,
    })
    let defaultValue = { label: vnode(null) }
    const state = createControllableState(host, {
      controlled: () => undefined,
      default: () => defaultValue,
      name: 'VNodeDefault',
    })

    void state.value
    defaultValue = { label: vnode({ mounted: true }) }
    void state.value
    host.flush()
    expect(spy).not.toHaveBeenCalled()

    defaultValue = { label: { ...vnode(null), children: 'Banana' } }
    void state.value
    host.flush()
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('does not warn about a changed default while controlled', () => {
    const host = createFakeHost()
    const spy = spyOnError()
    let defaultValue = 'a'
    const state = createControllableState(host, {
      controlled: () => 'controlled',
      default: () => defaultValue,
      name: 'ControlledDefault',
    })

    void state.value
    defaultValue = 'b'
    void state.value
    host.flush()
    expect(spy).not.toHaveBeenCalled()
  })

  it('logs each warning once', () => {
    const host = createFakeHost()
    const spy = spyOnError()
    let prop: string | undefined
    const state = createControllableState(host, {
      controlled: () => prop,
      default: () => 'default',
      name: 'Once',
    })

    void state.value
    prop = 'now'
    void state.value
    void state.value
    host.flush()
    void state.value
    host.flush()
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('does not warn after the host is destroyed', () => {
    const host = createFakeHost()
    const spy = spyOnError()
    let prop: string | undefined
    const state = createControllableState(host, {
      controlled: () => prop,
      default: () => 'default',
      name: 'Destroyed',
    })

    void state.value
    prop = 'now'
    void state.value
    host.destroy()
    host.flush()
    void state.value
    host.flush()
    expect(spy).not.toHaveBeenCalled()
  })
})
