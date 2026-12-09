import { Component, Directive, signal } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { Separator } from '../src/separator'
import { flush, render, screen } from './helpers'

describe('Separator smoke', () => {
  it('renders the separator role, orientation and data attribute', async () => {
    @Component({
      imports: [Separator],
      template: `<div hamurSeparator data-testid="sep"></div>`,
    })
    class Host {
      readonly name = 'sep'
    }
    await render(Host)
    const sep = screen.getByTestId('sep')
    expect(sep).toHaveAttribute('role', 'separator')
    expect(sep).toHaveAttribute('aria-orientation', 'horizontal')
    expect(sep).toHaveAttribute('data-orientation', 'horizontal')
    expect(sep).not.toHaveAttribute('baseseparator')
  })

  it('follows the orientation input and keeps the consumer class', async () => {
    const orientation = signal<'horizontal' | 'vertical'>('vertical')
    @Component({
      imports: [Separator],
      template: `<div
        hamurSeparator
        class="native"
        [orientation]="orientation()"
        [className]="className"
        data-testid="sep"
      ></div>`,
    })
    class Host {
      orientation = orientation
      className = (state: { orientation: string }) => state.orientation
    }
    await render(Host)
    const sep = screen.getByTestId('sep')
    expect(sep).toHaveAttribute('aria-orientation', 'vertical')
    expect(sep).toHaveAttribute('data-orientation', 'vertical')
    expect(sep).toHaveClass('native', 'vertical')
    orientation.set('horizontal')
    await flush()
    expect(sep).toHaveAttribute('aria-orientation', 'horizontal')
    expect(sep).toHaveClass('native', 'horizontal')
  })

  it('renders on a directive that extends it', async () => {
    @Directive({ selector: '[subSeparator]' })
    class SubSeparator extends Separator {}
    @Component({
      imports: [SubSeparator],
      template: `<div subSeparator orientation="vertical" data-testid="sep"></div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('sep')).toHaveAttribute('role', 'separator')
    expect(screen.getByTestId('sep')).toHaveAttribute('data-orientation', 'vertical')
  })
})
