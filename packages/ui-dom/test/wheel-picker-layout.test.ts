// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { loadKernel } from '../../ui-core/test/primitive/kernel'
import { wheelPickerPrehydrationScript } from '../src/wheel-picker-prehydration'
import { renderWheelPicker } from './wheel-picker-fixture'
import type { RenderedColumn } from './wheel-picker-fixture'

const isJSDOM = /jsdom/.test(navigator.userAgent)
const MINUTES = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, '0'))

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
/** The next `scrollend` of the column, and the handlers it runs. */
const settled = async (column: RenderedColumn) => {
  await new Promise((resolve) => {
    column.element.addEventListener('scrollend', resolve, { once: true })
  })
  await wait(50)
}

describe.skipIf(isJSDOM)('WheelPicker layout', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let module: typeof import('../src/wheel-picker')
  const cleanups: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    module = await import('../src/wheel-picker')
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0).reverse()) cleanup()
    document.body.innerHTML = ''
    window.scrollTo(0, 0)
  })

  const render = async (options: Record<string, unknown> = {}, style = '') => {
    const changes: [unknown, string][] = []
    const container = document.createElement('div')
    container.style.cssText = `width:100px;line-height:1;${style}`
    document.body.append(container)
    const rendered = renderWheelPicker(
      k,
      module,
      [
        {
          label: 'Minute',
          options: {
            items: MINUTES,
            defaultValue: '30',
            onValueChange: (value: unknown, details: { reason: string }) =>
              changes.push([value, details.reason]),
            ...options,
          },
        },
      ],
      { container },
    )
    cleanups.push(rendered.unmount)
    await wait(50)
    return { ...rendered, column: rendered.columns[0], changes, container }
  }
  /** The text of the row at the centre and how far its middle is from the column's. */
  const centre = (column: RenderedColumn) => {
    const box = column.element.getBoundingClientRect()
    const middle = box.top + box.height / 2
    const rows = column.items().map((item) => {
      const rect = item.getBoundingClientRect()
      return { text: item.textContent, away: Math.abs(rect.top + rect.height / 2 - middle) }
    })
    return rows.reduce((a, b) => (b.away < a.away ? b : a))
  }
  const expectCentred = (column: RenderedColumn, text: string) => {
    const row = centre(column)
    expect(row.text).toBe(text)
    expect(row.away).toBeLessThan(1)
  }

  it.each([
    { name: 'the defaults', style: '', height: 200 },
    {
      name: 'its variables, with fractions',
      style: '--wheel-picker-item-height:33.3px;--wheel-picker-visible-count:3',
      height: 99.9,
    },
  ])(
    'is as high as its rows in view and opens at the value with $name',
    async ({ style, height }) => {
      const { column, changes } = await render({}, style)
      expect(column.element.getBoundingClientRect().height).toBeCloseTo(height, 0)
      expectCentred(column, '30')
      expect(changes).toEqual([])
    },
  )

  it.each([{ value: '00' }, { value: '59' }])('reaches the end at $value', async ({ value }) => {
    const { column } = await render({ defaultValue: value })
    expectCentred(column, value)
  })

  it('snaps a scroll to a row and selects it once', async () => {
    const { column, changes } = await render()
    const end = settled(column)
    column.element.scrollBy({ top: 3 * 40 + 12, behavior: 'smooth' })
    await end
    expect(changes).toEqual([['33', 'scroll']])
    expectCentred(column, '33')
    await wait(200)
    expect(changes).toHaveLength(1)
  })

  it('scrolls to the item a key selects, and the page stays', async () => {
    const { column, changes } = await render({}, 'margin:3000px 0')
    column.items()[30].focus({ preventScroll: true })
    expect(window.scrollY).toBe(0)
    const end = settled(column)
    for (const key of ['ArrowDown', 'ArrowDown', 'PageDown']) {
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
      )
    }
    await end
    await wait(300)
    expect(changes.map(([value]) => value)).toEqual(['31', '32', '36'])
    expectCentred(column, '36')
    expect(document.activeElement!.textContent).toBe('36')
    expect(window.scrollY).toBe(0)
  })

  it('settles a drag on a row without a jump', async () => {
    const { column, changes } = await render()
    const target = column.items()[30]
    const move = (type: string, clientY: number) =>
      target.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          pointerType: 'mouse',
          pointerId: 1,
          button: 0,
          buttons: 1,
          clientY,
        }),
      )
    move('pointerdown', 200)
    move('pointermove', 190)
    move('pointermove', 130)
    expect(column.element.scrollTop).toBe(30 * 40 + 70)
    await wait(150)
    move('pointermove', 130)
    move('pointerup', 130)
    expect(column.element.scrollTop).toBeGreaterThan(30 * 40 + 60)
    await wait(600)
    expect(changes).toEqual([['32', 'drag']])
    expectCentred(column, '32')
  })

  it('ends a flick on the row its speed carries it to', async () => {
    const { column, changes } = await render()
    const target = column.items()[30]
    const move = (type: string, clientY: number) =>
      target.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          pointerType: 'mouse',
          pointerId: 1,
          button: 0,
          buttons: 1,
          clientY,
        }),
      )
    const goals: number[] = []
    const { scrollTo } = column.element
    column.element.scrollTo = ((to: ScrollToOptions) => {
      goals.push(to.top!)
      scrollTo.call(column.element, to)
    }) as never
    move('pointerdown', 300)
    for (const clientY of [270, 240, 210, 180]) {
      await new Promise(requestAnimationFrame)
      move('pointermove', clientY)
    }
    move('pointerup', 180)
    expect(goals).toHaveLength(1)
    expect(goals[0]).toBeGreaterThan(34 * 40)
    await wait(1500)
    expect(changes).toEqual([[MINUTES[Math.round(goals[0] / 40)], 'drag']])
    expect(column.element.scrollTop).toBeCloseTo(goals[0], 0)
  })

  it.each([
    { style: 'display:none', direction: 'ltr', next: 'ArrowRight', previous: 'ArrowLeft' },
    { style: 'visibility:hidden', direction: 'rtl', next: 'ArrowLeft', previous: 'ArrowRight' },
  ])('$next passes over a column with $style in $direction', async (given) => {
    const container = document.createElement('div')
    container.dir = given.direction
    document.body.append(container)
    const { columns, unmount } = renderWheelPicker(
      k,
      module,
      ['Hour', 'Minute', 'Second'].map((label) => ({ label, options: { items: MINUTES } })),
      { container },
    )
    cleanups.push(unmount)
    await wait(50)
    columns[1].element.style.cssText += `;${given.style}`
    const [first, , last] = columns.map((column) => column.items()[0])
    const press = (key: string) =>
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
      )
    first.focus()
    press(given.next)
    expect(document.activeElement).toBe(last)
    press(given.next)
    expect(document.activeElement).toBe(last)
    press(given.previous)
    expect(document.activeElement).toBe(first)
  })

  it('measures rows an effect scales and turns', async () => {
    const { column, changes } = await render()
    for (const item of column.items()) item.style.transform = 'rotateX(50deg) scale(0.6)'
    const end = settled(column)
    column.element.scrollBy({ top: 80, behavior: 'smooth' })
    await end
    expect(changes).toEqual([['32', 'scroll']])
  })

  it('settles where the scroll is when asked, and stays there', async () => {
    const { api, column, changes } = await render()
    column.element.scrollBy({ top: 400, behavior: 'smooth' })
    await wait(120)
    expect(changes).toEqual([])
    api.settle()
    expect(changes).toHaveLength(1)
    const [[value]] = changes
    expect(value).not.toBe('30')
    expectCentred(column, value as string)
    await wait(600)
    expect(changes).toHaveLength(1)
    expectCentred(column, value as string)
  })

  it('shows the value once a hidden column gets a size', async () => {
    const { column, container, changes } = await render({}, 'display:none')
    expect(column.element.clientHeight).toBe(0)
    container.style.display = ''
    await wait(100)
    expectCentred(column, '30')
    expect(changes).toEqual([])
  })

  it('stays on the value when the rows change their height', async () => {
    const { column, container, changes } = await render()
    container.style.setProperty('--wheel-picker-item-height', '64px')
    await wait(200)
    expectCentred(column, '30')
    expect(changes).toEqual([])
  })

  it('keeps the value when items are added before it', async () => {
    const { column, changes } = await render({ items: MINUTES.slice(20) })
    column.update({ items: MINUTES })
    await wait(200)
    expectCentred(column, '30')
    expect(changes).toEqual([])
  })

  it('shows the last item when the value is lost', async () => {
    const { column, changes } = await render({ defaultValue: '59' })
    column.update({ items: MINUTES.slice(0, 28) })
    await wait(200)
    expectCentred(column, '27')
    expect(changes).toEqual([['27', 'none']])
  })

  it('scrolls server HTML with the inline script', async () => {
    const { column } = await render()
    const copy = column.element.cloneNode(true) as HTMLElement
    document.body.append(copy)
    expect(copy.scrollTop).toBe(0)
    const script = document.createElement('script')
    script.textContent = wheelPickerPrehydrationScript
    copy.after(script)
    expect(copy.scrollTop).toBe(30 * 40)
  })
})
