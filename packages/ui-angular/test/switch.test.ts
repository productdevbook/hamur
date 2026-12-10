import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Switch } from '../src/switch'
import { render, screen, preventBaseUIHandler, typeofPreventBaseUIHandler } from './helpers'

describe('Switch smoke', () => {
  it('toggles and emits', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [Switch],
      template: `<span
        hamurSwitchRoot
        data-testid="root"
        (checkedChange)="onChange($event.checked, $event.details)"
        ><span hamurSwitchThumb></span
      ></span>`,
    })
    class Host {
      onChange = onChange
    }
    const { user, container } = await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveAttribute('role', 'switch')
    expect(root).toHaveAttribute('aria-checked', 'false')
    expect(root).toHaveAttribute('data-unchecked')
    await user.click(root)
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(root).toHaveAttribute('aria-checked', 'true')
    expect(root).toHaveAttribute('data-checked')
    expect(container.querySelectorAll('input').length).toBe(1)
  })

  it('lets a template listener call preventBaseUIHandler, and keeps native class and attributes', async () => {
    @Component({
      imports: [Switch],
      template: `
        <span
          hamurSwitchRoot
          class="native"
          role="checkbox"
          data-testid="root"
          [className]="className"
          [styleFn]="styleFn"
          (click)="prevent($event)"
        ></span>
      `,
    })
    class Host {
      prevent = preventBaseUIHandler
      className = (state: { checked: boolean }) => (state.checked ? 'on' : 'off')
      styleFn = () => ({ color: 'red' })
    }
    const { user } = await render(Host)
    const root = screen.getByTestId('root')
    // The consumer's attribute wins over the built-in role; its class stays next to ours.
    expect(root).toHaveAttribute('role', 'checkbox')
    expect(root).toHaveClass('native', 'off')
    expect(root.style.color).toBe('red')
    // The listener runs first and prevents the internal click handler from toggling.
    await user.click(root)
    expect(root).toHaveAttribute('aria-checked', 'false')
    expect(root).toHaveClass('off')
  })

  it('creates the hidden input after the host and removes it with the host', async () => {
    @Component({
      imports: [Switch],
      template: `
        <div data-testid="wrapper">
          @if (show()) {
            <span hamurSwitchRoot name="a" uncheckedValue="no"></span>
          }
          <i></i>
        </div>
      `,
    })
    class Host {
      show = signal(true)
    }
    const { component, flush } = await render(Host)
    const wrapper = screen.getByTestId('wrapper')
    expect(Array.from(wrapper.children).map((child) => child.tagName.toLowerCase())).toEqual([
      'span',
      'input',
      'input',
      'i',
    ])
    expect((wrapper.children[1] as HTMLInputElement).type).toBe('hidden')
    expect((wrapper.children[2] as HTMLInputElement).type).toBe('checkbox')
    component.show.set(false)
    await flush()
    expect(Array.from(wrapper.children).map((child) => child.tagName.toLowerCase())).toEqual(['i'])
  })

  it('controls checked from outside and cancels', async () => {
    @Component({
      imports: [Switch],
      template: `
        <span
          hamurSwitchRoot
          data-testid="a"
          [checked]="checked()"
          (checkedChange)="checked.set($event.checked)"
        ></span>
        <span hamurSwitchRoot data-testid="b" (checkedChange)="$event.details.cancel()"></span>
      `,
    })
    class Host {
      checked = signal(false)
    }
    const { user, component } = await render(Host)
    await user.click(screen.getByTestId('a'))
    expect(component.checked()).toBe(true)
    expect(screen.getByTestId('a')).toHaveAttribute('aria-checked', 'true')
    await user.click(screen.getByTestId('b'))
    expect(screen.getByTestId('b')).toHaveAttribute('aria-checked', 'false')
  })
})

describe('Switch idioms of the hand-written directives', () => {
  it('lets a template listener call preventBaseUIHandler on mousedown', async () => {
    const seen: string[] = []
    @Component({
      imports: [Switch],
      template: `<span
        hamurSwitchRoot
        data-testid="root"
        (mousedown)="seen.push(typeOf($event))"
      ></span>`,
    })
    class Host {
      seen = seen
      typeOf = typeofPreventBaseUIHandler
    }
    await render(Host)
    screen.getByTestId('root').dispatchEvent(new Event('mousedown', { cancelable: true }))
    expect(seen).toEqual(['function'])
  })

  it('keeps the [attr.x] bindings the author wrote on the root and the thumb', async () => {
    @Component({
      imports: [Switch],
      template: `
        <span
          hamurSwitchRoot
          data-testid="root"
          [attr.role]="role()"
          [attr.tabindex]="tabindex()"
          [attr.aria-describedby]="'described'"
          ><span hamurSwitchThumb data-testid="thumb" [attr.data-checked]="'author'"></span
        ></span>
      `,
    })
    class Host {
      role = signal('checkbox')
      tabindex = signal(7)
    }
    const { component, flush } = await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveAttribute('role', 'checkbox')
    expect(root).toHaveAttribute('tabindex', '7')
    expect(root).toHaveAttribute('aria-describedby', 'described')
    expect(screen.getByTestId('thumb')).toHaveAttribute('data-checked', 'author')
    component.role.set('radio')
    component.tabindex.set(9)
    await flush()
    expect(root).toHaveAttribute('role', 'radio')
    expect(root).toHaveAttribute('tabindex', '9')
  })
})

describe('Switch cost isolation', () => {
  it('does not look up the label of the other switches when one toggles', async () => {
    @Component({
      imports: [Switch],
      template: `
        @for (i of items; track i) {
          <span hamurSwitchRoot [attr.data-testid]="'switch-' + i"></span>
        }
      `,
    })
    class Host {
      items = [0, 1, 2, 3, 4]
    }
    const { user } = await render(Host)
    // The label lookup starts at the hidden input's `parentElement`. It runs when one of the
    // lookup's inputs changed, not after every render of any view; toggling changes none of them.
    const descriptor = Object.getOwnPropertyDescriptor(Node.prototype, 'parentElement')!
    const lookups: Element[] = []
    Object.defineProperty(Node.prototype, 'parentElement', {
      configurable: true,
      get() {
        if (this instanceof HTMLInputElement) {
          lookups.push(this)
        }
        return descriptor.get!.call(this)
      },
    })
    try {
      await user.click(screen.getByTestId('switch-2'))
      expect(screen.getByTestId('switch-2')).toHaveAttribute('aria-checked', 'true')
      expect(lookups).toHaveLength(0)
    } finally {
      Object.defineProperty(Node.prototype, 'parentElement', descriptor)
    }
  })

  it('toggles from the current value when clicks arrive before the next change detection', async () => {
    const values: boolean[] = []
    @Component({
      imports: [Switch],
      template: `<span
        hamurSwitchRoot
        data-testid="s"
        (checkedChange)="values.push($event.checked)"
      ></span>`,
    })
    class Host {
      values = values
    }
    await render(Host)
    const root = screen.getByTestId('s')
    root.click()
    root.click()
    root.click()
    expect(values).toEqual([true, false, true])
  })
})
