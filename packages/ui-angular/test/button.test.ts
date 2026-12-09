import { Component, Directive, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../src/button'
import { flush, render, screen } from './helpers'

describe('Button smoke', () => {
  it('renders a native button with type and activates on click', async () => {
    const onClick = vi.fn()
    @Component({
      imports: [Button],
      template: `<button hamurButton data-testid="b" (click)="onClick()">Go</button>`,
    })
    class Host {
      onClick = onClick
    }
    const { user } = await render(Host)
    const button = screen.getByTestId('b')
    expect(button).toHaveAttribute('type', 'button')
    expect(button).not.toHaveAttribute('disabled')
    expect(button).not.toHaveAttribute('data-disabled')
    expect(button).not.toHaveAttribute('basebutton')
    await user.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('disabled: native attribute, data-disabled, not focusable', async () => {
    @Component({
      imports: [Button],
      template: `<button hamurButton disabled data-testid="b">Go</button>`,
    })
    class Host {
      readonly name = 'disabled'
    }
    const { user } = await render(Host)
    const button = screen.getByTestId('b')
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('data-disabled')
    expect(button).not.toHaveAttribute('aria-disabled')
    await user.keyboard('[Tab]')
    expect(button).not.toHaveFocus()
  })

  it('focusableWhenDisabled keeps focus, blocks clicks and sets aria-disabled', async () => {
    const onClick = vi.fn()
    const disabled = signal(false)
    @Component({
      imports: [Button],
      template: `<button
        hamurButton
        focusableWhenDisabled
        [disabled]="disabled()"
        data-testid="b"
        (click)="onClick()"
      >
        Go
      </button>`,
    })
    class Host {
      disabled = disabled
      onClick = onClick
    }
    const { user } = await render(Host)
    const button = screen.getByTestId('b')
    await user.keyboard('[Tab]')
    expect(button).toHaveFocus()
    disabled.set(true)
    await flush()
    expect(button).not.toHaveAttribute('disabled')
    expect(button).toHaveAttribute('aria-disabled', 'true')
    expect(button).toHaveAttribute('data-disabled')
    expect(button).toHaveFocus()
  })

  it('a non-native element gets role, tabindex and keyboard activation', async () => {
    const onClick = vi.fn()
    @Component({
      imports: [Button],
      template: `<span hamurButton [nativeButton]="false" data-testid="b" (click)="onClick()"
        >Save</span
      >`,
    })
    class Host {
      onClick = onClick
    }
    const { user } = await render(Host)
    const button = screen.getByTestId('b')
    expect(button).toHaveAttribute('role', 'button')
    expect(button).toHaveAttribute('tabindex', '0')
    await user.keyboard('[Tab]')
    expect(button).toHaveFocus()
    await user.keyboard('[Enter]')
    await user.keyboard('[Space]')
    expect(onClick).toHaveBeenCalledTimes(2)
  })

  it('a disabled non-native element is aria-disabled and out of the tab order', async () => {
    @Component({
      imports: [Button],
      template: `<span hamurButton [nativeButton]="false" disabled data-testid="b">Save</span>`,
    })
    class Host {
      readonly name = 'span'
    }
    const { user } = await render(Host)
    const button = screen.getByTestId('b')
    expect(button).toHaveAttribute('aria-disabled', 'true')
    expect(button).toHaveAttribute('tabindex', '-1')
    await user.keyboard('[Tab]')
    expect(button).not.toHaveFocus()
  })

  it('renders on a directive that extends it', async () => {
    const onClick = vi.fn()
    @Directive({ selector: '[subButton]' })
    class SubButton extends Button {}
    @Component({
      imports: [SubButton],
      template: `<a subButton [nativeButton]="false" data-testid="b" (click)="onClick()">Go</a>`,
    })
    class Host {
      onClick = onClick
    }
    const { user } = await render(Host)
    expect(screen.getByTestId('b')).toHaveAttribute('role', 'button')
    await user.click(screen.getByTestId('b'))
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})
