import { NgClass } from '@angular/common'
import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { FocusTrap } from '../src/focus-trap'
import type { FocusTrapActiveChangeEvent } from '../src/focus-trap'
import { flush, render, screen, waitFor } from './helpers'

const region = () => screen.getByTestId('region')
const guards = () => Array.from(region().querySelectorAll('[data-base-ui-focus-guard]'))

describe('FocusTrap idioms', () => {
  it('exposes the state and the active signal through exportAs', async () => {
    @Component({
      imports: [FocusTrap],
      template: `<div hamurFocusTrap #t="hamurFocusTrap" [modal]="false" data-testid="region">
        <button>A</button>
        <output data-testid="out"
          >{{ t.state().active }}|{{ t.state().modal }}|{{ t.isActive() }}</output
        >
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('out').textContent).toBe('true|false|true')
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    @Component({
      imports: [FocusTrap, NgClass],
      template: `<div
        hamurFocusTrap
        class="a"
        [class.b]="true"
        [ngClass]="{ c: true }"
        [style.color]="color()"
        data-extra="x"
        [attr.data-bound]="color()"
        data-testid="region"
      >
        <button>A</button>
      </div>`,
    })
    class Host {
      color = color
    }
    await render(Host)
    expect(region()).toHaveClass('a', 'b', 'c')
    expect(region().style.color).toBe('red')
    expect(region()).toHaveAttribute('data-extra', 'x')
    expect(region()).toHaveAttribute('data-bound', 'red')
    color.set('blue')
    await flush()
    expect(region().style.color).toBe('blue')
    expect(region()).toHaveAttribute('data-bound', 'blue')
    expect(region()).toHaveClass('a', 'b', 'c')
  })

  it('applies className and styleFn as functions of the state', async () => {
    const active = signal(true)
    @Component({
      imports: [FocusTrap],
      template: `<div
        hamurFocusTrap
        [active]="active()"
        class="own"
        [className]="cls"
        [styleFn]="style"
        data-testid="region"
      >
        <button>A</button>
      </div>`,
    })
    class Host {
      active = active
      cls = (state: { active: boolean; modal: boolean }) => `a-${state.active}-m-${state.modal}`
      style = (state: { active: boolean }) => ({ '--active': state.active ? '1' : '0' })
    }
    await render(Host)
    expect(region()).toHaveClass('own', 'a-true-m-true')
    expect(region().style.getPropertyValue('--active')).toBe('1')
    active.set(false)
    await flush()
    expect(region()).toHaveClass('own', 'a-false-m-true')
    expect(region().style.getPropertyValue('--active')).toBe('0')
  })

  it('makes the region a tab stop with data-active and puts a guard first and last while active', async () => {
    const active = signal(false)
    @Component({
      imports: [FocusTrap],
      template: `<div hamurFocusTrap [active]="active()" data-testid="region">
        <button data-testid="a">A</button>
        <button data-testid="b">B</button>
      </div>`,
    })
    class Host {
      active = active
    }
    await render(Host)
    expect(region()).not.toHaveAttribute('data-active')
    expect(region()).not.toHaveAttribute('tabindex')
    expect(guards()).toHaveLength(0)
    active.set(true)
    await flush()
    expect(region()).toHaveAttribute('data-active')
    expect(region()).toHaveAttribute('tabindex', '-1')
    expect(guards()).toHaveLength(2)
    expect(region().firstElementChild).toBe(guards()[0])
    expect(region().lastElementChild).toBe(guards()[1])
    expect(guards()[0]).toHaveAttribute('tabindex', '0')
    expect(region().children).toHaveLength(4)
    active.set(false)
    await flush()
    expect(region()).not.toHaveAttribute('data-active')
    expect(guards()).toHaveLength(0)
    expect(region().children).toHaveLength(2)
  })

  it('is active initially, and defaultActive sets the initial state of an uncontrolled trap', async () => {
    @Component({
      imports: [FocusTrap],
      template: `<div hamurFocusTrap data-testid="region"><button>A</button></div>
        <div hamurFocusTrap [defaultActive]="false" data-testid="idle"><button>B</button></div>`,
    })
    class Host {}
    await render(Host)
    expect(region()).toHaveAttribute('data-active')
    expect(screen.getByTestId('idle')).not.toHaveAttribute('data-active')
  })

  it('asks to deactivate on Escape: a controlled trap stays active until the app answers', async () => {
    const onChange = vi.fn()
    const active = signal(true)
    @Component({
      imports: [FocusTrap],
      template: `<div
        hamurFocusTrap
        [active]="active()"
        (activeChange)="onChange($event)"
        data-testid="region"
      >
        <button data-testid="a">A</button>
      </div>`,
    })
    class Host {
      active = active
      onChange = (event: FocusTrapActiveChangeEvent) => {
        onChange(event.active, event.details.reason)
      }
    }
    const { user } = await render(Host)
    screen.getByTestId('a').focus()
    await user.keyboard('{Escape}')
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith(false, 'escape-key')
    expect(region()).toHaveAttribute('data-active')
    active.set(false)
    await flush()
    expect(region()).not.toHaveAttribute('data-active')
  })

  it('deactivates an uncontrolled trap on Escape, and details.cancel() keeps it active', async () => {
    const cancel = signal(true)
    @Component({
      imports: [FocusTrap],
      template: `<div hamurFocusTrap (activeChange)="onChange($event)" data-testid="region">
        <button data-testid="a">A</button>
      </div>`,
    })
    class Host {
      onChange = (event: FocusTrapActiveChangeEvent) => {
        if (cancel()) {
          event.details.cancel()
        }
      }
    }
    const { user } = await render(Host)
    screen.getByTestId('a').focus()
    await user.keyboard('{Escape}')
    expect(region()).toHaveAttribute('data-active')
    cancel.set(false)
    await user.keyboard('{Escape}')
    expect(region()).not.toHaveAttribute('data-active')
    expect(guards()).toHaveLength(0)
  })

  it('makes the rest of the page inert while active and modal, and not with modal false', async () => {
    const outside = document.body.appendChild(document.createElement('button'))
    const modal = signal(true)
    @Component({
      imports: [FocusTrap],
      template: `<div hamurFocusTrap [modal]="modal()" data-testid="region">
        <button>A</button>
      </div>`,
    })
    class Host {
      modal = modal
    }
    await render(Host)
    await waitFor(() => expect(outside.closest('[inert]')).not.toBeNull())
    modal.set(false)
    await waitFor(() => expect(outside.closest('[inert]')).toBeNull())
    modal.set(true)
    await waitFor(() => expect(outside.closest('[inert]')).not.toBeNull())
    outside.remove()
  })

  it('keeps the elements named by inside out of inert', async () => {
    const outside = document.body.appendChild(document.createElement('button'))
    const toolbar = document.body.appendChild(document.createElement('button'))
    @Component({
      imports: [FocusTrap],
      template: `<div hamurFocusTrap [inside]="[toolbar]" data-testid="region">
        <button>A</button>
      </div>`,
    })
    class Host {
      toolbar = toolbar
    }
    await render(Host)
    await waitFor(() => expect(outside.closest('[inert]')).not.toBeNull())
    expect(toolbar.closest('[inert]')).toBeNull()
    outside.remove()
    toolbar.remove()
  })

  it('moves focus on activation by initialFocus, and back on deactivation by finalFocus', async () => {
    const active = signal(false)
    const initial = { current: null as HTMLElement | null }
    const final = { current: null as HTMLElement | null }
    @Component({
      imports: [FocusTrap],
      template: `<button data-testid="opener">Opener</button>
        <button data-testid="after" #after>After</button>
        <div
          hamurFocusTrap
          [active]="active()"
          [initialFocus]="initial"
          [finalFocus]="final"
          data-testid="region"
        >
          <button data-testid="first">First</button>
          <button data-testid="second" #second>Second</button>
        </div>`,
    })
    class Host {
      active = active
      initial = initial
      final = final
    }
    await render(Host)
    initial.current = screen.getByTestId('second')
    final.current = screen.getByTestId('after')
    screen.getByTestId('opener').focus()
    active.set(true)
    await flush()
    await vi.waitFor(() => expect(screen.getByTestId('second')).toHaveFocus())
    active.set(false)
    await flush()
    await vi.waitFor(() => expect(screen.getByTestId('after')).toHaveFocus())
  })

  it('focuses the first tabbable element from the before guard and the last from the after guard', async () => {
    @Component({
      imports: [FocusTrap],
      template: `<div hamurFocusTrap [initialFocus]="false" data-testid="region">
        <button data-testid="first">First</button>
        <button data-testid="last">Last</button>
      </div>`,
    })
    class Host {}
    await render(Host)
    const [before, after] = guards() as HTMLElement[]
    before.focus()
    expect(screen.getByTestId('first')).toHaveFocus()
    ;(document.activeElement as HTMLElement).blur()
    after.focus()
    expect(screen.getByTestId('last')).toHaveFocus()
    after.focus()
    expect(screen.getByTestId('first')).toHaveFocus()
  })

  it('renders each trap of a list with its own guards, and removes them with the trap', async () => {
    const show = signal(true)
    @Component({
      imports: [FocusTrap],
      template: `@if (show()) {
        <div hamurFocusTrap [modal]="false" data-testid="region"><button>A</button></div>
      }`,
    })
    class Host {
      show = show
    }
    await render(Host)
    expect(guards()).toHaveLength(2)
    show.set(false)
    await flush()
    expect(document.querySelectorAll('[data-base-ui-focus-guard]')).toHaveLength(0)
  })
})
