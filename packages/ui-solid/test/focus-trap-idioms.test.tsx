import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { vi } from 'vitest'
import { FocusTrap } from '../src/focus-trap'
import type { FocusTrapChangeEventDetails } from '../src/focus-trap'

const settle = async () => {
  flush()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 40))
  flush()
}
const key = async (element: Element, name: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  await settle()
}
const q = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
const guards = (container: Element) => [
  ...container.querySelectorAll<HTMLElement>('[data-base-ui-focus-guard]'),
]

function Basic(props: { trap?: Record<string, any>; outside?: boolean }) {
  return (
    <div data-testid="app">
      <button data-testid="before">before</button>
      <FocusTrap data-testid="trap" {...props.trap}>
        <button data-testid="first">first</button>
        <button data-testid="second">second</button>
      </FocusTrap>
      <button data-testid="after">after</button>
    </div>
  )
}

describe('FocusTrap idioms', () => {
  it('renders a div with tabindex -1, data-active and two focus guards around its children', async () => {
    const { container } = render(() => <Basic />)
    await settle()
    const trap = q('trap')
    expect(trap.tagName).toBe('DIV')
    expect(trap.getAttribute('tabindex')).toBe('-1')
    expect(trap.hasAttribute('data-active')).toBe(true)
    const found = guards(container)
    expect(found).toHaveLength(2)
    expect(trap.firstElementChild).toBe(found[0])
    expect(trap.lastElementChild).toBe(found[1])
    expect(found[0].getAttribute('tabindex')).toBe('0')
    expect(found[0].tagName).toBe('SPAN')
    expect(trap.children).toHaveLength(4)
  })

  it('renders no guards, tabindex or data-active while inactive', async () => {
    const { container } = render(() => <Basic trap={{ active: false }} />)
    await settle()
    const trap = q('trap')
    expect(guards(container)).toHaveLength(0)
    expect(trap.hasAttribute('tabindex')).toBe(false)
    expect(trap.hasAttribute('data-active')).toBe(false)
    expect(trap.children).toHaveLength(2)
  })

  it('follows a controlled active signal and activates and deactivates its guards', async () => {
    const [active, setActive] = createSignal(false)
    const { container } = render(() => (
      <Basic
        trap={{
          get active() {
            return active()
          },
        }}
      />
    ))
    await settle()
    expect(guards(container)).toHaveLength(0)
    setActive(true)
    await settle()
    expect(guards(container)).toHaveLength(2)
    expect(q('trap').hasAttribute('data-active')).toBe(true)
    setActive(false)
    await settle()
    expect(guards(container)).toHaveLength(0)
    expect(q('trap').hasAttribute('data-active')).toBe(false)
  })

  it('starts inactive with defaultActive false', async () => {
    const { container } = render(() => <Basic trap={{ defaultActive: false }} />)
    await settle()
    expect(guards(container)).toHaveLength(0)
  })

  it('takes className, style and children as functions of the state, and render', async () => {
    const [modal, setModal] = createSignal(true)
    render(() => (
      <FocusTrap
        data-testid="trap"
        modal={modal()}
        className={(state) => `t-${state.active}-${state.modal}`}
        style={(state) => ({ '--m': String(state.modal) })}
        render={(props) => <section {...props} />}
      >
        {(state: { active: boolean; modal: boolean }) => (
          <span data-testid="child">{`${state.active}-${state.modal}`}</span>
        )}
      </FocusTrap>
    ))
    await settle()
    const trap = q('trap')
    expect(trap.tagName).toBe('SECTION')
    expect(trap.className).toBe('t-true-true')
    expect(trap.style.getPropertyValue('--m')).toBe('true')
    expect(q('child').textContent).toBe('true-true')
    setModal(false)
    await settle()
    expect(trap.className).toBe('t-true-false')
    expect(q('child').textContent).toBe('true-false')
  })

  it('forwards the ref, attributes and the author handler', async () => {
    let ref: HTMLElement | null = null
    const onKeyDown = vi.fn()
    render(() => (
      <Basic
        trap={{
          ref: (element: HTMLElement) => (ref = element),
          'aria-label': 'Edit',
          role: 'group',
          onKeyDown,
        }}
      />
    ))
    await settle()
    const trap = q('trap')
    expect(ref).toBe(trap)
    expect(trap.getAttribute('aria-label')).toBe('Edit')
    expect(trap.getAttribute('role')).toBe('group')
    await key(q('first'), 'a')
    expect(onKeyDown).toHaveBeenCalledTimes(1)
  })

  it('focuses the first tabbable element when it activates', async () => {
    render(() => <Basic />)
    await settle()
    expect(document.activeElement).toBe(q('first'))
  })

  it('moves no focus with initialFocus false', async () => {
    render(() => <Basic trap={{ initialFocus: false }} />)
    await settle()
    expect(document.activeElement).not.toBe(q('first'))
  })

  it('focuses the element an initialFocus function returns, given the interaction type', async () => {
    const seen: string[] = []
    render(() => (
      <Basic
        trap={{
          initialFocus: (type: string) => {
            seen.push(type)
            return q('second')
          },
        }}
      />
    ))
    await settle()
    expect(document.activeElement).toBe(q('second'))
    expect(seen).toHaveLength(1)
  })

  it('focuses an initialFocus ref', async () => {
    const target: { current: HTMLElement | null } = { current: null }
    render(() => (
      <FocusTrap data-testid="trap" initialFocus={target}>
        <button data-testid="first">first</button>
        <button data-testid="second" ref={(element: HTMLElement) => (target.current = element)}>
          second
        </button>
      </FocusTrap>
    ))
    await settle()
    expect(document.activeElement).toBe(q('second'))
  })

  it('wraps Tab from the guards to the other end of the region', async () => {
    const { container } = render(() => <Basic />)
    await settle()
    const [start, end] = guards(container)
    q('first').focus()
    end.focus()
    await settle()
    expect(document.activeElement).toBe(q('first'))
    start.focus()
    await settle()
    expect(document.activeElement).toBe(q('second'))
  })

  it('reports Escape with reason escape-key and deactivates when uncontrolled', async () => {
    const onActiveChange = vi.fn()
    const { container } = render(() => <Basic trap={{ onActiveChange }} />)
    await settle()
    await key(q('first'), 'Escape')
    expect(onActiveChange).toHaveBeenCalledTimes(1)
    const [active, details] = onActiveChange.mock.calls[0] as [boolean, FocusTrapChangeEventDetails]
    expect(active).toBe(false)
    expect(details.reason).toBe('escape-key')
    expect(guards(container)).toHaveLength(0)
  })

  it('stays active when Escape is canceled, and when controlled and not updated', async () => {
    const { container } = render(() => (
      <>
        <FocusTrap data-testid="canceled" onActiveChange={(_, details) => details.cancel()}>
          <button data-testid="a">a</button>
        </FocusTrap>
        <FocusTrap data-testid="controlled" active modal={false} onActiveChange={() => {}}>
          <button data-testid="b">b</button>
        </FocusTrap>
      </>
    ))
    await settle()
    await key(q('a'), 'Escape')
    await key(q('b'), 'Escape')
    expect(guards(container)).toHaveLength(4)
  })

  it('marks the rest of the page inert under modal and releases it on deactivation', async () => {
    const [active, setActive] = createSignal(true)
    render(() => (
      <Basic
        trap={{
          get active() {
            return active()
          },
        }}
      />
    ))
    await settle()
    expect(q('before').hasAttribute('inert') || q('before').closest('[inert]') != null).toBe(true)
    expect(q('first').closest('[inert]')).toBeNull()
    setActive(false)
    await settle()
    expect(q('before').closest('[inert]')).toBeNull()
  })

  it('leaves the outside usable with modal false', async () => {
    render(() => <Basic trap={{ modal: false }} />)
    await settle()
    expect(q('before').closest('[inert]')).toBeNull()
    expect(q('trap').hasAttribute('data-active')).toBe(true)
  })

  it('keeps the elements of inside out of inert', async () => {
    render(() => (
      <>
        <button data-testid="toolbar">toolbar</button>
        <Basic trap={{ inside: () => [q('toolbar')] }} />
      </>
    ))
    await settle()
    expect(q('toolbar').closest('[inert]')).toBeNull()
    expect(q('before').closest('[inert]')).not.toBeNull()
  })

  it('returns focus to the element that had it on deactivation', async () => {
    const [active, setActive] = createSignal(false)
    render(() => (
      <>
        <button data-testid="opener">opener</button>
        <Basic
          trap={{
            get active() {
              return active()
            },
          }}
        />
      </>
    ))
    await settle()
    q('opener').focus()
    expect(document.activeElement).toBe(q('opener'))
    setActive(true)
    await settle()
    expect(document.activeElement).toBe(q('first'))
    setActive(false)
    await settle()
    expect(document.activeElement).toBe(q('opener'))
  })

  it('moves no focus on deactivation with finalFocus false', async () => {
    const [active, setActive] = createSignal(false)
    render(() => (
      <>
        <button data-testid="opener">opener</button>
        <Basic
          trap={{
            finalFocus: false,
            get active() {
              return active()
            },
          }}
        />
      </>
    ))
    await settle()
    q('opener').focus()
    setActive(true)
    await settle()
    setActive(false)
    await settle()
    expect(document.activeElement).not.toBe(q('opener'))
  })
})
