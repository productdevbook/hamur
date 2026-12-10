import type { VNode } from 'vue'
import { h } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/color-picker.ts'
import { cn } from '../../styles/utils.ts'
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
} from '../../vue/color-picker'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

afterEach(unmountAll)

const inRoot = (child: VNode) =>
  h(ColorPicker, { 'aria-label': 'Background', defaultValue: '#3366ff' }, () => child)

describe('ColorPicker', () => {
  itRendersParts([
    {
      name: 'ColorPicker',
      Component: ColorPicker,
      slot: 'color-picker',
      tag: 'div',
      className: styles.colorPickerClassName,
    },
    {
      name: 'ColorPickerArea',
      Component: ColorPickerArea,
      wrap: inRoot,
      slot: 'color-picker-area',
      tag: 'div',
      className: styles.colorPickerAreaClassName,
    },
    {
      name: 'ColorPickerChannelSlider',
      Component: ColorPickerChannelSlider,
      props: { channel: 'hue' },
      wrap: inRoot,
      slot: 'color-picker-channel-slider',
      tag: 'div',
      className: styles.colorPickerChannelSliderClassName,
    },
    {
      name: 'ColorPickerWheel',
      Component: ColorPickerWheel,
      wrap: inRoot,
      slot: 'color-picker-wheel',
      tag: 'div',
      className: styles.colorPickerWheelClassName,
    },
    {
      name: 'ColorPickerInput',
      Component: ColorPickerInput,
      wrap: inRoot,
      slot: 'color-picker-input',
      tag: 'input',
      className: styles.colorPickerInputClassName,
    },
    {
      name: 'ColorPickerChannelInput',
      Component: ColorPickerChannelInput,
      props: { channel: 'red' },
      wrap: inRoot,
      slot: 'color-picker-channel-input',
      tag: 'input',
      className: styles.colorPickerChannelInputClassName,
    },
    {
      name: 'ColorPickerSwatch',
      Component: ColorPickerSwatch,
      wrap: inRoot,
      slot: 'color-picker-swatch',
      tag: 'div',
      className: styles.colorPickerSwatchClassName,
    },
    {
      name: 'ColorPickerValue',
      Component: ColorPickerValue,
      wrap: inRoot,
      slot: 'color-picker-value',
      tag: 'span',
      className: styles.colorPickerValueClassName,
    },
  ])

  it('draws the thumbs as rings inside the surfaces, each with its range inputs', async () => {
    await render(() =>
      h(ColorPicker, { 'aria-label': 'Background', defaultValue: '#3366ff' }, () => [
        h(ColorPickerArea, null, () => h(ColorPickerAreaThumb)),
        h(ColorPickerChannelSlider, { channel: 'hue' }, () => h(ColorPickerChannelSliderThumb)),
        h(ColorPickerWheel, null, () => h(ColorPickerWheelThumb)),
      ]),
    )
    expect(slot('color-picker-area-thumb')!.getAttribute('class')).toBe(
      styles.colorPickerAreaThumbClassName,
    )
    expect(slot('color-picker-channel-slider-thumb')!.getAttribute('class')).toBe(
      styles.colorPickerChannelSliderThumbClassName,
    )
    expect(slot('color-picker-wheel-thumb')!.getAttribute('class')).toBe(
      styles.colorPickerWheelThumbClassName,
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
    await render(() =>
      h(ColorPicker, { 'aria-label': 'Background', defaultValue: '#3366ff' }, () =>
        h(ColorPickerTrigger),
      ),
    )
    const trigger = slot('color-picker-trigger')!
    expect(trigger.getAttribute('class')).toBe(cn(buttonVariants({ variant: 'outline' })))
    expect(trigger.getAttribute('aria-label')).toMatch(/^Choose color, /)
    const swatch = trigger.querySelector('span')!
    expect(swatch.getAttribute('aria-hidden')).toBe('true')
    expect(swatch.getAttribute('class')).toBe(styles.colorPickerTriggerSwatchClassName)
    expect(slot('color-picker')!.style.getPropertyValue('--color')).not.toBe('')
  })

  it('styles the popup parts, Close a button and EyeDropper an icon button named by Base UI', async () => {
    await render(() =>
      h(
        ColorPicker,
        { 'aria-label': 'Background', defaultOpen: true, defaultValue: '#3366ff' },
        () => [
          h(ColorPickerTrigger),
          h(ColorPickerPortal, null, () =>
            h(ColorPickerPositioner, null, () =>
              h(ColorPickerPopup, null, () => [h(ColorPickerEyeDropper), h(ColorPickerClose)]),
            ),
          ),
        ],
      ),
    )
    expect(slot('color-picker-positioner')!.getAttribute('class')).toBe(
      styles.colorPickerPositionerClassName,
    )
    const popup = slot('color-picker-popup')!
    expect(popup.getAttribute('role')).toBe('dialog')
    expect(popup.getAttribute('class')).toBe(styles.colorPickerPopupClassName)
    expect(slot('color-picker-close')!.textContent).toBe('Done')
    expect(slot('color-picker-close')!.getAttribute('class')).toBe(
      cn(buttonVariants({ variant: 'outline', size: 'sm' }), styles.colorPickerCloseClassName),
    )
    const dropper = slot('color-picker-eye-dropper')!
    expect(dropper.getAttribute('aria-label')).toBe('Pick a color from the screen')
    expect(dropper.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    expect(dropper.getAttribute('class')).toBe(
      cn(
        buttonVariants({ variant: 'outline', size: 'icon' }),
        styles.colorPickerEyeDropperClassName,
      ),
    )
  })
})
