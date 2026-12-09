import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../src/button'
import { flush, render, screen } from './helpers'

const HANDLERS = `(click)="calls('click')" (keydown)="calls('keydown')" (keyup)="calls('keyup')" (mousedown)="calls('mousedown')" (pointerdown)="calls('pointerdown')"`

describe('Button idioms', () => {
  it('nativeButton: type on a button, role on another element, as a bare attribute or a binding', async () => {
    @Component({
      imports: [Button],
      template: `<button hamurButton data-testid="a"></button>
        <button hamurButton nativeButton data-testid="b"></button>
        <span hamurButton nativeButton="false" data-testid="c"></span>
        <span hamurButton [nativeButton]="false" data-testid="d"></span>`,
    })
    class Host {
      readonly name = 'host'
    }
    await render(Host)
    expect(screen.getByTestId('a')).toHaveAttribute('type', 'button')
    expect(screen.getByTestId('b')).toHaveAttribute('type', 'button')
    expect(screen.getByTestId('c')).toHaveAttribute('role', 'button')
    expect(screen.getByTestId('c')).not.toHaveAttribute('type')
    expect(screen.getByTestId('d')).toHaveAttribute('role', 'button')
    expect(screen.getByTestId('d')).toHaveAttribute('tabindex', '0')
  })

  it('disabled as a signal: attribute, data attribute, and no handler call while disabled', async () => {
    const disabled = signal(false)
    const calls = vi.fn()
    @Component({
      imports: [Button],
      template: `<button hamurButton [disabled]="disabled()" data-testid="b" ${HANDLERS}></button>`,
    })
    class Host {
      disabled = disabled
      calls = calls
    }
    const { user } = await render(Host)
    const button = screen.getByTestId('b')
    await user.click(button)
    expect(calls).toHaveBeenCalledWith('click')
    calls.mockClear()
    disabled.set(true)
    await flush()
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('data-disabled')
    await user.click(button)
    expect(calls).not.toHaveBeenCalled()
    disabled.set(false)
    await flush()
    expect(button).not.toHaveAttribute('data-disabled')
    expect(button).not.toBeDisabled()
  })

  it.each([
    {
      name: 'native',
      template: `<button hamurButton disabled focusableWhenDisabled data-testid="b" ${HANDLERS}></button>`,
    },
    {
      name: 'non-native',
      template: `<span hamurButton [nativeButton]="false" disabled focusableWhenDisabled data-testid="b" ${HANDLERS}></span>`,
    },
  ])(
    'focusableWhenDisabled, $name: focusable, aria-disabled, no handler call',
    async ({ template }) => {
      const calls = vi.fn()
      class Host {
        calls = calls
      }
      Component({ imports: [Button], template })(Host)
      const { user } = await render(Host)
      const button = screen.getByTestId('b')
      expect(button).toHaveAttribute('aria-disabled', 'true')
      expect(button).not.toHaveAttribute('disabled')
      expect(button).toHaveAttribute('tabindex', '0')
      await user.keyboard('[Tab]')
      expect(button).toHaveFocus()
      await user.click(button)
      await user.keyboard('[Enter]')
      await user.keyboard('[Space]')
      expect(calls).not.toHaveBeenCalled()
    },
  )

  it('Enter on key down and Space on key up click a non-native button, after the author handlers', async () => {
    const calls: string[] = []
    @Component({
      imports: [Button],
      template: `<span
        hamurButton
        [nativeButton]="false"
        data-testid="b"
        (click)="calls.push('click')"
        (keydown)="calls.push('keydown:' + $event.key)"
        (keyup)="calls.push('keyup:' + $event.key)"
      ></span>`,
    })
    class Host {
      calls = calls
    }
    const { user } = await render(Host)
    screen.getByTestId('b').focus()
    await user.keyboard('{Enter}')
    expect(calls).toEqual(['keydown:Enter', 'click', 'keyup:Enter'])
    calls.length = 0
    await user.keyboard(' ')
    expect(calls).toEqual(['keydown: ', 'keyup: ', 'click'])
  })

  it('a key handler that prevents the default sends no click', async () => {
    const onClick = vi.fn()
    @Component({
      imports: [Button],
      template: `<span
        hamurButton
        [nativeButton]="false"
        data-testid="b"
        (click)="onClick()"
        (keydown)="$event.preventDefault()"
        (keyup)="$event.preventDefault()"
      ></span>`,
    })
    class Host {
      onClick = onClick
    }
    const { user } = await render(Host)
    screen.getByTestId('b').focus()
    await user.keyboard('{Enter}')
    await user.keyboard(' ')
    expect(onClick).not.toHaveBeenCalled()
  })

  it('submits its form with type="submit", and not while disabled', async () => {
    const onSubmit = vi.fn((event: Event) => event.preventDefault())
    const disabled = signal(false)
    @Component({
      imports: [Button],
      template: `<form (submit)="onSubmit($event)">
        <button hamurButton type="submit" [disabled]="disabled()" data-testid="b">Go</button>
      </form>`,
    })
    class Host {
      onSubmit = onSubmit
      disabled = disabled
    }
    const { user } = await render(Host)
    const button = screen.getByTestId('b')
    expect(button).toHaveAttribute('type', 'submit')
    await user.click(button)
    expect(onSubmit).toHaveBeenCalledTimes(1)
    disabled.set(true)
    await flush()
    await user.click(button)
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('a disabled focusableWhenDisabled submit button does not submit', async () => {
    const onSubmit = vi.fn((event: Event) => event.preventDefault())
    @Component({
      imports: [Button],
      template: `<form (submit)="onSubmit($event)">
        <button hamurButton type="submit" disabled focusableWhenDisabled data-testid="b">Go</button>
      </form>`,
    })
    class Host {
      onSubmit = onSubmit
    }
    const { user } = await render(Host)
    await user.click(screen.getByTestId('b'))
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('className and styleFn as a string and as functions of the state, beside a static class', async () => {
    const disabled = signal(false)
    @Component({
      imports: [Button],
      template: `<button
          hamurButton
          class="own"
          [disabled]="disabled()"
          [className]="cls"
          [styleFn]="style"
          data-testid="a"
        ></button>
        <button hamurButton className="plain" data-testid="b"></button>`,
    })
    class Host {
      disabled = disabled
      cls = (state: { disabled: boolean }) => (state.disabled ? 'off' : 'on')
      style = (state: { disabled: boolean }) => ({ color: state.disabled ? 'red' : 'blue' })
    }
    await render(Host)
    const a = screen.getByTestId('a')
    expect(a).toHaveClass('own', 'on')
    expect(a.style.color).toBe('blue')
    disabled.set(true)
    await flush()
    expect(a).toHaveClass('own', 'off')
    expect(a).not.toHaveClass('on')
    expect(a.style.color).toBe('red')
    expect(screen.getByTestId('b')).toHaveClass('plain')
  })

  it('exportAs gives the state; the marker attribute is gone; children stay', async () => {
    @Component({
      imports: [Button],
      template: `<button hamurButton #b="hamurButton" disabled data-testid="b">
          <i>icon</i> label
        </button>
        <output data-testid="out">{{ b.state().disabled }}</output>`,
    })
    class Host {
      readonly name = 'host'
    }
    await render(Host)
    const button = screen.getByTestId('b')
    expect(button).not.toHaveAttribute('basebutton')
    expect(button.querySelector('i')).not.toBeNull()
    expect(screen.getByTestId('out')).toHaveTextContent('true')
  })

  it('the author attributes win and pass through: tabindex, role, aria-*, data-*, id', async () => {
    @Component({
      imports: [Button],
      template: `<span
        hamurButton
        [nativeButton]="false"
        tabindex="3"
        role="link"
        aria-label="x"
        data-foo="bar"
        id="the-id"
        data-testid="b"
      ></span>`,
    })
    class Host {
      readonly name = 'host'
    }
    await render(Host)
    const button = screen.getByTestId('b')
    expect(button).toHaveAttribute('tabindex', '3')
    expect(button).toHaveAttribute('role', 'link')
    expect(button).toHaveAttribute('aria-label', 'x')
    expect(button).toHaveAttribute('data-foo', 'bar')
    expect(button).toHaveAttribute('id', 'the-id')
  })

  it('an anchor host is left to the browser on Enter, and clicked by Space', async () => {
    const onClick = vi.fn((event: Event) => event.preventDefault())
    @Component({
      imports: [Button],
      template: `<a
        hamurButton
        [nativeButton]="false"
        href="#x"
        data-testid="b"
        (click)="onClick($event)"
      ></a>`,
    })
    class Host {
      onClick = onClick
    }
    const { user } = await render(Host)
    screen.getByTestId('b').focus()
    await user.keyboard('{Enter}')
    expect(onClick).toHaveBeenCalledTimes(1)
    await user.keyboard(' ')
    expect(onClick).toHaveBeenCalledTimes(2)
  })
})
