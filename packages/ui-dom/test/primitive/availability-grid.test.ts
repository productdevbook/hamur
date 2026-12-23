// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function load() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/availability-grid')
  return { ...k, kernel, ...module }
}

type Value = { day: number | string; start: string; end: string }[]

const range = (day: number, start: string, end: string) => ({ day, start, end })
const WIDTH = 100
const HEIGHT = 20

describe('availabilityGridPrimitive', () => {
  let s: Awaited<ReturnType<typeof load>>
  const cleanups: (() => void)[] = []
  beforeAll(async () => {
    s = await load()
  })
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0)) cleanup()
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  /** Three weekdays by six half hours from 9:00, each slot 100 by 20 px. */
  const render = (options: Record<string, unknown> = {}, { caption = false } = {}) => {
    const changes: { value: Value; reason: string }[] = []
    const given = {
      days: [1, 2, 3],
      minTime: '09:00',
      maxTime: '12:00',
      onValueChange: (value: Value, details: { reason: string }) =>
        changes.push({ value, reason: details.reason }),
      ...options,
    }
    const instance = s.kernel.createInstance(s.availabilityGridPrimitive, {
      host: s.testHost.host(),
      options: given as never,
    })
    const update = (next: object) => instance.update({ ...given, ...next } as never)
    const part = (slot: string, tag: string, props: object = {}, parent?: Element) => {
      const mounted = mount(instance as never, slot, {
        tag,
        props: props as Record<string, unknown>,
        container: () => parent,
      })
      cleanups.push(mounted.unmount)
      return mounted.element
    }
    const form = document.createElement('form')
    document.body.append(form)
    const root = part('root', 'div', {}, form)
    const table = part('grid', 'table', {}, root)
    const captionElement = caption ? part('caption', 'caption', {}, table) : null
    const layout = s.getAvailabilityGridData(instance.state, instance.options)
    const place = (element: Element, column: number, line: number) => {
      element.getBoundingClientRect = () =>
        new DOMRect(column * WIDTH, line * HEIGHT, WIDTH, HEIGHT)
    }
    const dayButtons = layout.days.map(({ day }) => {
      const header = part('dayHeader', 'th', { day }, table)
      return part('dayButton', 'button', { day, id: `day-${day}` }, header)
    })
    const timeButtons: HTMLElement[] = []
    const cells: HTMLElement[][] = layout.days.map(() => [])
    for (const row of layout.rows) {
      const line = document.createElement('tr')
      table.append(line)
      const header = part('timeHeader', 'th', { time: row.time }, line)
      timeButtons.push(part('timeButton', 'button', { time: row.time, id: row.time }, header))
      for (const { day, index } of layout.days) {
        const cell = part('cell', 'td', { day, time: row.time, id: `${day}-${row.time}` }, line)
        place(cell, index, row.index)
        cells[index][row.index] = cell
      }
    }
    const input = part('hiddenInput', 'input', {}, root) as HTMLInputElement
    const status = part('status', 'div', {}, root)
    const value = () => (instance.state as unknown as { value: Value }).value
    return {
      instance,
      update,
      form,
      root,
      table,
      captionElement,
      dayButtons,
      timeButtons,
      cells,
      input,
      status,
      changes,
      value,
    }
  }

  const fire = (
    target: EventTarget,
    type: string,
    [column, line]: [number, number],
    init: PointerEventInit = {},
  ) =>
    target.dispatchEvent(
      new PointerEvent(type, {
        pointerId: 1,
        pointerType: 'mouse',
        isPrimary: true,
        button: 0,
        clientX: (column + 0.5) * WIDTH,
        clientY: (line + 0.5) * HEIGHT,
        bubbles: true,
        cancelable: true,
        ...init,
      }),
    )
  const key = (name: string, init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', {
      key: name,
      bubbles: true,
      cancelable: true,
      ...init,
    })
    document.activeElement!.dispatchEvent(event)
    return event
  }
  const flushStatus = () => vi.advanceTimersByTime(1000)
  const marked = (cells: HTMLElement[][], attribute: string) =>
    cells.flat().flatMap((cell) => (cell.hasAttribute(attribute) ? [cell.id] : []))

  describe('semantics', () => {
    it('renders a grid of named slots with one tab stop', () => {
      const { table, cells, root } = render({ value: [range(2, '09:30', '10:30')] })
      expect(table.getAttribute('role')).toBe('grid')
      expect(table.getAttribute('aria-multiselectable')).toBe('true')
      expect(table.getAttribute('aria-label')).toBe('Availability')
      expect(cells[1][1].getAttribute('aria-label')!.replace(/\u202f/g, ' ')).toBe(
        'Tuesday, 9:30 AM to 10:00 AM',
      )
      expect(cells[1][1].getAttribute('aria-selected')).toBe('true')
      expect(cells[1][0].getAttribute('aria-selected')).toBe('false')
      expect(cells[1][1].hasAttribute('data-range-start')).toBe(true)
      expect(cells[1][2].hasAttribute('data-range-end')).toBe(true)
      expect(Array.from(table.querySelectorAll('[tabindex="0"]'), ({ id }) => id)).toEqual([
        '2-09:30',
      ])
      expect(root.getAttribute('style')).toContain('--availability-grid-days: 3')
      expect(root.getAttribute('style')).toContain('--availability-grid-slots: 6')
    })

    it('is named by its Caption while there is one', () => {
      const { table, captionElement } = render({}, { caption: true })
      expect(table.getAttribute('aria-labelledby')).toBe(captionElement!.id)
      expect(table.hasAttribute('aria-label')).toBe(false)
    })

    it('names the header buttons and says how much of them is selected', () => {
      const { dayButtons, timeButtons } = render({
        value: [range(1, '09:00', '12:00'), range(2, '09:00', '09:15')],
      })
      expect(dayButtons.map((button) => button.getAttribute('aria-pressed'))).toEqual([
        'true',
        'mixed',
        'false',
      ])
      expect(dayButtons[0].getAttribute('aria-label')).toBe('Monday')
      expect(timeButtons[0].getAttribute('aria-pressed')).toBe('mixed')
    })

    it('tells how many are free and who', () => {
      const { cells } = render({
        readOnly: true,
        responses: [
          { id: 'a', label: 'Ada', value: [range(1, '09:00', '10:00')] },
          { id: 'b', label: 'Ben', value: [range(1, '09:00', '09:30')] },
        ],
      })
      expect(cells[0][0].getAttribute('aria-label')).toMatch(/2 of 2 available$/)
      expect(cells[0][0].getAttribute('aria-description')).toBe('Ada, Ben')
      expect(cells[0][0].getAttribute('data-level')).toBe('4')
      expect(cells[0][1].getAttribute('data-level')).toBe('3')
      expect(cells[0][2].getAttribute('data-level')).toBe('0')
      expect(cells[0][0].hasAttribute('aria-selected')).toBe(false)
    })
  })

  describe('pointer', () => {
    it('previews a rectangle and commits it once on release', () => {
      const { cells, root, changes, status, value } = render()
      fire(cells[0][1], 'pointerdown', [0, 1])
      expect(marked(cells, 'data-preview')).toEqual(['1-09:30'])
      fire(document, 'pointermove', [1, 3])
      expect(marked(cells, 'data-preview')).toEqual([
        '1-09:30',
        '1-10:00',
        '1-10:30',
        '2-09:30',
        '2-10:00',
        '2-10:30',
      ])
      expect(root.getAttribute('data-painting')).toBe('add')
      expect(changes).toEqual([])
      fire(document, 'pointerup', [1, 3])
      fire(cells[0][1], 'click', [1, 3])
      expect(changes).toEqual([
        { value: [range(1, '09:30', '11:00'), range(2, '09:30', '11:00')], reason: 'pointer' },
      ])
      expect(value()).toEqual(changes[0].value)
      expect(marked(cells, 'data-preview')).toEqual([])
      expect(root.hasAttribute('data-painting')).toBe(false)
      flushStatus()
      expect(status.textContent!.replace(/\u202f/g, ' ')).toContain(
        'Added Monday to Tuesday, 9:30 AM to 11:00 AM',
      )
    })

    it('shrinks the preview when the pointer comes back', () => {
      const { cells, value } = render()
      fire(cells[0][0], 'pointerdown', [0, 0])
      fire(document, 'pointermove', [2, 5])
      expect(marked(cells, 'data-preview')).toHaveLength(18)
      fire(document, 'pointermove', [0, 0])
      fire(document, 'pointerup', [0, 0])
      expect(value()).toEqual([range(1, '09:00', '09:30')])
    })

    it('paints to the nearest slot when the pointer leaves the grid', () => {
      const { cells, value } = render()
      fire(cells[1][4], 'pointerdown', [1, 4])
      fire(document, 'pointermove', [9, 40])
      fire(document, 'pointerup', [9, 40])
      expect(value()).toEqual([range(2, '11:00', '12:00'), range(3, '11:00', '12:00')])
    })

    it('removes when the first slot was selected, whatever it passes', () => {
      const { cells, value } = render({ defaultValue: [range(1, '09:00', '10:00')] })
      fire(cells[0][1], 'pointerdown', [0, 1])
      fire(document, 'pointermove', [0, 3])
      expect(cells[0][3].getAttribute('data-preview')).toBe('remove')
      fire(document, 'pointerup', [0, 3])
      expect(value()).toEqual([range(1, '09:00', '09:30')])
    })

    it('adds over a selected slot with paintMode add, changing nothing already added', () => {
      const { cells, value, changes } = render({
        defaultValue: [range(1, '09:00', '10:00')],
        paintMode: 'add',
      })
      fire(cells[0][0], 'pointerdown', [0, 0])
      fire(document, 'pointerup', [0, 0])
      expect(changes).toEqual([])
      expect(value()).toEqual([range(1, '09:00', '10:00')])
    })

    it('starts nothing on an unavailable slot and skips one in between', () => {
      const { cells, value, changes } = render({
        isSlotUnavailable: (_: unknown, time: string) => time === '09:30',
      })
      expect(cells[0][1].getAttribute('aria-disabled')).toBe('true')
      fire(cells[0][1], 'pointerdown', [0, 1])
      fire(document, 'pointermove', [0, 3])
      expect(marked(cells, 'data-preview')).toEqual([])
      fire(document, 'pointerup', [0, 3])
      fire(cells[0][1], 'click', [0, 1])
      expect(changes).toEqual([])
      fire(cells[0][0], 'pointerdown', [0, 0])
      fire(document, 'pointermove', [0, 2])
      expect(marked(cells, 'data-preview')).toEqual(['1-09:00', '1-10:00'])
      fire(document, 'pointerup', [0, 2])
      expect(value()).toEqual([range(1, '09:00', '09:30'), range(1, '10:00', '10:30')])
    })

    it('restores on Escape and says so', () => {
      const { cells, changes, status } = render()
      fire(cells[0][0], 'pointerdown', [0, 0])
      fire(document, 'pointermove', [0, 3])
      expect(marked(cells, 'data-preview')).toHaveLength(4)
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      expect(marked(cells, 'data-preview')).toEqual([])
      fire(document, 'pointermove', [0, 4])
      fire(document, 'pointerup', [0, 4])
      fire(cells[0][0], 'click', [0, 0])
      expect(changes).toEqual([])
      flushStatus()
      expect(status.textContent).toContain('Canceled')
    })

    it('commits nothing when the browser takes the pointer', () => {
      const { cells, changes } = render()
      fire(cells[0][0], 'pointerdown', [0, 0])
      fire(document, 'pointermove', [0, 3])
      expect(marked(cells, 'data-preview')).toHaveLength(4)
      fire(document, 'pointercancel', [0, 3])
      expect(marked(cells, 'data-preview')).toEqual([])
      expect(changes).toEqual([])
    })

    it('toggles a slot on a click without a press, as assistive technology sends it', () => {
      const { cells, value } = render()
      cells[1][0].click()
      expect(value()).toEqual([range(2, '09:00', '09:30')])
      cells[1][0].click()
      expect(value()).toEqual([])
    })

    it('extends from the last painted slot with Shift', () => {
      const { cells, value } = render()
      fire(cells[0][0], 'pointerdown', [0, 0])
      fire(document, 'pointerup', [0, 0])
      fire(cells[1][2], 'pointerdown', [1, 2], { shiftKey: true })
      fire(document, 'pointerup', [1, 2], { shiftKey: true })
      expect(value()).toEqual([range(1, '09:00', '10:30'), range(2, '09:00', '10:30')])
    })

    it('ignores the secondary button', () => {
      const { cells } = render()
      fire(cells[0][0], 'pointerdown', [0, 0], { button: 2 })
      expect(marked(cells, 'data-preview')).toEqual([])
    })

    it('keeps the value when the change is canceled', () => {
      const { cells, value } = render({
        onValueChange: (_: Value, details: { cancel(): void }) => details.cancel(),
      })
      cells[0][0].click()
      expect(value()).toEqual([])
    })

    it('shows the slot under the pointer', () => {
      const { cells, instance } = render()
      const text = () => s.getAvailabilityGridActiveText(instance.state, instance.options)
      expect(text()).toBe('')
      cells[2][0].dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
      expect(text()).toContain('Wednesday')
      cells[2][0].dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }))
      expect(text()).toBe('')
    })
  })

  describe('touch', () => {
    const touch = { pointerType: 'touch' }

    it('paints after the hold, not before', () => {
      const { cells, value } = render()
      fire(cells[0][0], 'pointerdown', [0, 0], touch)
      vi.advanceTimersByTime(249)
      expect(marked(cells, 'data-preview')).toEqual([])
      vi.advanceTimersByTime(1)
      expect(marked(cells, 'data-preview')).toEqual(['1-09:00'])
      fire(document, 'pointermove', [0, 1], touch)
      fire(document, 'pointerup', [0, 1], touch)
      vi.advanceTimersByTime(100)
      fire(cells[0][0], 'click', [0, 1], touch)
      expect(value()).toEqual([range(1, '09:00', '10:00')])
    })

    it('leaves a swipe alone', () => {
      const { cells, changes } = render()
      fire(cells[0][0], 'pointerdown', [0, 0], touch)
      fire(document, 'pointermove', [0, 3], touch)
      vi.advanceTimersByTime(1000)
      fire(document, 'pointerup', [0, 3], touch)
      expect(marked(cells, 'data-preview')).toEqual([])
      expect(changes).toEqual([])
    })

    it('toggles on a tap', () => {
      const { cells, value } = render()
      fire(cells[0][0], 'pointerdown', [0, 0], touch)
      fire(document, 'pointerup', [0, 0], touch)
      fire(cells[0][0], 'click', [0, 0], touch)
      expect(value()).toEqual([range(1, '09:00', '09:30')])
    })

    it('paints at once with touchMode drag', () => {
      const { cells, table, root } = render({ touchMode: 'drag' })
      expect(table.getAttribute('style')).toContain('touch-action: none')
      expect(root.getAttribute('data-touch-mode')).toBe('drag')
      fire(cells[0][0], 'pointerdown', [0, 0], touch)
      expect(marked(cells, 'data-preview')).toEqual(['1-09:00'])
    })
  })

  describe('keyboard', () => {
    it('moves the tab stop with the arrows and reaches the headers', () => {
      const { cells, dayButtons, timeButtons, table } = render()
      cells[0][0].focus()
      expect(cells[0][0].hasAttribute('data-highlighted')).toBe(true)
      key('ArrowRight')
      key('ArrowDown')
      expect(document.activeElement).toBe(cells[1][1])
      expect(table.querySelectorAll('[tabindex="0"]')).toHaveLength(1)
      expect(cells[1][1].getAttribute('tabindex')).toBe('0')
      key('PageDown')
      expect(document.activeElement).toBe(cells[1][3])
      key('Home', { ctrlKey: true })
      key('ArrowUp')
      expect(document.activeElement).toBe(dayButtons[0])
      expect(dayButtons[0].getAttribute('tabindex')).toBe('0')
      key('ArrowDown')
      key('ArrowLeft')
      expect(document.activeElement).toBe(timeButtons[0])
    })

    it.each([' ', 'Enter'])('toggles the slot with "%s"', (name) => {
      const { cells, changes } = render()
      cells[0][0].focus()
      expect(key(name).defaultPrevented).toBe(true)
      key(name)
      expect(changes).toEqual([
        { value: [range(1, '09:00', '09:30')], reason: 'keyboard' },
        { value: [], reason: 'keyboard' },
      ])
    })

    it('grows and shrinks a rectangle with Shift and the arrows', () => {
      const { cells, value } = render()
      cells[0][0].focus()
      key('ArrowDown', { shiftKey: true })
      key('ArrowRight', { shiftKey: true })
      expect(value()).toEqual([range(1, '09:00', '10:00'), range(2, '09:00', '10:00')])
      expect(document.activeElement).toBe(cells[1][1])
      key('ArrowUp', { shiftKey: true })
      expect(value()).toEqual([range(1, '09:00', '09:30'), range(2, '09:00', '09:30')])
    })

    it('puts back what a rectangle painted over with Escape, once', () => {
      const { cells, value } = render({ defaultValue: [range(1, '10:00', '10:30')] })
      cells[0][0].focus()
      key('PageDown', { shiftKey: true })
      expect(value()).toEqual([range(1, '09:00', '10:30')])
      expect(key('Escape').defaultPrevented).toBe(true)
      expect(value()).toEqual([range(1, '10:00', '10:30')])
      expect(key('Escape').defaultPrevented).toBe(false)
    })

    it('leaves a value the application replaced to it on Escape', () => {
      const { cells, changes, update, value } = render({ value: [] })
      cells[0][0].focus()
      key('ArrowDown', { shiftKey: true })
      update({ value: changes[0].value })
      expect(value()).toEqual([range(1, '09:00', '10:00')])
      update({ value: [range(3, '11:00', '11:30')] })
      expect(key('Escape').defaultPrevented).toBe(false)
      expect(changes).toHaveLength(1)
    })

    it('undoes nothing once the grid is read-only', () => {
      const { cells, changes, update, value } = render()
      cells[0][0].focus()
      key('ArrowDown', { shiftKey: true })
      update({ readOnly: true })
      expect(key('Escape').defaultPrevented).toBe(false)
      expect(changes).toHaveLength(1)
      expect(value()).toEqual([range(1, '09:00', '10:00')])
    })

    it('keeps the rectangle after a plain move', () => {
      const { cells, value } = render()
      cells[0][0].focus()
      key('ArrowDown', { shiftKey: true })
      key('ArrowDown')
      expect(key('Escape').defaultPrevented).toBe(false)
      expect(value()).toEqual([range(1, '09:00', '10:00')])
    })

    it('tells a rectangle once it rests', () => {
      const { cells, status } = render()
      cells[0][0].focus()
      key('ArrowDown', { shiftKey: true })
      vi.advanceTimersByTime(200)
      key('ArrowDown', { shiftKey: true })
      vi.advanceTimersByTime(200)
      expect(status.textContent).toBe('')
      flushStatus()
      expect(status.textContent!.replace(/\u202f/g, ' ')).toContain('9:00 AM to 10:30 AM')
    })

    it('toggles the row, the column and the grid', () => {
      const { cells, value } = render()
      cells[1][1].focus()
      key(' ', { shiftKey: true })
      expect(value()).toEqual([1, 2, 3].map((day) => range(day, '09:30', '10:00')))
      key(' ', { shiftKey: true })
      expect(value()).toEqual([])
      key(' ', { ctrlKey: true })
      expect(value()).toEqual([range(2, '09:00', '12:00')])
      expect(key('a', { ctrlKey: true }).defaultPrevented).toBe(true)
      expect(value()).toEqual([1, 2, 3].map((day) => range(day, '09:00', '12:00')))
      key('a', { metaKey: true })
      expect(value()).toEqual([])
    })

    it('erases with Delete', () => {
      const { cells, value } = render({ defaultValue: [range(1, '09:00', '10:00')] })
      cells[0][0].focus()
      key('Delete')
      expect(value()).toEqual([range(1, '09:30', '10:00')])
      key('Delete')
      expect(value()).toEqual([range(1, '09:30', '10:00')])
    })
  })

  describe('headers', () => {
    it('toggles the day and the time', () => {
      const { dayButtons, timeButtons, value } = render()
      dayButtons[1].click()
      expect(value()).toEqual([range(2, '09:00', '12:00')])
      dayButtons[1].click()
      expect(value()).toEqual([])
      timeButtons[2].click()
      expect(value()).toEqual([1, 2, 3].map((day) => range(day, '10:00', '10:30')))
    })
  })

  describe('read-only and disabled', () => {
    it.each([{ readOnly: true }, { disabled: true }])('changes nothing with %o', (options) => {
      const { cells, dayButtons, changes } = render(options)
      fire(cells[0][0], 'pointerdown', [0, 0])
      expect(marked(cells, 'data-preview')).toEqual([])
      fire(document, 'pointerup', [0, 0])
      cells[0][0].click()
      dayButtons[0].click()
      cells[0][0].focus()
      key(' ')
      key('a', { ctrlKey: true })
      expect(changes).toEqual([])
      expect(dayButtons[0].getAttribute('aria-disabled')).toBe('true')
    })

    it('still moves through a read-only grid, not into its headers', () => {
      const { cells } = render({ readOnly: true })
      cells[0][0].focus()
      key('ArrowUp')
      expect(document.activeElement).toBe(cells[0][0])
      key('ArrowDown')
      expect(document.activeElement).toBe(cells[0][1])
    })

    it('takes a disabled grid out of the tab order', () => {
      const { table } = render({ disabled: true })
      expect(table.querySelectorAll('[tabindex="0"]')).toHaveLength(0)
      expect(table.getAttribute('aria-disabled')).toBe('true')
    })

    it('gives the tab stop back to a slot when a focused header can no longer act', () => {
      const { cells, dayButtons, update, table } = render()
      dayButtons[1].focus()
      expect(dayButtons[1].getAttribute('tabindex')).toBe('0')
      update({ readOnly: true })
      expect(Array.from(table.querySelectorAll('[tabindex="0"]'))).toEqual([cells[0][0]])
    })

    it('leaves the tab stop on a slot when a header that cannot act takes focus', () => {
      const { cells, dayButtons, update, table } = render({ readOnly: true })
      const stops = () => Array.from(table.querySelectorAll('[tabindex="0"]'))
      dayButtons[1].focus()
      expect(document.activeElement).toBe(dayButtons[1])
      expect(stops()).toEqual([cells[0][0]])
      cells[1][1].focus()
      expect(marked(cells, 'data-highlighted')).toEqual(['2-09:30'])
      dayButtons[1].focus()
      expect(stops()).toEqual([cells[1][1]])
      expect(marked(cells, 'data-highlighted')).toEqual([])
      update({ readOnly: true, days: [1, 2] })
      expect(stops()).toEqual([cells[0][0]])
    })

    it('drops a drag when the grid becomes read-only', () => {
      const { cells, changes, update } = render()
      fire(cells[0][0], 'pointerdown', [0, 0])
      expect(marked(cells, 'data-preview')).toHaveLength(1)
      update({ readOnly: true })
      expect(marked(cells, 'data-preview')).toEqual([])
      fire(document, 'pointerup', [0, 0])
      expect(changes).toEqual([])
    })
  })

  describe('form', () => {
    it('submits the merged ranges as JSON and goes back to the default on reset', () => {
      const { cells, form, input, value, changes } = render({
        name: 'free',
        defaultValue: [range(1, '09:00', '09:30')],
      })
      cells[0][1].click()
      const merged = [range(1, '09:00', '10:00')]
      expect(new FormData(form).get('free')).toBe(JSON.stringify(merged))
      form.reset()
      vi.advanceTimersByTime(10)
      expect(value()).toEqual([range(1, '09:00', '09:30')])
      expect(changes.at(-1)!.reason).toBe('form-reset')
      expect(input.value).toBe(JSON.stringify([range(1, '09:00', '09:30')]))
    })

    it('follows its input to another form', async () => {
      const { cells, form, update, value } = render({ defaultValue: [range(1, '09:00', '09:30')] })
      const other = document.createElement('form')
      other.id = 'other'
      document.body.append(other)
      cells[0][1].click()
      update({ form: 'other' })
      await vi.advanceTimersByTimeAsync(0)
      form.reset()
      vi.advanceTimersByTime(10)
      expect(value()).toEqual([range(1, '09:00', '10:00')])
      other.reset()
      vi.advanceTimersByTime(10)
      expect(value()).toEqual([range(1, '09:00', '09:30')])
    })

    it('is invalid while required and empty', () => {
      const { cells, form } = render({ name: 'free', required: true })
      expect(form.checkValidity()).toBe(false)
      cells[0][0].click()
      expect(form.checkValidity()).toBe(true)
    })

    it('focuses the tab stop when the browser focuses the input', () => {
      const { cells, input } = render({ defaultValue: [range(2, '09:30', '10:00')] })
      input.focus()
      expect(document.activeElement).toBe(cells[1][1])
    })
  })

  describe('AvailabilityGridFieldLink', () => {
    const inField = (
      options: Record<string, unknown> = {},
      given: Record<string, unknown> = {},
    ) => {
      const grid = render(options)
      const label = document.createElement('div')
      label.id = 'label'
      const labelText = document.createElement('span')
      const labelButton = document.createElement('button')
      label.append(labelText, labelButton)
      document.body.append(label)
      const field = {
        disabled: false as boolean | undefined,
        name: undefined as string | undefined,
        state: { touched: false, dirty: false, valid: null, filled: false, focused: false },
        validityData: { initialValue: options.defaultValue ?? [] },
        validationMode: 'onBlur',
        focusOwnerRef: { current: null },
        validation: {
          change: vi.fn(),
          commit: vi.fn(),
          getInputControl: () => null,
          registeredInputs: new Map(),
        },
        registerFieldControl: vi.fn(),
        setFocused: vi.fn(),
        setFilled: vi.fn(),
        setDirty: vi.fn(),
        setTouched: vi.fn(),
        ...given,
      }
      const form = { clearErrors: vi.fn(), elementRef: { current: null } }
      const link = new s.AvailabilityGridFieldLink(grid.instance as never)
      const commit = (labelId: string | undefined = 'label') => {
        const input = {
          id: 'grid-root',
          field,
          form,
          labelable: { labelId, getDescriptionProps: () => ({ 'aria-describedby': 'help' }) },
          scope: undefined,
        }
        link.write(input as never)
        link.sync(input as never)
      }
      commit()
      const registration = () => field.registerFieldControl.mock.lastCall![1]
      return { ...grid, label, labelText, labelButton, field, form, link, commit, registration }
    }

    it('registers the ranges under the name and focuses the tab stop', () => {
      const value = [range(2, '09:30', '10:00')]
      const { cells, table, field, registration } = inField({ name: 'free', defaultValue: value })
      expect(registration()).toMatchObject({ id: 'grid-root', name: 'free', value })
      expect(registration().getValue()).toEqual(value)
      expect(registration().controlRef.current).toBe(cells[1][1])
      expect(field.setFilled).toHaveBeenLastCalledWith(true)
      expect(table.getAttribute('aria-labelledby')).toBe('label')
      expect(table.getAttribute('aria-describedby')).toBe('help')
    })

    it.each([
      { name: 'its own', options: { disabled: true }, given: {} },
      { name: "the Field's", options: {}, given: { disabled: true } },
    ])('registers nothing while disabled by $name', ({ options, given }) => {
      const { registration, table } = inField(options, given)
      expect(registration()).toBe(undefined)
      expect(table.getAttribute('aria-disabled')).toBe('true')
    })

    it('tells the Field of a change: filled, dirty, its errors and the validation', () => {
      const { cells, field, form, commit, registration } = inField({ name: 'free' })
      expect(field.setFilled).toHaveBeenLastCalledWith(false)
      cells[0][0].click()
      commit()
      const value = [range(1, '09:00', '09:30')]
      expect(registration().value).toEqual(value)
      expect(field.setFilled).toHaveBeenLastCalledWith(true)
      expect(field.setDirty).toHaveBeenLastCalledWith(true)
      expect(field.validation.change.mock.calls).toEqual([[value]])
      expect(form.clearErrors.mock.calls).toEqual([['free']])
      cells[0][0].click()
      commit()
      expect(field.setFilled).toHaveBeenLastCalledWith(false)
      expect(field.setDirty).toHaveBeenLastCalledWith(false)
    })

    it('is focused as one control, and touched and validated when focus leaves it', async () => {
      const { cells, field } = inField()
      cells[0][0].focus()
      cells[1][1].focus()
      await vi.advanceTimersByTimeAsync(0)
      expect(field.setFocused.mock.calls).toEqual([[true]])
      expect(field.setTouched).not.toHaveBeenCalled()
      cells[1][1].blur()
      await vi.advanceTimersByTimeAsync(0)
      expect(field.setFocused).toHaveBeenLastCalledWith(false)
      expect(field.setTouched.mock.calls).toEqual([[true]])
      expect(field.validation.commit.mock.calls).toEqual([[[]]])
    })

    it('focuses the tab stop on a press of the label, not of a control in it', () => {
      const { cells, label, labelText, labelButton, commit } = inField()
      labelButton.click()
      expect(document.activeElement).toBe(document.body)
      labelText.click()
      expect(document.activeElement).toBe(cells[0][0])
      cells[0][0].blur()
      const next = document.createElement('div')
      next.id = 'next-label'
      document.body.append(next)
      commit('next-label')
      label.click()
      expect(document.activeElement).toBe(document.body)
      next.click()
      expect(document.activeElement).toBe(cells[0][0])
    })

    it('takes itself out of the Field when it is disposed', () => {
      const { link, registration } = inField()
      expect(registration()).not.toBe(undefined)
      link.dispose()
      expect(registration()).toBe(undefined)
    })
  })
})
