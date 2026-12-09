// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ColorPicker,
  ColorPickerArea,
  ColorPickerAreaThumb,
  ColorPickerChannelInput,
  ColorPickerChannelSlider,
  ColorPickerChannelSliderThumb,
  ColorPickerClose,
  ColorPickerEyeDropper,
  ColorPickerInput,
  ColorPickerPopup,
  ColorPickerPortal,
  ColorPickerPositioner,
  ColorPickerSwatch,
  ColorPickerTrigger,
  ColorPickerValue,
  ColorPickerWheel,
  ColorPickerWheelThumb,
} from '../../angular/color-picker/color-picker.ts'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/color-picker.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { placed, sideOffsetOf } from './positioning.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  ColorPicker,
  ColorPickerArea,
  ColorPickerAreaThumb,
  ColorPickerChannelInput,
  ColorPickerChannelSlider,
  ColorPickerChannelSliderThumb,
  ColorPickerClose,
  ColorPickerEyeDropper,
  ColorPickerInput,
  ColorPickerPopup,
  ColorPickerPortal,
  ColorPickerPositioner,
  ColorPickerSwatch,
  ColorPickerTrigger,
  ColorPickerValue,
  ColorPickerWheel,
  ColorPickerWheelThumb,
]

const inRoot = (child: string) =>
  `<div uiColorPicker aria-label="Background" defaultValue="#3366ff">${child}</div>`

function popup(attributes = '') {
  return renderTemplate(
    parts,
    `<div uiColorPicker aria-label="Background" [defaultOpen]="true" defaultValue="#3366ff">
      <button uiColorPickerTrigger></button>
      <ng-template uiColorPickerPortal>
        <div uiColorPickerPositioner ${attributes}>
          <div uiColorPickerPopup>
            <button uiColorPickerEyeDropper></button>
            <button uiColorPickerClose></button>
          </div>
        </div>
      </ng-template>
    </div>`,
  )
}

function opened() {
  return vi.waitFor(async () => {
    await flush()
    const element = slot('color-picker-popup')
    expect(element).not.toBe(null)
    return element!
  })
}

describe('ColorPicker', () => {
  itRendersParts([
    {
      name: 'ColorPicker',
      imports: parts,
      template: `<div uiColorPicker class="mt-7"></div>`,
      slot: 'color-picker',
      tag: 'div',
      className: styles.colorPickerClassName,
    },
    {
      name: 'ColorPickerArea',
      imports: parts,
      template: inRoot(`<div uiColorPickerArea class="mt-7"></div>`),
      slot: 'color-picker-area',
      tag: 'div',
      className: styles.colorPickerAreaClassName,
    },
    {
      name: 'ColorPickerChannelSlider',
      imports: parts,
      template: inRoot(`<div uiColorPickerChannelSlider channel="hue" class="mt-7"></div>`),
      slot: 'color-picker-channel-slider',
      tag: 'div',
      className: styles.colorPickerChannelSliderClassName,
    },
    {
      name: 'ColorPickerWheel',
      imports: parts,
      template: inRoot(`<div uiColorPickerWheel class="mt-7"></div>`),
      slot: 'color-picker-wheel',
      tag: 'div',
      className: styles.colorPickerWheelClassName,
    },
    {
      name: 'ColorPickerInput',
      imports: parts,
      template: inRoot(`<input uiColorPickerInput class="mt-7" />`),
      slot: 'color-picker-input',
      tag: 'input',
      className: styles.colorPickerInputClassName,
    },
    {
      name: 'ColorPickerChannelInput',
      imports: parts,
      template: inRoot(`<input uiColorPickerChannelInput channel="red" class="mt-7" />`),
      slot: 'color-picker-channel-input',
      tag: 'input',
      className: styles.colorPickerChannelInputClassName,
    },
    {
      name: 'ColorPickerSwatch',
      imports: parts,
      template: inRoot(`<div uiColorPickerSwatch class="mt-7"></div>`),
      slot: 'color-picker-swatch',
      tag: 'div',
      className: styles.colorPickerSwatchClassName,
    },
    {
      name: 'ColorPickerValue',
      imports: parts,
      template: inRoot(`<span uiColorPickerValue class="mt-7"></span>`),
      slot: 'color-picker-value',
      tag: 'span',
      className: styles.colorPickerValueClassName,
    },
  ])

  it('draws the thumbs as rings inside the surfaces, each with its range inputs', async () => {
    await renderTemplate(
      parts,
      inRoot(`
        <div uiColorPickerArea><div uiColorPickerAreaThumb></div></div>
        <div uiColorPickerChannelSlider channel="hue"><div uiColorPickerChannelSliderThumb></div></div>
        <div uiColorPickerWheel><div uiColorPickerWheelThumb></div></div>
      `),
    )
    expect(classes(slot('color-picker-area-thumb')!)).toEqual(
      classesOf(styles.colorPickerAreaThumbClassName),
    )
    expect(classes(slot('color-picker-channel-slider-thumb')!)).toEqual(
      classesOf(styles.colorPickerChannelSliderThumbClassName),
    )
    expect(classes(slot('color-picker-wheel-thumb')!)).toEqual(
      classesOf(styles.colorPickerWheelThumbClassName),
    )
    expect(slot('color-picker-area-thumb')!.querySelectorAll('input[type="range"]')).toHaveLength(2)
    expect(slot('color-picker-area')!.style.getPropertyValue('--area-background')).not.toBe('')
    expect(
      slot('color-picker-channel-slider')!.style.getPropertyValue('--channel-gradient'),
    ).toMatch(/linear-gradient/)
    expect(slot('color-picker-wheel')!.style.getPropertyValue('--wheel-gradient')).toMatch(
      /conic-gradient/,
    )
  })

  it('shows the color in the Trigger and names it by the color', async () => {
    await renderTemplate(parts, inRoot(`<button uiColorPickerTrigger></button>`))
    const trigger = slot('color-picker-trigger')!
    expect(classes(trigger)).toEqual(classesOf(cn(buttonVariants({ variant: 'outline' }))))
    expect(trigger.getAttribute('aria-label')).toMatch(/^Choose color, /)
    const swatch = trigger.querySelector('span')!
    expect(swatch.getAttribute('aria-hidden')).toBe('true')
    expect(classes(swatch)).toEqual(classesOf(styles.colorPickerTriggerSwatchClassName))
    expect(slot('color-picker')!.style.getPropertyValue('--color')).not.toBe('')
  })

  it('styles the popup parts, Close a button and EyeDropper an icon button named by Base UI', async () => {
    await popup()
    const popupElement = await opened()
    expect(classes(slot('color-picker-positioner')!)).toEqual(
      classesOf(styles.colorPickerPositionerClassName),
    )
    expect(popupElement.getAttribute('role')).toBe('dialog')
    expect(classes(popupElement)).toEqual(classesOf(styles.colorPickerPopupClassName))
    expect(slot('color-picker-close')!.textContent!.trim()).toBe('Done')
    expect(classes(slot('color-picker-close')!)).toEqual(
      classesOf(
        cn(buttonVariants({ variant: 'outline', size: 'sm' }), styles.colorPickerCloseClassName),
      ),
    )
    const dropper = slot('color-picker-eye-dropper')!
    expect(dropper.getAttribute('aria-label')).toBe('Pick a color from the screen')
    expect(dropper.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    expect(classes(dropper)).toEqual(
      classesOf(
        cn(
          buttonVariants({ variant: 'outline', size: 'icon' }),
          styles.colorPickerEyeDropperClassName,
        ),
      ),
    )
  })

  it.each([
    { name: "React's sideOffset of 4 unbound", attributes: '', offset: 4 },
    { name: 'a bound sideOffset', attributes: '[sideOffset]="3"', offset: 3 },
  ])('places the popup with $name', async ({ attributes, offset }) => {
    await popup(attributes)
    const positioner = await placed(() => slot('color-picker-positioner'))
    expect(sideOffsetOf(positioner)).toBe(offset)
  })
})
