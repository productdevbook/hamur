import { afterEach, describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { Slider } from '../../react/slider.tsx'
import * as styles from '../../styles/slider.ts'
import { cn } from '../../styles/utils.ts'
import { slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

function thumbs() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="slider-thumb"]')]
}

describe('Slider', () => {
  it('renders the Base UI slider parts with their data-slot and classes, className last', async () => {
    await render(<Slider defaultValue={[40]} className="mt-7" />)
    const root = slot('slider')!
    expect(root.getAttribute('class')).toBe(cn(styles.sliderClassName, 'mt-7'))
    expect(slot('slider-track')!.getAttribute('class')).toBe(styles.sliderTrackClassName)
    expect(slot('slider-range')!.getAttribute('class')).toBe(styles.sliderRangeClassName)
    expect(thumbs()[0].getAttribute('class')).toBe(styles.sliderThumbClassName)
    const control = slot('slider-track')!.parentElement!
    expect(control.getAttribute('class')).toBe(styles.sliderControlClassName)
  })

  it('renders each range value in the server HTML before the thumbs mount', () => {
    const html = renderToStaticMarkup(<Slider defaultValue={[20, 80]} />)
    const page = new DOMParser().parseFromString(html, 'text/html')
    const inputs = page.querySelectorAll('input[type="range"]')
    expect(Array.from(inputs, (input) => input.getAttribute('aria-valuenow'))).toEqual(['20', '80'])
    expect(Array.from(inputs, (input) => input.getAttribute('value'))).toEqual(['20', '80'])
  })

  it.each([
    { name: 'a number', props: { defaultValue: 40 }, count: 1 },
    { name: 'one value', props: { defaultValue: [40] }, count: 1 },
    { name: 'a scalar default', props: { defaultValue: 40 }, count: 1 },
    { name: 'a controlled scalar', props: { value: 40 }, count: 1 },
    { name: 'a range', props: { defaultValue: [20, 80] }, count: 2 },
    { name: 'no value (min and max)', props: {}, count: 2 },
  ])('renders one thumb per value for $name', async ({ props, count }) => {
    await render(<Slider {...props} />)
    expect(thumbs()).toHaveLength(count)
  })

  it.each([
    { orientation: undefined, expected: 'horizontal' },
    { orientation: 'vertical' as const, expected: 'vertical' },
  ])(
    'orientation=$orientation sets data-orientation="$expected", which the classes key on',
    async ({ orientation, expected }) => {
      await render(<Slider defaultValue={[40]} orientation={orientation} />)
      expect(slot('slider')!.getAttribute('data-orientation')).toBe(expected)
      expect(slot('slider-track')!.getAttribute('data-orientation')).toBe(expected)
      expect(styles.sliderTrackClassName).toContain(`data-[orientation=${expected}]:`)
    },
  )

  it('moves the thumb with the keyboard through the Base UI slider', async () => {
    await render(<Slider defaultValue={[40]} />)
    const input = thumbs()[0].querySelector('input')!
    expect(input.getAttribute('aria-valuenow')).toBe('40')
    await interact(() => {
      input.focus()
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    })
    expect(input.getAttribute('aria-valuenow')).toBe('41')
  })
})
