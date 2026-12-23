import { mount, tick, unmount } from 'svelte'
import { fireEvent } from '@testing-library/dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import SliderFieldFixture from './fixtures/SliderFieldFixture.svelte'
import SliderFixture from './fixtures/SliderFixture.svelte'
import SliderValueFixture from './fixtures/SliderValueFixture.svelte'

const cleanups: (() => void)[] = []
afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup())
  // `warn` logs each message once.
  resetLogOnce()
})

async function flush() {
  await tick()
  await tick()
}

async function render(
  props: Record<string, unknown> = {},
  Component: typeof SliderFixture | typeof SliderFieldFixture = SliderFixture,
  target: HTMLElement = document.body,
) {
  const container = document.createElement('div')
  target.append(container)
  const app = mount(Component, { target: container, props })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await flush()
  const get = <T extends HTMLElement = HTMLElement>(id: string) =>
    container.querySelector<T>(`[data-testid="${id}"]`)!
  const control = container.querySelector<HTMLElement>('[data-testid="control"]')
  if (control) {
    control.getBoundingClientRect = () => new DOMRect(0, 0, 100, 10)
    // jsdom has no pointer capture.
    Object.defineProperties(control, {
      setPointerCapture: { configurable: true, value: () => {} },
      hasPointerCapture: { configurable: true, value: () => false },
      releasePointerCapture: { configurable: true, value: () => {} },
    })
  }
  return {
    container,
    get,
    control: control!,
    thumb: (index = 0) => get(`thumb-${index}`).querySelector('input')!,
  }
}

function key(input: HTMLElement, name: string) {
  return input.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
  )
}

const values = (mock: ReturnType<typeof vi.fn>) => mock.mock.calls.map((call) => call[0])

function createShadowContainer() {
  const host = document.createElement('div')
  const shadowRoot = host.attachShadow({ mode: 'open' })
  const container = document.createElement('div')
  shadowRoot.appendChild(container)
  document.body.appendChild(host)
  cleanups.push(() => host.remove())
  return { shadowRoot, container }
}

describe('Svelte Slider', () => {
  it('renders the parts with their attributes', async () => {
    const { get, thumb } = await render({ defaultValue: 30, min: 10, max: 90, step: 5 })

    const root = get('root')
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('aria-labelledby')).toBe(get('label').id)
    expect(get('value').tagName).toBe('OUTPUT')
    expect(get('value').textContent).toBe(new Intl.NumberFormat().format(30))
    expect(get('thumb-0').getAttribute('data-index')).toBe('0')

    const input = thumb()
    expect(input.type).toBe('range')
    expect(input.getAttribute('aria-valuenow')).toBe('30')
    expect(input.getAttribute('aria-orientation')).toBe('horizontal')
    expect(input.min).toBe('10')
    expect(input.max).toBe('90')
    expect(input.step).toBe('5')
    expect(input.value).toBe('30')
  })

  describe('rapid back-to-back input', () => {
    it.each([{ controlled: false }, { controlled: true }])(
      'steps from the value the previous key press set (controlled: $controlled)',
      async ({ controlled }) => {
        const onValueChange = vi.fn()
        const onValueCommitted = vi.fn()
        const { thumb } = await render({
          controlled,
          value: controlled ? 50 : undefined,
          defaultValue: controlled ? undefined : 50,
          onValueChange,
          onValueCommitted,
        })

        // No flush between the key presses: each must see the value the one before stored.
        expect(key(thumb(), 'ArrowRight')).toBe(false)
        expect(key(thumb(), 'ArrowRight')).toBe(false)
        expect(key(thumb(), 'ArrowLeft')).toBe(false)

        expect(values(onValueChange)).toEqual([51, 52, 51])
        expect(values(onValueCommitted)).toEqual([51, 52, 51])
        await flush()
        expect(thumb().value).toBe('51')
      },
    )

    it('moves the thumbs of a range slider from the values the previous key press set', async () => {
      const onValueChange = vi.fn()
      const { thumb } = await render({
        thumbs: 2,
        defaultValue: [20, 60],
        onValueChange,
        thumbProps: {},
      })

      key(thumb(0), 'ArrowRight')
      key(thumb(1), 'ArrowLeft')
      key(thumb(0), 'ArrowRight')

      expect(values(onValueChange)).toEqual([
        [21, 60],
        [21, 59],
        [22, 59],
      ])
      await flush()
      expect(thumb(0).value).toBe('22')
      expect(thumb(1).value).toBe('59')
    })

    it.each([{ controlled: false }, { controlled: true }])(
      'tracks a pointer gesture dispatched without a render between the events (controlled: $controlled)',
      async ({ controlled }) => {
        const onValueChange = vi.fn()
        const onValueCommitted = vi.fn()
        const { control, thumb } = await render({
          controlled,
          value: controlled ? 0 : undefined,
          defaultValue: controlled ? undefined : 0,
          onValueChange,
          onValueCommitted,
        })

        fireEvent.pointerDown(control, { buttons: 1, clientX: 10 })
        fireEvent.pointerMove(document.body, { buttons: 1, clientX: 30 })
        fireEvent.pointerMove(document.body, { buttons: 1, clientX: 60 })
        fireEvent.pointerUp(document.body, { buttons: 0, clientX: 60 })

        expect(values(onValueChange)).toEqual([10, 30, 60])
        expect(values(onValueCommitted)).toEqual([60])
        await flush()
        expect(thumb().value).toBe('60')
      },
    )

    it('keeps the gesture alive when the slider state changes in between', async () => {
      const onValueCommitted = vi.fn()
      const { control } = await render({ defaultValue: 0, onValueCommitted })

      fireEvent.pointerDown(control, { buttons: 1, clientX: 10 })
      // The press set `dragging`, which rendered; the release must still commit.
      await flush()
      fireEvent.pointerUp(document.body, { buttons: 0, clientX: 10 })

      expect(values(onValueCommitted)).toEqual([10])
    })
  })

  describe('controlled value', () => {
    it('puts back the thumb value a change the parent did not accept', async () => {
      const { thumb } = await render({ value: 40, onValueChange: () => {} })
      const input = thumb()

      input.value = '70'
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await flush()

      expect(input.value).toBe('40')
    })
  })

  describe('translated upstream tests', () => {
    // `Slider.Value` takes a snippet that receives the formatted values and the raw values.
    it('passes the formatted and the raw values to the Value snippet', async () => {
      const format: Intl.NumberFormatOptions = { style: 'currency', currency: 'USD' }
      const formatValue = (v: number) => new Intl.NumberFormat(undefined, format).format(v)
      const onRender = vi.fn()
      const container = document.createElement('div')
      document.body.append(container)
      const app = mount(SliderValueFixture, {
        target: container,
        props: { defaultValue: [40, 60], format, onRender },
      })
      cleanups.push(() => {
        unmount(app)
        container.remove()
      })
      await flush()

      expect(onRender.mock.lastCall?.[0]).toEqual([formatValue(40), formatValue(60)])
      expect(onRender.mock.lastCall?.[1]).toEqual([40, 60])
    })

    it('focuses the thumb in its shadow root when the outer document has a matching ID', async () => {
      const { shadowRoot, container } = createShadowContainer()
      const unrelated = document.createElement('input')
      unrelated.setAttribute('aria-label', 'Unrelated control')
      document.body.append(unrelated)
      cleanups.push(() => unrelated.remove())

      const { get } = await render({}, SliderFieldFixture, container)
      const thumb = get('thumb').querySelector('input')!
      expect(thumb.id).not.toBe('')
      unrelated.id = thumb.id

      get('label').click()

      expect(shadowRoot.activeElement).toBe(thumb)
      expect(document.activeElement).not.toBe(unrelated)
    })

    it('focuses a thumb in the light DOM from a label in a shadow root', async () => {
      const { shadowRoot, container } = createShadowContainer()

      const { get } = await render({ unrelatedRange: true }, SliderFieldFixture)
      const label = get('label')
      // A portal moves the label into the shadow root.
      shadowRoot.appendChild(container)
      container.append(label)

      label.click()

      const thumb = get('thumb').querySelector('input')!
      expect(document.activeElement).toBe(thumb)
    })
  })
})

describe('Slider.Root CSS variables', () => {
  it('carries the range beside an author style and follows the keyboard', async () => {
    const { get, thumb } = await render({ defaultValue: [20, 60], thumbs: 2, style: 'color: red' })
    const range = () => [
      get('root').style.getPropertyValue('--slider-range-start'),
      get('root').style.getPropertyValue('--slider-range-end'),
      get('root').style.color,
    ]
    expect(range()).toEqual(['20%', '60%', 'red'])
    key(thumb(1), 'End')
    await flush()
    expect(range()).toEqual(['20%', '100%', 'red'])
  })
})
