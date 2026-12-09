import { createRenderEffect, createRoot, createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { Store } from '@hamur/ui-core'
import { Element } from '../src/internals/Element'
import { createPartContext } from '../src/internals/context'
import { toSolidProps } from '../src/internals/props'
import { composeRefs } from '../src/internals/refs'
import { createControllable, createState } from '../src/internals/state'
import { useStore } from '../src/internals/store'

describe('toSolidProps', () => {
  it('maps neutral names to what Solid 2 takes', () => {
    const onKeyDown = () => {}
    const onDoubleClick = () => {}
    expect(
      toSolidProps({
        className: 'a',
        tabIndex: -1,
        htmlFor: 'x',
        readOnly: true,
        style: { marginTop: 4, opacity: 0.5 },
        onKeyDown,
        onDoubleClick,
        'aria-checked': false,
        'data-open': true,
        hidden: undefined,
      }),
    ).toEqual({
      class: 'a',
      tabindex: -1,
      for: 'x',
      readonly: true,
      style: 'margin-top: 4px; opacity: 0.5;',
      onKeyDown,
      onDblClick: onDoubleClick,
      'aria-checked': 'false',
      'data-open': 'true',
      hidden: undefined,
    })
  })
})

describe('Element', () => {
  function Part(props: Record<string, any>) {
    const [on, setOn] = createSignal(false)
    const state = createState(() => ({ on: on() }))
    return (
      <>
        <button id="toggle" onClick={() => setOn(!on())} />
        <Element
          tag="span"
          state={state}
          mapping={{ on: (value) => (value ? { 'data-on': '' } : null) }}
          part={props}
          props={() => [{ role: 'switch', className: 'own' }]}
        />
      </>
    )
  }

  it('merges the state attributes, own props, consumer attributes, class and style of state', () => {
    const view = render(() => (
      <Part
        class="user"
        className={(state: { on: boolean }) => (state.on ? 'is-on' : 'is-off')}
        style={(state: { on: boolean }) => ({ color: state.on ? 'red' : 'blue' })}
        data-extra="1"
      />
    ))
    const span = view.container.querySelector('span')!
    expect(span.getAttribute('role')).toBe('switch')
    expect(span.getAttribute('data-extra')).toBe('1')
    expect(span.className).toBe('user is-off own')
    expect(span.getAttribute('style')).toBe('color: blue;')
    expect(span.hasAttribute('data-on')).toBe(false)

    view.container.querySelector('button')!.click()
    flush()

    expect(view.container.querySelector('span')).toBe(span)
    expect(span.className).toBe('user is-on own')
    expect(span.getAttribute('style')).toBe('color: red;')
    expect(span.getAttribute('data-on')).toBe('')
  })

  it('takes the element from a render function that hands it over inside an effect', () => {
    const refs: unknown[] = []
    const view = render(() => (
      <Part
        ref={(element: HTMLElement) => refs.push(element)}
        render={(props: Record<string, any>) => {
          const link = document.createElement('a')
          createRenderEffect(
            () => 0,
            () => props.ref(link),
          )
          return link
        }}
      />
    ))
    flush()
    expect(refs).toEqual([view.container.querySelector('a')])
  })

  it('calls render with props and the live state, chains handlers and composes refs', () => {
    const log: string[] = []
    const refs: unknown[] = []
    const view = render(() => (
      <Part
        ref={[(element: HTMLElement) => refs.push(element), { current: null }]}
        onClick={() => log.push('user')}
        render={(props: Record<string, any>, state: { on: boolean }) => (
          <a {...props} data-seen={String(state.on)} />
        )}
      />
    ))
    const link = view.container.querySelector('a')!
    expect(link.getAttribute('role')).toBe('switch')
    expect(link.getAttribute('data-seen')).toBe('false')
    expect(refs).toEqual([link])

    link.click()
    view.container.querySelector('button')!.click()
    flush()

    expect(log).toEqual(['user'])
    expect(view.container.querySelector('a')).toBe(link)
    expect(link.getAttribute('data-seen')).toBe('true')
  })

  it('calls a function child with the state', () => {
    const view = render(() => <Part>{(state: { on: boolean }) => `on: ${state.on}`}</Part>)
    expect(view.container.querySelector('span')!.textContent).toBe('on: false')
  })

  // Upstream's `renderTag`: a part's own `<button>` is `type="button"` and its own `<img>` has an
  // empty `alt`, unless the part's props or the consumer set them.
  it('gives its own button a type and its own image an alt', () => {
    const state = createState(() => ({}))
    const view = render(() => (
      <>
        <Element tag="button" state={state} part={{ 'data-testid': 'plain' }} />
        <Element tag="button" state={state} part={{ 'data-testid': 'submit', type: 'submit' }} />
        <Element tag="img" state={state} part={{ 'data-testid': 'image' }} />
        <Element
          tag="button"
          state={state}
          part={{ render: (props: Record<string, any>) => <span {...props} data-testid="span" /> }}
        />
      </>
    ))
    const get = (id: string) => view.container.querySelector(`[data-testid="${id}"]`)!
    expect(get('plain').getAttribute('type')).toBe('button')
    expect(get('submit').getAttribute('type')).toBe('submit')
    expect(get('image').getAttribute('alt')).toBe('')
    expect(get('span').hasAttribute('type')).toBe(false)
  })

  // Solid's delegation skips a disabled element's handlers; upstream's disabled button cancels
  // `pointerdown` (which keeps focus where it was).
  it('runs the pointer handlers of a disabled element', () => {
    const log: string[] = []
    const [disabled, setDisabled] = createSignal(true)
    const state = createState(() => ({}))
    const view = render(() => (
      <Element
        tag="button"
        state={state}
        part={{}}
        props={() => [
          {
            disabled: disabled(),
            onPointerDown(event: PointerEvent) {
              log.push(`pointerdown ${disabled()}`)
              event.preventDefault()
            },
          },
        ]}
      />
    ))
    const button = view.container.querySelector('button')!
    const press = () =>
      button.dispatchEvent(new Event('pointerdown', { bubbles: true, cancelable: true }))
    expect(press()).toBe(false)
    setDisabled(false)
    flush()
    expect(press()).toBe(false)
    expect(log).toEqual(['pointerdown true', 'pointerdown false'])
  })

  // One listener per event and phase that calls the latest handler, as with the bubble-phase ones
  // bound natively: an update does not remove and add it again, which would move it behind the
  // element's other listeners (and miss an event that is dispatching).
  it('keeps a capture-phase handler bound across updates and calls the latest one', () => {
    const log: string[] = []
    const [count, setCount] = createSignal(0)
    const state = createState(() => ({}))
    const view = render(() => (
      <Element
        tag="div"
        state={state}
        part={{ 'data-testid': 'part' }}
        props={() => {
          const current = count()
          return [{ onClickCapture: () => log.push(`part ${current}`) }]
        }}
      />
    ))
    const element = view.container.querySelector('[data-testid="part"]')!
    element.addEventListener('click', () => log.push('other'), true)
    element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(log).toEqual(['part 0', 'other'])

    setCount(1)
    flush()
    log.length = 0
    element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(log).toEqual(['part 1', 'other'])
  })
})

describe('createControllable', () => {
  it('holds the set value while uncontrolled', () => {
    const [value, set] = createRoot(() =>
      createControllable<boolean>({ controlled: () => undefined, default: () => false, name: 'A' }),
    )
    expect(value()).toBe(false)
    set(true)
    flush()
    expect(value()).toBe(true)
  })

  it('follows the controlled value and ignores the setter', () => {
    const [controlled, setControlled] = createSignal<boolean | undefined>(false)
    const [value, set] = createRoot(() =>
      createControllable<boolean>({ controlled, default: () => true, name: 'A' }),
    )
    expect(value()).toBe(false)
    set(true)
    flush()
    expect(value()).toBe(false)
    setControlled(true)
    flush()
    expect(value()).toBe(true)
  })
})

describe('useStore', () => {
  it('follows a core store and unsubscribes with its owner', () => {
    const store = new Store({ count: 0 })
    let dispose!: () => void
    const count = createRoot((d) => {
      dispose = d
      return useStore(store, (state) => state.count)
    })
    expect(count()).toBe(0)
    store.set('count', 2)
    flush()
    expect(count()).toBe(2)
    dispose()
    store.set('count', 3)
    flush()
    expect(count()).toBe(2)
  })
})

describe('createPartContext', () => {
  it('throws upstream’s text outside a provider', () => {
    const { use } = createPartContext<{ a: number }>('Base UI: AContext is missing.')
    createRoot((dispose) => {
      expect(() => use()).toThrow('Base UI: AContext is missing.')
      dispose()
    })
  })
})

describe('composeRefs', () => {
  it('calls callbacks and objects', () => {
    const object = { current: null as string | null }
    const calls: unknown[] = []
    composeRefs<string>((value) => calls.push(value), [object])('x')
    expect(calls).toEqual(['x'])
    expect(object.current).toBe('x')
  })
})
