import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { loadKernel } from '../../ui-core/test/primitive/kernel'
import { createTouch } from './touch'

const browser = typeof document !== 'undefined' && !/jsdom/.test(navigator.userAgent)
const chromium = browser && /Chrome\//.test(navigator.userAgent)

const ROW = 30
const HEAD = 40
const SIDE = 60

async function load() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../src/availability-grid')
  const { mount } = await import('./primitive/mount')
  return { ...k, kernel, ...module, mount }
}

describe.skipIf(!browser)('AvailabilityGrid with layout', () => {
  let s: Awaited<ReturnType<typeof load>>
  const cleanups: (() => void)[] = []
  beforeAll(async () => {
    s = await load()
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0)) cleanup()
    document.body.innerHTML = ''
    document.body.removeAttribute('style')
    window.scrollTo(0, 0)
  })

  /** A whole day of half hours under a sticky header row and beside a sticky header column. */
  const render = (
    options: Record<string, unknown> = {},
    { scroller = true, rtl = false }: { scroller?: boolean; rtl?: boolean } = {},
  ) => {
    const instance = s.kernel.createInstance(s.availabilityGridPrimitive, {
      host: s.testHost.host(),
      options: { days: [1, 2, 3, 4, 5], direction: rtl ? 'rtl' : 'ltr', ...options } as never,
    })
    const part = (slot: string, tag: string, props: object, parent: Element) => {
      const mounted = s.mount(instance as never, slot, {
        tag,
        props: props as Record<string, unknown>,
        container: () => parent,
      })
      cleanups.push(mounted.unmount)
      return mounted.element
    }
    // The mounted parts write their own `style`, so the layout is a sheet.
    const sheet = document.createElement('style')
    sheet.textContent = `
      body { margin: 0 }
      table { border-spacing: 0; table-layout: fixed; width: 560px; font-size: 10px }
      th, td { padding: 0 }
      td[role='gridcell'] { height: ${ROW}px }
      th { position: sticky; background: white }
      th[scope='col'] { top: 0; height: ${HEAD}px; z-index: 1 }
      th[scope='row'] { inset-inline-start: 0 }
    `
    document.body.append(sheet)
    const root = part('root', 'div', {}, document.body)
    const box = document.createElement('div')
    box.dir = rtl ? 'rtl' : 'ltr'
    if (scroller) box.style.cssText = 'width:260px;height:300px;overflow:auto'
    root.append(box)
    const table = part('grid', 'table', {}, box)
    const layout = s.getAvailabilityGridData(instance.state, instance.options)
    const top = document.createElement('tr')
    top.append(document.createElement('td'))
    ;(top.firstElementChild as HTMLElement).style.width = `${SIDE}px`
    table.append(top)
    for (const { day } of layout.days) {
      const header = part('dayHeader', 'th', { day }, top)
      part('dayButton', 'button', { day, id: `day-${day}` }, header)
    }
    for (const { time } of layout.rows) {
      const line = document.createElement('tr')
      table.append(line)
      const header = part('timeHeader', 'th', { time }, line)
      part('timeButton', 'button', { time, id: time }, header)
      for (const { day } of layout.days) {
        part('cell', 'td', { day, time, id: `${day}-${time}` }, line)
      }
    }
    return {
      box,
      cell: (day: number, time: string) => document.getElementById(`${day}-${time}`)!,
      value: () => (instance.state as unknown as { value: object[] }).value,
      previewed: () => document.querySelectorAll('[data-preview]').length,
    }
  }
  const center = (element: Element) => {
    const rect = element.getBoundingClientRect()
    return { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 }
  }
  const pointer = (target: EventTarget, type: string, at: { clientX: number; clientY: number }) =>
    target.dispatchEvent(
      new PointerEvent(type, {
        pointerId: 1,
        pointerType: 'mouse',
        isPrimary: true,
        bubbles: true,
        cancelable: true,
        ...at,
      }),
    )
  const press = (name: string, init: KeyboardEventInit = {}) =>
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
    )

  it('paints the rectangle between the press and the release', () => {
    const { cell, value } = render()
    pointer(cell(1, '00:30'), 'pointerdown', center(cell(1, '00:30')))
    pointer(document, 'pointermove', center(cell(2, '02:00')))
    pointer(document, 'pointerup', center(cell(2, '02:00')))
    expect(value()).toEqual([
      { day: 1, start: '00:30', end: '02:30' },
      { day: 2, start: '00:30', end: '02:30' },
    ])
  })

  it('scrolls on at the bottom edge and paints what comes under the pointer', async () => {
    const { box, cell, value } = render()
    const start = center(cell(1, '01:00'))
    pointer(cell(1, '01:00'), 'pointerdown', start)
    const edge = box.getBoundingClientRect().bottom - 2
    pointer(document, 'pointermove', { clientX: start.clientX, clientY: edge })
    await expect.poll(() => box.scrollTop).toBeGreaterThan(200)
    pointer(document, 'pointerup', { clientX: start.clientX, clientY: edge })
    const last = document.querySelector('[data-range-end]')!
    expect(last.id > '1-06:00').toBe(true)
    const rect = last.getBoundingClientRect()
    expect(rect.top).toBeLessThanOrEqual(edge)
    expect(rect.bottom).toBeGreaterThanOrEqual(edge)
    expect(value()).toHaveLength(1)
  })

  it('scrolls back below the sticky header, not only behind it', async () => {
    const { box, cell } = render()
    box.scrollTop = 600
    const target = cell(1, '13:00')
    const start = center(target)
    pointer(target, 'pointerdown', start)
    const under = box.getBoundingClientRect().top + HEAD + 10
    pointer(document, 'pointermove', { clientX: start.clientX, clientY: under })
    await expect.poll(() => box.scrollTop).toBeLessThan(560)
    pointer(document, 'pointerup', { clientX: start.clientX, clientY: under })
  })

  it('scrolls the page when nothing else scrolls', async () => {
    const { cell } = render({}, { scroller: false })
    const start = center(cell(1, '01:00'))
    pointer(cell(1, '01:00'), 'pointerdown', start)
    pointer(document, 'pointermove', { clientX: start.clientX, clientY: window.innerHeight - 2 })
    await expect.poll(() => window.scrollY).toBeGreaterThan(50)
    pointer(document, 'pointerup', { clientX: start.clientX, clientY: window.innerHeight - 2 })
  })

  it('does not scroll under a press that did not move', async () => {
    const { box, cell, previewed } = render()
    box.scrollTop = 100
    const x = center(cell(1, '00:00')).clientX
    const at = { clientX: x, clientY: box.getBoundingClientRect().bottom - 20 }
    const target = document.elementFromPoint(at.clientX, at.clientY)!
    expect(target.getAttribute('role')).toBe('gridcell')
    pointer(target, 'pointerdown', at)
    expect(previewed()).toBe(1)
    await new Promise((resolve) => setTimeout(resolve, 150))
    expect(box.scrollTop).toBe(100)
    expect(previewed()).toBe(1)
    pointer(document, 'pointerup', at)
  })

  it('follows a scroll while the pointer rests', async () => {
    const { box, cell, previewed } = render()
    const start = center(cell(1, '02:00'))
    pointer(cell(1, '02:00'), 'pointerdown', start)
    expect(previewed()).toBe(1)
    box.scrollTop = ROW * 2
    await expect.poll(previewed).toBe(3)
    pointer(document, 'pointerup', start)
  })

  it.each([{ rtl: false }, { rtl: true }])(
    'keeps the focused slot clear of the sticky headers (rtl: $rtl)',
    ({ rtl }) => {
      const { box, cell } = render({}, { rtl })
      cell(5, '12:00').focus()
      const forward = rtl ? 'ArrowRight' : 'ArrowLeft'
      for (let step = 0; step < 4; step += 1) press(forward)
      for (let step = 0; step < 12; step += 1) press('ArrowUp')
      const focused = document.activeElement!
      expect(focused.id).toBe('1-06:00')
      const rect = focused.getBoundingClientRect()
      const port = box.getBoundingClientRect()
      expect(rect.top).toBeGreaterThanOrEqual(port.top + HEAD - 1)
      if (rtl) expect(rect.right).toBeLessThanOrEqual(port.right - SIDE + 1)
      else expect(rect.left).toBeGreaterThanOrEqual(port.left + SIDE - 1)
    },
  )

  it.skipIf(!chromium)('leaves a swipe to scrolling', async () => {
    const touch = await createTouch()
    const { box, cell, value } = render({ longPressDelay: 600 })
    const from = center(cell(1, '03:00'))
    await touch.start(from.clientX, from.clientY)
    await touch.move(from.clientX, from.clientY - 120)
    await touch.end()
    await expect.poll(() => box.scrollTop).toBeGreaterThan(40)
    expect(value()).toEqual([])
  })

  it.skipIf(!chromium)('paints with a hold and a tap without scrolling', async () => {
    const touch = await createTouch()
    const { box, cell, value, previewed } = render()
    const start = center(cell(1, '01:00'))
    const end = center(cell(2, '02:00'))
    await touch.start(start.clientX, start.clientY)
    await expect.poll(previewed).toBe(1)
    await touch.move(end.clientX, end.clientY)
    await touch.end()
    expect(box.scrollTop).toBe(0)
    await expect.poll(value).toEqual([
      { day: 1, start: '01:00', end: '02:30' },
      { day: 2, start: '01:00', end: '02:30' },
    ])

    const tap = center(cell(1, '03:30'))
    await touch.start(tap.clientX, tap.clientY)
    await touch.end()
    await expect.poll(() => value().length).toBe(3)
  })
})
