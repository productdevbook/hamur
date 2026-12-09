import { Component } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { VisuallyHidden, visuallyHiddenCssText, visuallyHiddenStyle } from '../src/visually-hidden'
import { render, screen } from './helpers'

describe('VisuallyHidden smoke', () => {
  it('writes the hidden style on the host and keeps it in the accessibility tree', async () => {
    @Component({
      imports: [VisuallyHidden],
      template: `<button type="button">
        <span hamurVisuallyHidden data-testid="hidden">Settings</span>
      </button>`,
    })
    class Host {
      readonly label = 'Settings'
    }
    await render(Host)
    const hidden = screen.getByTestId('hidden')
    expect(hidden.style.position).toBe('absolute')
    expect(hidden.style.width).toBe('1px')
    expect(hidden.style.clipPath).toBe('inset(50%)')
    expect(hidden).not.toHaveAttribute('aria-hidden')
    expect(hidden).not.toHaveAttribute('basevisuallyhidden')
    expect(screen.getByRole('button', { name: 'Settings' })).toBeInTheDocument()
  })

  it('merges the app style over the hidden style and calls the functions with the empty state', async () => {
    const seen: object[] = []
    @Component({
      imports: [VisuallyHidden],
      template: `<h2
        hamurVisuallyHidden
        [className]="className"
        [styleFn]="styleFn"
        data-testid="hidden"
      >
        Title
      </h2>`,
    })
    class Host {
      className = (state: object) => {
        seen.push(state)
        return 'extra'
      }
      styleFn = (state: object) => {
        seen.push(state)
        return { position: 'static' }
      }
    }
    await render(Host)
    const hidden = screen.getByTestId('hidden')
    expect(hidden).toHaveClass('extra')
    expect(hidden.style.position).toBe('static')
    expect(hidden.style.width).toBe('1px')
    expect(seen.every((state) => Object.keys(state).length === 0)).toBe(true)
    expect(screen.getByRole('heading', { name: 'Title' })).toBe(hidden)
  })

  it('exports the style as a frozen object and as css text', () => {
    expect(Object.isFrozen(visuallyHiddenStyle)).toBe(true)
    expect(visuallyHiddenCssText).toContain('clip-path: inset(50%)')
  })
})
