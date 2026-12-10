import { Component, Directive, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { ColorPicker, ColorPickerPositioner } from '../src/color-picker'
import { PopoverPositioner, provideDefaultInputs } from '../src/popover'
import { flush, render, screen } from './helpers'

const BLUE = '#6699cc'

const POPUP = `<ng-template hamurColorPickerPortal>
  <div hamurColorPickerPositioner>
    <div hamurColorPickerPopup data-testid="popup">
      <div hamurColorPickerArea><div hamurColorPickerAreaThumb data-testid="thumb"></div></div>
      <div hamurColorPickerChannelSlider channel="hue">
        <div hamurColorPickerChannelSliderThumb data-testid="hue-thumb"></div>
      </div>
      <input hamurColorPickerInput data-testid="input" />
      <input hamurColorPickerChannelInput channel="red" data-testid="red" />
      <button hamurColorPickerClose>Done</button>
    </div>
  </div>
</ng-template>`

describe('ColorPicker smoke', () => {
  it('opens from the trigger, changes the color with the keys and submits it', async () => {
    const onValueChange = vi.fn()
    @Component({
      imports: [ColorPicker],
      template: `<form data-testid="form">
        <div
          hamurColorPickerRoot
          aria-label="Background"
          locale="en-US"
          name="color"
          [defaultValue]="blue"
          (valueChange)="onValueChange($event)"
        >
          <button hamurColorPickerTrigger data-testid="trigger">
            <div hamurColorPickerSwatch data-testid="swatch"></div>
          </button>
          ${POPUP}
        </div>
      </form>`,
    })
    class Host {
      blue = BLUE
      onValueChange = onValueChange
    }
    const { user } = await render(Host)
    const form = screen.getByTestId('form') as HTMLFormElement
    expect(Array.from(new FormData(form).entries())).toEqual([['color', BLUE]])
    expect(screen.getByRole('group', { name: 'Background' })).not.toBe(null)
    expect(screen.getByTestId('swatch')).toHaveAttribute('role', 'img')

    await user.click(screen.getByTestId('trigger'))
    await flush()
    const x = screen.getByTestId('thumb').querySelector('input[aria-orientation="horizontal"]')!
    expect(document.activeElement).toBe(x)
    expect(screen.getByTestId('red')).toHaveAccessibleName('Red')
    expect((screen.getByTestId('red') as HTMLInputElement).value).toBe('102')

    await user.keyboard('{ArrowRight}')
    await flush()
    const [{ value, details }] = onValueChange.mock.calls[0]
    expect(value).not.toBe(BLUE)
    expect(details.reason).toBe('keyboard')
    expect((screen.getByTestId('input') as HTMLInputElement).value).toBe(value)
    expect(Array.from(new FormData(form).entries())).toEqual([['color', value]])

    await user.click(screen.getByRole('button', { name: 'Done' }))
    await flush()
    expect(screen.queryByTestId('popup')).toBe(null)
  })

  it('keeps the name of a Trigger given text or aria-label from the start', async () => {
    @Component({
      imports: [ColorPicker],
      template: `<div
          hamurColorPickerRoot
          aria-label="Background"
          [defaultValue]="blue"
          [getColorName]="ocean"
        >
          <button hamurColorPickerTrigger data-testid="generated"></button>
        </div>
        <div
          hamurColorPickerRoot
          aria-label="Background"
          [defaultValue]="blue"
          [getColorName]="ocean"
        >
          <button hamurColorPickerTrigger data-testid="text">{{ text() }}</button>
        </div>
        <div
          hamurColorPickerRoot
          aria-label="Background"
          [defaultValue]="blue"
          [getColorName]="ocean"
        >
          <button hamurColorPickerTrigger aria-label="Paint" data-testid="label"></button>
        </div>`,
    })
    class Host {
      blue = BLUE
      ocean = () => 'Ocean'
      text = signal('Pick')
    }
    const { component } = await render(Host)
    expect(screen.getByTestId('generated')).toHaveAccessibleName('Choose color, Ocean')
    expect(screen.getByTestId('text')).toHaveAccessibleName('Pick')
    expect(screen.getByTestId('label')).toHaveAccessibleName('Paint')
    component.text.set('')
    await flush()
    expect(screen.getByTestId('text')).toHaveAccessibleName('Choose color, Ocean')
  })

  it('takes the sideOffset a wrapping directive gives the popover positioner when it is unbound', async () => {
    @Directive({
      selector: '[offsetPositioner]',
      hostDirectives: [{ directive: ColorPickerPositioner, inputs: ['sideOffset'] }],
      providers: [provideDefaultInputs(PopoverPositioner, { sideOffset: 4 })],
    })
    class OffsetPositioner {}
    @Component({
      imports: [ColorPicker, OffsetPositioner],
      template: `<div
        hamurColorPickerRoot
        aria-label="Background"
        [defaultValue]="blue"
        defaultOpen
      >
        <button hamurColorPickerTrigger>Open</button>
        <ng-template hamurColorPickerPortal>
          <div offsetPositioner data-testid="positioner">
            <div hamurColorPickerPopup></div>
          </div>
        </ng-template>
      </div>`,
    })
    class Host {
      blue = BLUE
    }
    await render(Host)
    await vi.waitFor(async () => {
      await flush()
      const transform = screen.getByTestId('positioner').style.transform
      const y = Number(/translate\(.+?, (-?[\d.]+)px\)/.exec(transform)?.[1])
      expect(y).toBeCloseTo(screen.getByText('Open').getBoundingClientRect().bottom + 4, 0)
    })
  })
})
