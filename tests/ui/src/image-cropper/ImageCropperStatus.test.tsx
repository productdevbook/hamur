import { describe, expect, it, vi } from 'vitest'
import { createRenderer } from '#test-utils'
import { act, screen } from '@mui/internal-test-utils'
import {
  Cropper,
  INITIAL,
  LARGE,
  area,
  focus,
  measure,
  press,
  setupLayout,
  status,
  valueText,
  wait,
} from './fixtures'

/** The Status text without the marker that makes a repeated text a new mutation. */
const spoken = () => (status().textContent ?? '').replace(/\u2060/g, '')

/** Counts the changes of an element's text from now on. */
function watchText(element: HTMLElement) {
  const texts: string[] = []
  const observer = new MutationObserver(() => {
    const text = (element.textContent ?? '').replace(/\u2060/g, '')
    if (texts.at(-1) !== text) {
      texts.push(text)
    }
  })
  observer.observe(element, { childList: true, characterData: true, subtree: true })
  return {
    texts,
    stop: () => observer.disconnect(),
  }
}

/**
 * ImageCropper.Status: a polite, atomic, visually hidden status present and empty on the first
 * render, which speaks after 500 ms without a change, once, for the last cause: a zoom, rotation or
 * flip made through the props, the value text for `imperative-action`, and the loading and error
 * messages; never a change the focused Area speaks itself (`keyboard`). Decision 48 and the "Roles,
 * names and value text" section of `docs/design/log/image-cropper.md` (Neutral test suite group
 * 11).
 */
describe('<ImageCropper.Status />', () => {
  setupLayout()
  const { render } = createRenderer()

  /** Renders, measures and lets any announcement of the first crop pass. */
  async function setup(rootProps: Record<string, any> = {}) {
    const result = await render(<Cropper size={LARGE} rootProps={rootProps} />)
    await measure()
    await wait(700)
    return { ...result, before: spoken() }
  }

  it('is a polite, atomic, visually hidden status, present and empty on the first render', async () => {
    await render(<Cropper />)
    expect(status()).toHaveAttribute('role', 'status')
    expect(status()).toHaveAttribute('aria-live', 'polite')
    expect(status()).toHaveAttribute('aria-atomic', 'true')
    expect(spoken()).toBe('')
    expect(status().style.position).toBe('fixed')
    expect(status().style.overflow).toBe('hidden')
    expect(status().style.clipPath).toBe('inset(50%)')
  })

  it('renders no live region without the part', async () => {
    await render(<Cropper status={false} />)
    await measure()
    expect(screen.queryByRole('status')).toBe(null)
    expect(document.querySelector('[aria-live]')).toBe(null)
  })

  it('says the image is loading when the load is pending after 500 ms', async () => {
    await render(<Cropper />)
    await wait(250)
    expect(spoken()).toBe('')
    await wait(450)
    expect(spoken()).toBe('Loading image')
  })

  it('says nothing about loading when the image is ready within 500 ms', async () => {
    await render(<Cropper />)
    await measure()
    const watch = watchText(status())
    await wait(700)
    watch.stop()
    expect(watch.texts).not.toContain('Loading image')
  })

  it.each([
    { name: 'zoom', change: { zoom: 2 }, start: { zoom: 1 }, expected: 'Zoom 200 percent' },
    {
      name: 'rotation',
      change: { rotation: 90 },
      start: { rotation: 0 },
      expected: 'Rotated 90 degrees',
    },
    {
      name: 'flip',
      change: { flip: 'horizontal' },
      start: { flip: 'none' },
      expected: 'flipped horizontally',
    },
  ])(
    'speaks a $name made through the props after 500 ms, once',
    async ({ start, change, expected }) => {
      const { setProps, before } = await setup(start)
      expect(before).not.toBe(expected)
      const watch = watchText(status())
      await setProps({ size: LARGE, rootProps: change })
      await wait(250)
      expect(spoken()).toBe(before)
      await wait(450)
      expect(spoken()).toBe(expected)
      await wait(600)
      watch.stop()
      expect(watch.texts).toEqual([expected])
    },
  )

  it('speaks a flip back to none as not flipped', async () => {
    const { setProps } = await setup({ flip: 'vertical' })
    await setProps({ size: LARGE, rootProps: { flip: 'none' } })
    await wait(700)
    expect(spoken()).toBe('not flipped')
  })

  it('speaks only the last of changes 300 ms apart', async () => {
    const { setProps, before } = await setup({ zoom: 1 })
    const watch = watchText(status())
    await setProps({ size: LARGE, rootProps: { zoom: 2 } })
    await wait(300)
    await setProps({ size: LARGE, rootProps: { zoom: 3 } })
    await wait(300)
    expect(spoken()).toBe(before)
    await wait(400)
    expect(spoken()).toBe('Zoom 300 percent')
    watch.stop()
    expect(watch.texts).toEqual(['Zoom 300 percent'])
  })

  it.each([
    { name: 'a move', key: 'ArrowRight', init: {} },
    { name: 'a resize', key: 'ArrowRight', init: { altKey: true } },
    { name: 'a zoom', key: '+', init: {} },
  ])('does not speak $name made with the keyboard', async ({ key, init }) => {
    const { before } = await setup()
    const watch = watchText(status())
    await focus(area())
    await press(area(), key, init)
    await wait(700)
    watch.stop()
    expect(watch.texts).toEqual([])
    expect(spoken()).toBe(before)
  })

  it('speaks the value text after actionsRef.setValue', async () => {
    const actionsRef: { current: any } = { current: null }
    await setup({ actionsRef })
    const crop = { x: 0, y: 0, width: 600, height: 400 }
    await act(() => actionsRef.current.setValue(crop))
    await wait(700)
    expect(spoken()).toBe(valueText(crop))
  })

  it('speaks the value text after a value the app changed alone', async () => {
    const onValueChange = vi.fn()
    const { setProps } = await setup({ value: INITIAL, onValueChange })
    await setProps({ size: LARGE, rootProps: { value: { ...INITIAL, x: 0 }, onValueChange } })
    await wait(700)
    expect(spoken()).toBe(valueText({ ...INITIAL, x: 0 }))
  })

  it('takes labels.statusZoom and the locale', async () => {
    const { setProps } = await setup({
      zoom: 1,
      locale: 'de-DE',
      labels: { statusZoom: 'Vergrößerung {zoom} Prozent' },
    })
    await setProps({
      size: LARGE,
      rootProps: {
        zoom: 12.5,
        maxZoom: 20,
        locale: 'de-DE',
        labels: { statusZoom: 'Vergrößerung {zoom} Prozent' },
      },
    })
    await wait(700)
    expect(spoken()).toBe(`Vergrößerung ${new Intl.NumberFormat('de-DE').format(1250)} Prozent`)
  })
})
