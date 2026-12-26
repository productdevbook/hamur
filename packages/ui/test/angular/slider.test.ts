import { afterEach, describe, expect, it } from 'vitest'
import { Slider } from '../../angular/slider/slider.ts'
import * as styles from '../../styles/slider.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { renderTemplate, slot } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

function thumbs() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="slider-thumb"]')]
}

describe('Slider', () => {
  it('renders the Base UI slider parts with their data-slot and classes, class last', async () => {
    await renderTemplate([Slider], `<div uiSlider [defaultValue]="[40]" [class]="'mt-7'"></div>`)
    const root = slot('slider')!
    expect(classes(root)).toEqual(classesOf(cn(styles.sliderClassName, 'mt-7')))
    expect(classes(slot('slider-track')!)).toEqual(classesOf(styles.sliderTrackClassName))
    expect(classes(slot('slider-range')!)).toEqual(classesOf(styles.sliderRangeClassName))
    expect(classes(thumbs()[0])).toEqual(classesOf(styles.sliderThumbClassName))
    const control = slot('slider-track')!.parentElement!
    expect(classes(control)).toEqual(classesOf(styles.sliderControlClassName))
  })

  it.each([
    { name: 'a number', attributes: `[defaultValue]="40"`, count: 1 },
    { name: 'one value', attributes: `[defaultValue]="[40]"`, count: 1 },
    { name: 'a scalar default', attributes: `[defaultValue]="40"`, count: 1 },
    { name: 'a controlled scalar', attributes: `[value]="40"`, count: 1 },
    { name: 'a range', attributes: `[defaultValue]="[20, 80]"`, count: 2 },
    { name: 'no value (min and max)', attributes: '', count: 2 },
  ])('renders one thumb per value for $name', async ({ attributes, count }) => {
    await renderTemplate([Slider], `<div uiSlider ${attributes}></div>`)
    expect(thumbs()).toHaveLength(count)
  })

  it.each([
    { orientation: undefined, expected: 'horizontal' },
    { orientation: 'vertical' as const, expected: 'vertical' },
  ])(
    'orientation=$orientation sets data-orientation="$expected", which the classes key on',
    async ({ orientation, expected }) => {
      const attribute = orientation ? ` orientation="${orientation}"` : ''
      await renderTemplate([Slider], `<div uiSlider [defaultValue]="[40]"${attribute}></div>`)
      expect(slot('slider')!.getAttribute('data-orientation')).toBe(expected)
      expect(slot('slider-track')!.getAttribute('data-orientation')).toBe(expected)
      expect(styles.sliderTrackClassName).toContain(`data-[orientation=${expected}]:`)
    },
  )

  it('moves the thumb with the keyboard through the Base UI slider', async () => {
    await renderTemplate([Slider], `<div uiSlider [defaultValue]="[40]"></div>`)
    const input = thumbs()[0].querySelector('input')!
    expect(input.getAttribute('aria-valuenow')).toBe('40')
    input.focus()
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await flush()
    expect(input.getAttribute('aria-valuenow')).toBe('41')
  })

  // An inset (`edge`) thumb is placed by measuring the control; a centered one at its percent.
  it.each([
    { name: "React's edge alignment unbound", attributes: '', inset: 'var(--position)' },
    { name: 'a bound thumbAlignment', attributes: ' thumbAlignment="center"', inset: '30%' },
  ])('aligns the thumb with $name', async ({ attributes, inset }) => {
    await renderTemplate([Slider], `<div uiSlider [defaultValue]="[30]"${attributes}></div>`)
    await flush()
    expect(thumbs()[0].style.insetInlineStart).toBe(inset)
  })
})
