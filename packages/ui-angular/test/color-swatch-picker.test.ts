import { Component } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { ColorSwatchPicker } from '../src/color-swatch-picker'
import { flush, render, screen } from './helpers'

describe('ColorSwatchPicker smoke', () => {
  it('checks an item with the keys and submits its color', async () => {
    const onValueChange = vi.fn()
    @Component({
      imports: [ColorSwatchPicker],
      template: `<form data-testid="form">
        <div
          hamurColorSwatchPickerRoot
          aria-label="Presets"
          name="color"
          defaultValue="#ff0000"
          (valueChange)="onValueChange($event)"
        >
          <span hamurColorSwatchPickerItem value="#ff0000" aria-label="Red"></span>
          <span hamurColorSwatchPickerItem value="#00ff00" aria-label="Green"></span>
          <span hamurColorSwatchPickerItem value="#0000ff" aria-label="Blue"></span>
        </div>
      </form>`,
    })
    class Host {
      onValueChange = onValueChange
    }
    const { user } = await render(Host)
    const form = screen.getByTestId('form') as HTMLFormElement
    expect(screen.getByRole('radiogroup', { name: 'Presets' })).not.toBe(null)
    const red = screen.getByRole('radio', { name: 'Red' })
    const green = screen.getByRole('radio', { name: 'Green' })
    expect(red).toHaveAttribute('aria-checked', 'true')
    expect(red).toHaveAttribute('data-checked')
    expect(Array.from(new FormData(form).entries())).toEqual([['color', '#ff0000']])

    await user.click(red)
    await user.keyboard('{ArrowRight}')
    await flush()
    expect(document.activeElement).toBe(green)
    expect(green).toHaveAttribute('aria-checked', 'true')
    expect(red).toHaveAttribute('data-unchecked')
    expect(onValueChange.mock.calls.at(-1)![0].value).toBe('#00ff00')
    expect(Array.from(new FormData(form).entries())).toEqual([['color', '#00ff00']])
  })
})
