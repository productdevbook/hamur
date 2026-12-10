import { Component, signal } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { ColorPicker } from '../src/color-picker'
import { ColorSwatch } from '../src/color-swatch'
import { flush, render, screen } from './helpers'

describe('ColorSwatch idioms', () => {
  it('exposes the directive through exportAs', async () => {
    @Component({
      imports: [ColorSwatch],
      template: `<div hamurColorSwatchRoot #a="hamurColorSwatchRoot" color="#ff000080"></div>
        <output data-testid="out">{{ a ? 'yes' : 'no' }}</output>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('out').textContent).toBe('yes')
  })

  it('keeps what the template wrote and applies className and styleFn', async () => {
    const color = signal('#ff0000')
    @Component({
      imports: [ColorSwatch],
      template: `<div
        hamurColorSwatchRoot
        class="a"
        [class.b]="true"
        [style.width.px]="20"
        data-extra="x"
        [attr.data-bound]="color()"
        [color]="color()"
        [className]="className"
        [styleFn]="styleFn"
        data-testid="swatch"
      ></div>`,
    })
    class Host {
      color = color
      className = (state: { transparent: boolean }) => (state.transparent ? 'clear' : 'solid')
      styleFn = (state: { empty: boolean }) => ({ '--empty': state.empty ? '1' : '0' })
    }
    await render(Host)
    const swatch = screen.getByTestId('swatch')
    expect(swatch).toHaveClass('a', 'b', 'solid')
    expect(swatch.style.width).toBe('20px')
    expect(swatch.style.getPropertyValue('--empty')).toBe('0')
    expect(swatch).toHaveAttribute('data-extra', 'x')
    expect(swatch).toHaveAttribute('data-bound', '#ff0000')
    expect(swatch).toHaveAttribute('role', 'img')
    expect(swatch).not.toHaveAttribute('data-transparent')
    color.set('rgb(0 0 255 / 50%)')
    await flush()
    expect(swatch).toHaveClass('clear')
    expect(swatch).toHaveAttribute('data-transparent')
    expect(swatch.style.getPropertyValue('--color')).not.toBe('')
    expect(swatch.style.getPropertyValue('--color-opaque')).not.toBe('')
  })

  it('names the color with labels, getColorName and locale, and an author name wins', async () => {
    @Component({
      imports: [ColorSwatch],
      template: `<div hamurColorSwatchRoot color="#ff0000" data-testid="default"></div>
        <div hamurColorSwatchRoot color="#ff000080" locale="de-DE" data-testid="de"></div>
        <div hamurColorSwatchRoot color="#ff0000" [getColorName]="name" data-testid="named"></div>
        <div hamurColorSwatchRoot [color]="undefined" [labels]="labels" data-testid="empty"></div>
        <div hamurColorSwatchRoot color="#ff0000" aria-label="Brand" data-testid="label"></div>
        <div
          hamurColorSwatchRoot
          color="#ff0000"
          aria-labelledby="outside"
          data-testid="labelled"
        ></div>
        <p id="outside">Outside</p>`,
    })
    class Host {
      name = () => 'Mine'
      labels = { noColor: 'Nothing' }
    }
    await render(Host)
    const text = (id: string) => screen.getByTestId(id).getAttribute('aria-label')
    expect(text('default')).toBeTruthy()
    expect(text('de')!.replace(/\s/g, ' ')).toContain(
      new Intl.NumberFormat('de-DE', { style: 'percent' }).format(0.5).replace(/\s/g, ' '),
    )
    expect(text('named')).toBe('Mine')
    expect(text('empty')).toBe('Nothing')
    expect(text('label')).toBe('Brand')
    expect(screen.getByTestId('label')).toHaveAccessibleName('Brand')
    expect(screen.getByTestId('labelled')).not.toHaveAttribute('aria-label')
    expect(screen.getByTestId('labelled')).toHaveAttribute('aria-labelledby', 'outside')
  })

  it('shows the color of the ColorPicker it is in unless it has its own', async () => {
    @Component({
      imports: [ColorPicker, ColorSwatch],
      template: `<div hamurColorPickerRoot defaultValue="#00ff00" locale="en-US">
        <div hamurColorSwatchRoot data-testid="inherit"></div>
        <div hamurColorSwatchRoot color="#ff0000" data-testid="own"></div>
        <div hamurColorPickerSwatch data-testid="part"></div>
      </div>`,
    })
    class Host {}
    await render(Host)
    const inherited = screen.getByTestId('inherit')
    expect(inherited.getAttribute('aria-label')).toBeTruthy()
    expect(inherited.getAttribute('aria-label')).not.toBe(
      screen.getByTestId('own').getAttribute('aria-label'),
    )
    expect(screen.getByTestId('part').getAttribute('aria-label')).toBe(
      inherited.getAttribute('aria-label'),
    )
    expect(screen.getByTestId('part')).toHaveAttribute('role', 'img')
    expect(inherited.style.getPropertyValue('--color')).toBe(
      screen.getByTestId('part').style.getPropertyValue('--color'),
    )
  })
})
