import { Component, signal } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { ColorSwatch } from '../src/color-swatch'
import { flush, render, screen } from './helpers'

describe('ColorSwatch smoke', () => {
  it('names the color and follows a bound color', async () => {
    @Component({
      imports: [ColorSwatch],
      template: `<div hamurColorSwatchRoot data-testid="swatch" [color]="color()"></div>
        <div hamurColorSwatchRoot aria-label="Brand" data-testid="named" color="red"></div>`,
    })
    class Host {
      color = signal<string | undefined>('#ff0000')
    }
    const { component } = await render(Host)
    const swatch = screen.getByTestId('swatch')
    expect(swatch).toHaveAttribute('role', 'img')
    expect(swatch).not.toHaveAttribute('hamurColorSwatchRoot')
    const red = swatch.getAttribute('aria-label')
    expect(red).toBeTruthy()
    expect(screen.getByTestId('named')).toHaveAccessibleName('Brand')

    component.color.set(undefined)
    await flush()
    expect(swatch.getAttribute('aria-label')).not.toBe(red)
    expect(swatch).toHaveAttribute('data-empty')
  })
})
