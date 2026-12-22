import { h } from 'vue'
import { describe, expect, it } from 'vitest'
import { renderToString } from './upstream/helpers'
import { Slider } from '../src/slider'

describe('Slider.Label', () => {
  const slider = (label: boolean) => () =>
    h(Slider.Root, { defaultValue: 30 }, () => [
      label ? h(Slider.Label, null, () => 'Volume') : null,
      h(Slider.Control, null, () => h(Slider.Track, null, () => h(Slider.Thumb))),
    ])

  it('names the input in the server markup and keeps the id through the hydration', async () => {
    const { container, hydrate } = await renderToString(slider(true))
    const input = container.querySelector('input[type="range"]')!
    const id = input.getAttribute('aria-labelledby')
    expect(id).toBeTruthy()
    expect(document.getElementById(id!)?.textContent).toBe('Volume')

    await hydrate()

    expect(input.isConnected).toBe(true)
    expect(input.getAttribute('aria-labelledby')).toBe(id)
    expect(container.querySelector('[role="group"]')!.getAttribute('aria-labelledby')).toBe(id)
  })

  it('names no absent label in the server markup', async () => {
    const { html } = await renderToString(slider(false))
    expect(html).not.toContain('aria-labelledby')
  })
})

describe('Slider.Root prop: thumbAlignment', () => {
  // BN-276: with `edge`, the pre-hydration script moves the thumbs and the indicator before Vue
  // hydrates. jsdom does not run a script set through `innerHTML`, so the test writes what the
  // script writes.
  it('hydrates an edge slider whose server markup the pre-hydration script moved', async () => {
    const { container, hydrate } = await renderToString(() =>
      h(Slider.Root, { defaultValue: [20, 60], thumbAlignment: 'edge' }, () =>
        h(Slider.Control, null, () =>
          h(Slider.Track, null, () => [
            h(Slider.Indicator, { 'data-testid': 'indicator' }),
            h(Slider.Thumb, { index: 0, 'data-testid': 'thumb' }),
            h(Slider.Thumb, { index: 1 }),
          ]),
        ),
      ),
    )
    const indicator = container.querySelector<HTMLElement>('[data-testid="indicator"]')!
    const thumbs = container.querySelectorAll<HTMLElement>('[data-index]')
    expect(container.querySelector('script')).not.toBe(null)
    expect(indicator.getAttribute('data-allow-mismatch')).toBe('style')

    thumbs.forEach((thumb, index) => {
      thumb.style.setProperty('--position', `${index === 0 ? 22 : 58}%`)
      thumb.style.removeProperty('visibility')
    })
    indicator.style.setProperty('--start-position', '22%')
    indicator.style.setProperty('--end-position', '58%')
    indicator.style.setProperty('--relative-size', '36%')
    indicator.style.removeProperty('visibility')

    await hydrate()

    expect(indicator.hasAttribute('data-allow-mismatch')).toBe(false)
    expect(thumbs[0].hasAttribute('data-allow-mismatch')).toBe(false)
  })
})
