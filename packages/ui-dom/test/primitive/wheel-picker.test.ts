// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { wheelPickerPrehydrationScript } from '../../src/wheel-picker-prehydration'
import { ROW, renderWheelPicker } from '../wheel-picker-fixture'
import type { ColumnGiven, RenderedColumn } from '../wheel-picker-fixture'

const isJSDOM = /jsdom/.test(navigator.userAgent)
const HOURS = ['07', '08', '09', '10', '11', '12']

/** Lets the microtasks, the frame after a change and the warning's timer run. */
const flush = () => new Promise((resolve) => setTimeout(resolve, 40))

type Details = { reason: string; event: Event; cancel(): void }

describe.skipIf(!isJSDOM)('wheelPickerPrimitive', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let module: typeof import('../../src/wheel-picker')
  let warnings: string[] = []
  const cleanups: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    module = await import('../../src/wheel-picker')
  })
  beforeEach(() => {
    warnings = []
    vi.spyOn(console, 'warn').mockImplementation((message) => void warnings.push(String(message)))
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0).reverse()) cleanup()
    document.body.innerHTML = ''
    document.body.removeAttribute('style')
    vi.restoreAllMocks()
  })

  const renderAll = async (
    given: ColumnGiven[],
    more: Parameters<typeof renderWheelPicker>[3] = {},
  ) => {
    const rendered = renderWheelPicker(k, module, given, { layout: false, ...more })
    cleanups.push(rendered.unmount)
    await flush()
    return rendered
  }
  const render = async (
    options: Record<string, unknown> = {},
    more: Parameters<typeof renderWheelPicker>[3] = {},
  ) => {
    const changes: [unknown, string][] = []
    const rendered = await renderAll(
      [
        {
          label: 'Hour',
          options: {
            items: HOURS,
            defaultValue: '09',
            onValueChange: (value: unknown, details: Details) =>
              changes.push([value, details.reason]),
            ...options,
          },
        },
      ],
      more,
    )
    return { ...rendered, column: rendered.columns[0], changes }
  }

  const scroll = (column: RenderedColumn, row: number) => {
    column.element.scrollTop = row * ROW
    column.element.dispatchEvent(new Event('scroll'))
  }
  const rest = (column: RenderedColumn) => column.element.dispatchEvent(new Event('scrollend'))
  /** The component's own smooth scroll gets where it goes. */
  const arrive = (column: RenderedColumn) => {
    column.element.scrollTop = column.scrolls.at(-1)!.top
    column.element.dispatchEvent(new Event('scroll'))
    rest(column)
  }
  const press = (key: string, init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
    document.activeElement!.dispatchEvent(event)
    return event
  }
  const pointerdown = (target: Element, pointerType = 'mouse') =>
    target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType, button: 0 }))
  const drag = (target: Element, type: string, clientY: number, buttons = 1) =>
    target.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        pointerType: 'mouse',
        pointerId: 1,
        button: 0,
        buttons,
        clientY,
      }),
    )
  const click = (target: Element) =>
    target.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
  const focusSelected = (column: RenderedColumn) =>
    column.element.querySelector<HTMLElement>('[aria-selected="true"]')!.focus()

  describe('attributes', () => {
    it('writes the roles, the selection and one tab stop', async () => {
      const { root, column } = await render()
      expect(root.getAttribute('role')).toBe('group')
      expect(column.element.getAttribute('role')).toBe('listbox')
      expect(column.element.getAttribute('tabindex')).toBe('-1')
      expect(column.element.getAttribute('data-base-ui-swipe-ignore')).toBe('y')
      expect(column.items().map((item) => item.getAttribute('role'))).toEqual(
        HOURS.map(() => 'option'),
      )
      expect(column.items().map((item) => item.getAttribute('aria-selected'))).toEqual(
        HOURS.map((hour) => String(hour === '09')),
      )
      expect(column.items().filter((item) => item.tabIndex === 0)).toEqual([column.items()[2]])
      expect(column.items()[2].hasAttribute('data-selected')).toBe(true)
      expect(column.items()[2].getAttribute('data-value')).toBe('09')
    })

    it('selects the first item that is not disabled without a value, and tells no one', async () => {
      const { column, changes } = await render({
        defaultValue: undefined,
        isItemDisabled: (item: string) => item === '07',
      })
      expect(column.selected()).toBe('08')
      expect(column.items()[0].getAttribute('aria-disabled')).toBe('true')
      expect(changes).toEqual([])
    })

    it('puts the value at the centre at once', async () => {
      const { column } = await render()
      expect(column.element.scrollTop).toBe(2 * ROW)
      expect(column.scrolls.map((each) => each.behavior)).toEqual(['instant'])
    })
  })

  describe('names', () => {
    const two = (headers: boolean, attributes?: Record<string, string>) =>
      renderAll(
        [
          { label: 'Hour', options: { items: HOURS }, attributes },
          { label: 'Minute', options: { items: ['00', '30'] } },
        ],
        { headers },
      )

    it.each([{ headers: false }, { headers: true }])(
      'names each column by its label with a header row: $headers',
      async ({ headers }) => {
        const { columns } = await two(headers)
        const ids = columns.map((column) => column.label!.id)
        expect(new Set(ids).size).toBe(2)
        expect(columns.map((each) => each.element.getAttribute('aria-labelledby'))).toEqual(ids)
        expect(warnings).toEqual([])
      },
    )

    it('leaves a column its own name', async () => {
      const { columns } = await two(false, { 'aria-label': 'Hours' })
      expect(columns[0].element.hasAttribute('aria-labelledby')).toBe(false)
    })

    it('warns about a column without a name', async () => {
      await renderAll([{ options: { items: HOURS } }])
      expect(warnings.filter((each) => each.includes('has no accessible name'))).toHaveLength(1)
    })
  })

  describe('scrolling', () => {
    it('selects once, when the scroll has settled', async () => {
      const { root, column, changes } = await render()
      scroll(column, 3)
      scroll(column, 3.6)
      expect(changes).toEqual([])
      expect(column.element.hasAttribute('data-scrolling')).toBe(true)
      expect(root.hasAttribute('data-scrolling')).toBe(true)
      scroll(column, 4)
      rest(column)
      expect(changes).toEqual([['11', 'scroll']])
      expect(column.selected()).toBe('11')
      expect(column.element.hasAttribute('data-scrolling')).toBe(false)
      expect(root.hasAttribute('data-scrolling')).toBe(false)
      rest(column)
      await flush()
      expect(changes).toHaveLength(1)
    })

    it('passes a disabled row on the way it moved', async () => {
      const { column, changes } = await render({ isItemDisabled: (item: string) => item === '11' })
      scroll(column, 4)
      rest(column)
      expect(changes).toEqual([['12', 'scroll']])
      await flush()
      expect(column.scrolls.at(-1)).toEqual({ top: 5 * ROW, behavior: 'smooth' })
    })

    it('scrolls back when the change is canceled', async () => {
      const { column } = await render({
        onValueChange: (_: unknown, details: Details) => details.cancel(),
      })
      scroll(column, 4)
      rest(column)
      await flush()
      expect(column.selected()).toBe('09')
      expect(column.scrolls.at(-1)).toEqual({ top: 2 * ROW, behavior: 'smooth' })
    })

    it('scrolls back when it is read-only', async () => {
      const { column, changes } = await render({ readOnly: true })
      scroll(column, 4)
      rest(column)
      await flush()
      expect(changes).toEqual([])
      expect(column.scrolls.at(-1)).toEqual({ top: 2 * ROW, behavior: 'smooth' })
      expect(column.element.getAttribute('aria-readonly')).toBe('true')
    })

    it('keeps a value from outside waiting until the scroll rests', async () => {
      const { column } = await render({ defaultValue: undefined, value: '09' })
      scroll(column, 3)
      const before = column.scrolls.length
      column.update({ value: '12' })
      await flush()
      expect(column.scrolls).toHaveLength(before)
      rest(column)
      await flush()
      expect(column.scrolls.at(-1)!.top).toBe(5 * ROW)
    })

    it('is not a gesture when the component scrolls', async () => {
      const { column, changes } = await render({ defaultValue: undefined, value: '09' })
      column.update({ value: '12' })
      await flush()
      expect(column.scrolls.at(-1)).toEqual({ top: 5 * ROW, behavior: 'smooth' })
      scroll(column, 4)
      arrive(column)
      await flush()
      expect(changes).toEqual([])
      expect(column.element.hasAttribute('data-scrolling')).toBe(false)
    })

    it.each([
      { name: 'actionsRef', by: 'actions' as const },
      { name: 'a press outside', by: 'press' as const },
      { name: 'a submit', by: 'submit' as const },
    ])('settles at once by $name', async ({ by }) => {
      const form = document.createElement('form')
      document.body.append(form)
      const actionsRef = { current: null as { settle(): void } | null }
      const { column, changes } = await render(
        { name: 'hour' },
        { container: form, options: { actionsRef } },
      )
      let submitted: unknown
      form.addEventListener('submit', (event) => {
        event.preventDefault()
        submitted = new FormData(form).get('hour')
      })
      scroll(column, 3.4)
      expect(changes).toEqual([])
      if (by === 'actions') actionsRef.current!.settle()
      else if (by === 'press') pointerdown(document.body)
      else form.dispatchEvent(new Event('submit', { cancelable: true }))
      expect(changes).toEqual([['10', 'scroll']])
      expect(column.element.scrollTop).toBe(3 * ROW)
      if (by === 'submit') expect(submitted).toBe('10')
    })
  })

  it('waits for the finger where no scrollend tells of the end', async () => {
    const descriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'onscrollend')!
    Reflect.deleteProperty(HTMLElement.prototype, 'onscrollend')
    onTestFinished(() => Object.defineProperty(HTMLElement.prototype, 'onscrollend', descriptor))
    const { column, changes } = await render({}, { scrollEnd: false })
    expect('onscrollend' in column.element).toBe(false)
    const touch = (type: string, identifier: number) =>
      column
        .items()[2]
        .dispatchEvent(
          Object.assign(new Event(type, { bubbles: true }), { changedTouches: [{ identifier }] }),
        )
    const pause = () => new Promise((resolve) => setTimeout(resolve, 200))
    touch('touchstart', 1)
    touch('touchstart', 2)
    scroll(column, 4)
    await pause()
    touch('touchend', 1)
    await pause()
    expect(changes).toEqual([])
    touch('touchcancel', 2)
    await pause()
    expect(changes).toEqual([['11', 'scroll']])
  })

  describe('a scroll cut short', () => {
    it('stays at its row while the last frames of the scroll come in', async () => {
      const { api, column, changes } = await render()
      scroll(column, 3)
      api.settle()
      scroll(column, 3.8)
      expect(column.element.scrollTop).toBe(3 * ROW)
      await new Promise((resolve) => setTimeout(resolve, 150))
      expect(changes).toEqual([['10', 'scroll']])
      scroll(column, 4)
      rest(column)
      expect(changes.at(-1)).toEqual(['11', 'scroll'])
    })

    it('gives way to the reader', async () => {
      const { api, column, changes } = await render()
      scroll(column, 3)
      api.settle()
      column.element.dispatchEvent(new WheelEvent('wheel', { deltaY: 40 }))
      scroll(column, 4)
      expect(column.element.scrollTop).toBe(4 * ROW)
      rest(column)
      expect(changes.at(-1)).toEqual(['11', 'scroll'])
    })
  })

  describe('dragging', () => {
    it('selects the row the mouse leaves at the centre, and its click selects nothing', async () => {
      const { column, changes } = await render()
      const move = (type: string, clientY: number) => drag(column.items()[2], type, clientY)
      move('pointerdown', 100)
      move('pointermove', 40)
      expect(column.element.hasAttribute('data-dragging')).toBe(true)
      expect(column.element.style.scrollSnapType).toBe('none')
      expect(column.element.scrollTop).toBe(2 * ROW + 60)
      move('pointercancel', 40)
      expect(column.element.hasAttribute('data-dragging')).toBe(false)
      expect(column.element.style.scrollSnapType).toBe('y mandatory')
      click(column.items()[0])
      expect(changes).toEqual([])
      arrive(column)
      expect(changes).toEqual([[HOURS[column.element.scrollTop / ROW], 'drag']])
    })

    it('forgets a press whose release it missed', async () => {
      const { column } = await render()
      const [, , row] = column.items()
      drag(row, 'pointerdown', 100)
      drag(row, 'pointermove', 100)
      drag(row, 'pointermove', 40, 0)
      expect(column.element.hasAttribute('data-dragging')).toBe(false)
      expect(column.element.scrollTop).toBe(2 * ROW)
      drag(row, 'pointerdown', 100)
      drag(row, 'pointerdown', 80)
      drag(row, 'pointermove', 60)
      expect(column.element.hasAttribute('data-dragging')).toBe(true)
      expect(column.element.scrollTop).toBe(2 * ROW + 20)
    })
  })

  describe('keys', () => {
    it.each([
      { key: 'ArrowDown', expected: '10' },
      { key: 'ArrowUp', expected: '08' },
      { key: 'Home', expected: '07' },
      { key: 'End', expected: '12' },
      { key: 'PageDown', expected: '12' },
      { key: 'PageUp', expected: '07' },
    ])('$key selects $expected at once and moves focus', async ({ key, expected }) => {
      const { column, changes } = await render()
      focusSelected(column)
      expect(press(key).defaultPrevented).toBe(true)
      expect(changes).toEqual([[expected, 'keyboard']])
      await flush()
      expect(document.activeElement!.textContent).toBe(expected)
      expect(column.scrolls.at(-1)).toEqual({
        top: HOURS.indexOf(expected) * ROW,
        behavior: 'smooth',
      })
    })

    it('goes on smoothly when a key is pressed again', async () => {
      const { column, changes } = await render()
      focusSelected(column)
      const before = column.scrolls.length
      press('ArrowDown')
      await flush()
      press('ArrowDown')
      await flush()
      expect(changes.map(([value]) => value)).toEqual(['10', '11'])
      expect(column.scrolls.slice(before)).toEqual([
        { top: 3 * ROW, behavior: 'smooth' },
        { top: 4 * ROW, behavior: 'smooth' },
      ])
    })

    it.each([
      { key: 'ArrowDown', row: 4, expected: ['11', '12'] },
      { key: 'ArrowUp', row: 3, expected: ['10', '09'] },
      { key: '1', row: 3, expected: ['10', '11'] },
    ])(
      '$key goes on from the row it settles before the owner renders it',
      async ({ key, row, expected }) => {
        const { column, changes } = await render({ defaultValue: undefined, value: '09' })
        focusSelected(column)
        scroll(column, row)
        press(key)
        expect(changes).toEqual([
          [expected[0], 'scroll'],
          [expected[1], 'keyboard'],
        ])
      },
    )

    it('leaves Enter and modified keys, and keeps Space from scrolling', async () => {
      const { column, changes } = await render()
      focusSelected(column)
      expect(press('Enter').defaultPrevented).toBe(false)
      expect(press('ArrowDown', { ctrlKey: true }).defaultPrevented).toBe(false)
      expect(press(' ').defaultPrevented).toBe(true)
      expect(changes).toEqual([])
    })

    it('finds a typed number without its leading zero', async () => {
      const { column, changes } = await render({ defaultValue: '11' })
      focusSelected(column)
      press('8')
      expect(changes).toEqual([['08', 'keyboard']])
    })

    it('goes through the matches of a repeated letter', async () => {
      const { column, changes } = await render({
        items: ['March', 'April', 'May'],
        defaultValue: 'April',
      })
      focusSelected(column)
      press('m')
      press('m')
      expect(changes.map(([value]) => value)).toEqual(['May', 'March'])
    })

    it.each([
      { direction: 'ltr', key: 'ArrowRight' },
      { direction: 'rtl', key: 'ArrowLeft' },
    ])('$key goes to the next column in $direction', async ({ direction, key }) => {
      document.body.style.direction = direction
      const { columns, root } = await renderAll([
        { label: 'Hour', options: { items: HOURS } },
        { label: 'Off', options: { items: ['x'], disabled: true } },
        { label: 'Minute', options: { items: ['00', '30'], defaultValue: '30' } },
      ])
      root.style.direction = direction
      for (const each of columns) each.element.style.direction = direction
      focusSelected(columns[0])
      press(key)
      expect(document.activeElement).toBe(columns[2].items()[1])
      press(key)
      expect(document.activeElement).toBe(columns[2].items()[1])
      press(key === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft')
      expect(document.activeElement).toBe(columns[0].items()[0])
    })

    it('changes nothing while read-only or disabled', async () => {
      const { column, changes } = await render({ readOnly: true })
      focusSelected(column)
      expect(press('ArrowDown').defaultPrevented).toBe(true)
      press('8')
      column.update({ readOnly: false, disabled: true })
      expect(press('ArrowDown').defaultPrevented).toBe(false)
      expect(changes).toEqual([])
      expect(column.items().every((item) => item.tabIndex === -1)).toBe(true)
      column.update({ disabled: false })
      press('ArrowDown')
      expect(changes).toEqual([['10', 'keyboard']])
    })

    it('sends focus on the scroller to the selected item', async () => {
      const { column } = await render()
      column.element.focus()
      expect(document.activeElement).toBe(column.items()[2])
    })
  })

  describe('pressing', () => {
    it('selects the pressed item, not a disabled one', async () => {
      const { column, changes } = await render({ isItemDisabled: (item: string) => item === '08' })
      click(column.items()[1])
      expect(changes).toEqual([])
      click(column.items()[3])
      expect(changes).toEqual([['10', 'item-press']])
    })

    it('only stops a column that is moving', async () => {
      const { column, changes } = await render()
      scroll(column, 3)
      pointerdown(column.items()[4])
      expect(changes).toEqual([['10', 'scroll']])
      click(column.items()[4])
      expect(changes).toHaveLength(1)
      pointerdown(column.items()[4])
      click(column.items()[4])
      expect(changes.at(-1)).toEqual(['11', 'item-press'])
    })

    it('only stops the scroll a key started', async () => {
      const { column, changes } = await render()
      focusSelected(column)
      press('End')
      expect(column.scrolls.at(-1)).toEqual({ top: 5 * ROW, behavior: 'smooth' })
      pointerdown(column.items()[3])
      click(column.items()[3])
      expect(changes).toEqual([['12', 'keyboard']])
      expect(column.element.scrollTop).toBe(5 * ROW)
      await flush()
      pointerdown(column.items()[3])
      click(column.items()[3])
      expect(changes.at(-1)).toEqual(['10', 'item-press'])
    })
  })

  describe('changed items', () => {
    const days = (count: number) => Array.from({ length: count }, (_, index) => index + 1)

    it('moves a lost value to the last item, at once and with reason none', async () => {
      const { column, changes } = await render({ items: days(31), defaultValue: 31 })
      column.update({ items: days(28) })
      expect(column.selected()).toBe('28')
      await flush()
      expect(changes).toEqual([[28, 'none']])
      expect(column.scrolls.at(-1)).toEqual({ top: 27 * ROW, behavior: 'instant' })
    })

    it('tells a controlled owner that keeps the lost value only once', async () => {
      const { column, changes } = await render({
        items: days(31),
        defaultValue: undefined,
        value: 31,
      })
      column.update({ items: days(28) })
      await flush()
      column.update({ items: days(28) })
      await flush()
      expect(changes).toEqual([[28, 'none']])
    })

    it('keeps the item it chose itself when the items change, and repairs it', async () => {
      const { column, changes } = await render({ defaultValue: undefined })
      expect(column.selected()).toBe('07')
      column.update({ items: ['06', ...HOURS] })
      await flush()
      expect(column.selected()).toBe('07')
      expect(changes).toEqual([])
      column.update({ items: ['06', ...HOURS.slice(1)] })
      await flush()
      expect(changes).toEqual([['08', 'none']])
    })

    it('chooses once the items arrive', async () => {
      const { column, changes } = await render({ items: [], defaultValue: undefined })
      column.update({ items: HOURS })
      await flush()
      column.update({ items: ['06', ...HOURS] })
      await flush()
      expect(column.selected()).toBe('07')
      expect(changes).toEqual([])
    })

    it('keeps focus in the column when the focused item goes', async () => {
      const { column } = await render({ items: days(31), defaultValue: 31 })
      focusSelected(column)
      column.update({ items: days(28) })
      await flush()
      expect(document.activeElement).toBe(column.items()[27])
      press('ArrowUp')
      expect(column.selected()).toBe('27')
    })

    it.each([{ to: 'another control' }, { to: 'nothing' }])(
      'leaves focus that moved to $to before the item went',
      async ({ to }) => {
        const { column } = await render({ items: days(31), defaultValue: 31 })
        const button = document.createElement('button')
        document.body.append(button)
        focusSelected(column)
        if (to === 'nothing') (document.activeElement as HTMLElement).blur()
        else button.focus()
        await flush()
        const before = document.activeElement
        column.update({ items: days(28) })
        await flush()
        expect(document.activeElement).toBe(before)
        expect(column.selected()).toBe('28')
      },
    )

    it('keeps the value and its place when the items move', async () => {
      const { column, changes } = await render()
      column.update({ items: ['05', '06', ...HOURS] })
      await flush()
      expect(changes).toEqual([])
      expect(column.selected()).toBe('09')
      expect(column.element.scrollTop).toBe(4 * ROW)
      expect(column.scrolls.every((each) => each.behavior === 'instant')).toBe(true)
    })
  })

  describe('form', () => {
    it('submits the value and goes back to the default on reset', async () => {
      const form = document.createElement('form')
      document.body.append(form)
      const { column, changes } = await render({ name: 'hour' }, { container: form })
      const read = () => new FormData(form).get('hour')
      expect(column.input!.type).toBe('hidden')
      expect(read()).toBe('09')
      focusSelected(column)
      press('End')
      expect(read()).toBe('12')
      form.reset()
      await flush()
      expect(changes.at(-1)).toEqual(['09', 'none'])
      expect(read()).toBe('09')
      column.update({ disabled: true })
      expect(read()).toBe(null)
    })
  })

  it('submits the value a controlled owner keeps while the column moves', async () => {
    const form = document.createElement('form')
    document.body.append(form)
    const { column, changes } = await render(
      { name: 'hour', defaultValue: undefined, value: '09' },
      { container: form },
    )
    let submitted: unknown
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      submitted = new FormData(form).get('hour')
    })
    scroll(column, 5)
    form.dispatchEvent(new Event('submit', { cancelable: true }))
    expect(changes).toEqual([['12', 'scroll']])
    expect(submitted).toBe('09')
  })

  it('submits the value a controlled owner keeps', async () => {
    const { column, changes } = await render({ name: 'hour', defaultValue: undefined, value: '09' })
    focusSelected(column)
    press('End')
    expect(changes).toEqual([['12', 'keyboard']])
    await flush()
    expect(column.selected()).toBe('09')
    expect(column.input!.value).toBe('09')
  })

  it('scrolls server HTML to the selected option', () => {
    document.body.innerHTML = `<div id="column"><i role="option"></i><i role="option" aria-selected="true"></i></div>`
    const column = document.getElementById('column')!
    const option = column.children[1]
    Object.defineProperty(column, 'clientHeight', { value: 200 })
    Object.defineProperty(option, 'offsetTop', { value: 320 })
    Object.defineProperty(option, 'offsetHeight', { value: 40 })
    const scrollTo = vi.fn()
    column.scrollTo = scrollTo as never
    const script = document.createElement('script')
    document.body.append(script)
    vi.spyOn(document, 'currentScript', 'get').mockReturnValue(script)
    // oxlint-disable-next-line no-new-func
    new Function(wheelPickerPrehydrationScript)()
    expect(scrollTo).toHaveBeenCalledWith({ top: 240, behavior: 'instant' })
  })
})
