import { h, nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/slider.ts'
import { cn } from '../../styles/utils.ts'
import { Slider } from '../../vue/slider'
import { unmountAll } from './mount.ts'
import { render, slot } from './parts.ts'

afterEach(unmountAll)

function thumbs() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="slider-thumb"]')]
}

describe('Slider', () => {
  it('renders the Base UI slider parts with their data-slot and classes, class last', async () => {
    await render(() => h(Slider, { defaultValue: [40], class: 'mt-7' }))
    const root = slot('slider')!
    expect(root.getAttribute('class')).toBe(cn(styles.sliderClassName, 'mt-7'))
    expect(slot('slider-track')!.getAttribute('class')).toBe(styles.sliderTrackClassName)
    expect(slot('slider-range')!.getAttribute('class')).toBe(styles.sliderRangeClassName)
    expect(thumbs()[0].getAttribute('class')).toBe(styles.sliderThumbClassName)
    const control = slot('slider-track')!.parentElement!
    expect(control.getAttribute('class')).toBe(styles.sliderControlClassName)
  })

  it.each([
    { name: 'a number', props: { defaultValue: 40 }, count: 1 },
    { name: 'one value', props: { defaultValue: [40] }, count: 1 },
    { name: 'a scalar default', props: { defaultValue: 40 }, count: 1 },
    { name: 'a controlled scalar', props: { value: 40 }, count: 1 },
    { name: 'a range', props: { defaultValue: [20, 80] }, count: 2 },
    { name: 'a controlled range', props: { value: [20, 50, 80] }, count: 3 },
    { name: 'no value (min and max)', props: {}, count: 2 },
  ])('renders one thumb per value for $name', async ({ props, count }) => {
    await render(() => h(Slider, props))
    expect(thumbs()).toHaveLength(count)
  })

  it.each([
    { orientation: undefined, expected: 'horizontal' },
    { orientation: 'vertical' as const, expected: 'vertical' },
  ])(
    'orientation=$orientation sets data-orientation="$expected", which the classes key on',
    async ({ orientation, expected }) => {
      await render(() => h(Slider, { defaultValue: [40], orientation }))
      expect(slot('slider')!.getAttribute('data-orientation')).toBe(expected)
      expect(slot('slider-track')!.getAttribute('data-orientation')).toBe(expected)
      expect(styles.sliderTrackClassName).toContain(`data-[orientation=${expected}]:`)
    },
  )

  it('moves the thumb with the keyboard through the Base UI slider', async () => {
    await render(() => h(Slider, { defaultValue: [40] }))
    const input = thumbs()[0].querySelector('input')!
    expect(input.getAttribute('aria-valuenow')).toBe('40')
    input.focus()
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await nextTick()
    expect(input.getAttribute('aria-valuenow')).toBe('41')
  })
})
