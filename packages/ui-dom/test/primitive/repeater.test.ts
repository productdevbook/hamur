// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { loadRepeater, renderRepeater } from '../repeater-fixture'

const DELAY = 100

describe('repeaterPrimitive in the DOM', () => {
  let loaded: Awaited<ReturnType<typeof loadRepeater>>
  let warned: ReturnType<typeof vi.spyOn>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    loaded = await loadRepeater(await loadKernel())
  })
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    warned = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  let made = 0
  const render = (
    options: Record<string, unknown> = {},
    given: Omit<NonNullable<Parameters<typeof renderRepeater>[1]>, 'options'> = {},
  ) => {
    made = 0
    const rendered = renderRepeater(loaded, {
      ...given,
      options: {
        defaultValue: ['a', 'b', 'c'],
        name: 'lines',
        createItem: () => `new${(made += 1)}`,
        ...options,
      },
    })
    unmounts.push(rendered.unmount)
    return rendered
  }
  const focused = () => document.activeElement
  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
  const press = (button: HTMLElement) => {
    button.focus()
    expect(focused()).toBe(button)
    button.click()
  }

  it('renders the rows, their names and the names of their buttons', () => {
    const { root, list, row, add } = render()
    expect(list.getAttribute('role')).toBe('list')
    expect(root.hasAttribute('data-empty')).toBe(false)
    expect(row('b').item.getAttribute('data-index')).toBe('1')
    expect(row('b').text.name).toBe('lines.1.text')
    expect(row('b').remove.getAttribute('aria-label')).toBe('Remove item 2')
    expect(row('b').handle.getAttribute('aria-label')).toBe('Reorder item 2')
    expect(row('b').next.getAttribute('aria-label')).toBe('Move item 2 down')
    expect(add.getAttribute('aria-disabled')).toBe('false')
  })

  it('renders the same rows on a server', () => {
    const { kernel, testHost } = loaded.k
    const instance = kernel.createInstance(loaded.repeater.repeaterPrimitive, {
      host: testHost.host('server'),
      options: { defaultValue: ['a', 'b'], name: 'lines', min: 2 },
    })
    const rows = loaded.repeater.selectRepeaterRows(
      instance.state as never,
      instance.options as never,
    )
    expect(rows.map((row) => row.name('price'))).toEqual(['lines.0.price', 'lines.1.price'])
    const remove = instance.part('remove', { key: 'r', item: 'b', inItem: true })
    expect(remove.evaluate({ item: 'b', inItem: true }).attrs).toMatchObject({
      'aria-label': 'Remove item 2',
      'aria-disabled': 'true',
    })
  })

  describe('add', () => {
    it('adds an item at the end and focuses its first field, not its Handle', () => {
      const onValueChange = vi.fn()
      const { add, row, keys } = render({ onValueChange })
      press(add)
      expect(keys()).toEqual(['a', 'b', 'c', 'new1'])
      expect(focused()).toBe(row('new1').text)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][1]).toMatchObject({
        reason: 'trigger-press',
        item: 'new1',
        from: -1,
        to: 3,
      })
    })

    it('says nothing: the focus reads the row', () => {
      const { add, status } = render()
      press(add)
      vi.advanceTimersByTime(DELAY * 5)
      expect(status.textContent).toBe('')
    })

    it('focuses the Item of a row without fields', async () => {
      const { add, row } = render({}, { fields: false })
      press(add)
      await frame()
      expect(focused()).toBe(row('new1').item)
      expect(row('new1').item.getAttribute('tabindex')).toBe('-1')
    })

    it('does nothing at `max`, keeps the focus and is described by the limit', () => {
      const onValueChange = vi.fn()
      const { root, add } = render({ max: 3, onValueChange })
      expect(root.hasAttribute('data-at-max')).toBe(true)
      expect(add.getAttribute('aria-disabled')).toBe('true')
      expect(add.hasAttribute('disabled')).toBe(false)
      const text = document.getElementById(add.getAttribute('aria-describedby')!)
      expect(text!.textContent).toBe('Limit of 3 reached')
      press(add)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(focused()).toBe(add)
    })

    it('warns without `createItem`', () => {
      const { add, keys } = render({ createItem: undefined })
      press(add)
      expect(keys()).toHaveLength(3)
      expect(warned.mock.calls.flat().join()).toContain('without `createItem`')
    })

    it('marks only a row that was added with the starting style', async () => {
      const { add, row } = render()
      expect(row('a').item.hasAttribute('data-starting-style')).toBe(false)
      press(add)
      expect(row('new1').item.hasAttribute('data-starting-style')).toBe(true)
      await frame()
      expect(row('new1').item.hasAttribute('data-starting-style')).toBe(false)
    })
  })

  describe('remove', () => {
    it.each([
      { removed: 'a', target: 'b' },
      { removed: 'b', target: 'c' },
      { removed: 'c', target: 'b' },
    ])('of $removed focuses the first field of $target', ({ removed, target }) => {
      const { row } = render()
      press(row(removed).remove)
      expect(focused()).toBe(row(target).text)
    })

    it('of the only row focuses Add', () => {
      const { row, add, root } = render({ defaultValue: ['a'] })
      press(row('a').remove)
      expect(root.hasAttribute('data-empty')).toBe(true)
      expect(focused()).toBe(add)
    })

    it('reports the item and leaves the value to a cancel, with the focus where it was', async () => {
      const onValueChange = vi.fn((_: unknown, details: { cancel(): void }) => details.cancel())
      const { row, keys, undo } = render({ onValueChange })
      press(row('b').remove)
      await frame()
      expect(onValueChange.mock.calls[0]).toMatchObject([
        ['a', 'c'],
        { reason: 'item-remove-press', item: 'b', from: 1, to: -1 },
      ])
      expect(keys()).toEqual(['a', 'b', 'c'])
      expect(focused()).toBe(row('b').remove)
      expect(row('b').item.hasAttribute('hidden')).toBe(false)
      expect(undo!.isConnected).toBe(false)
    })

    it('says which row left, how many are left, and that it can be undone', () => {
      const { row, status } = render()
      press(row('b').remove)
      expect(status.textContent).toBe('')
      vi.advanceTimersByTime(DELAY)
      expect(status.textContent).toBe('item 2 removed, 2 left. Undo is available.')
    })

    it('does not speak of Undo without the part', () => {
      const { row, status } = render({}, { undo: false })
      press(row('b').remove)
      vi.advanceTimersByTime(DELAY)
      expect(status.textContent).toBe('item 2 removed, 2 left.')
    })

    it('does nothing at `min` and keeps the focus', () => {
      const { row, keys, root } = render({ min: 3 })
      expect(root.hasAttribute('data-at-min')).toBe(true)
      const { remove } = row('a')
      expect(remove.getAttribute('aria-disabled')).toBe('true')
      expect(document.getElementById(remove.getAttribute('aria-describedby')!)!.textContent).toBe(
        'At least 3 required',
      )
      press(remove)
      expect(keys()).toHaveLength(3)
      expect(focused()).toBe(remove)
    })

    it('does nothing while Remove is `disabled`', () => {
      const { row, keys } = render({}, { removeProps: { disabled: true } })
      expect(row('a').remove.hasAttribute('data-disabled')).toBe(true)
      row('a').remove.click()
      expect(keys()).toHaveLength(3)
    })
  })

  describe('undo', () => {
    it('keeps the removed row hidden, without names and disabled, and brings it back', async () => {
      const { row, undo, keys, entries, form, status } = render()
      const { item, text, remove } = row('b')
      text.value = 'typed'
      expect(undo!.isConnected).toBe(false)
      press(remove)
      expect(keys()).toEqual(['a', 'c'])
      expect(item.isConnected).toBe(true)
      expect(item.hasAttribute('hidden')).toBe(true)
      expect(item.hasAttribute('inert')).toBe(true)
      expect(item.hasAttribute('data-removed')).toBe(true)
      expect(text.disabled).toBe(true)
      expect(entries()).toEqual([
        ['lines.0.text', 'text a'],
        ['lines.1.text', 'text c'],
      ])
      text.value = ''
      expect(form.checkValidity()).toBe(true)
      text.value = 'typed'

      press(undo!)
      await Promise.resolve()
      expect(keys()).toEqual(['a', 'b', 'c'])
      expect(row('b').text).toBe(text)
      expect(text.disabled).toBe(false)
      expect(item.hasAttribute('hidden')).toBe(false)
      expect(focused()).toBe(text)
      expect(entries()[1]).toEqual(['lines.1.text', 'typed'])
      expect(undo!.isConnected).toBe(false)
      vi.advanceTimersByTime(DELAY)
      expect(status.textContent).toBe('item 2 restored, position 2 of 3')
    })

    it.each([
      { name: 'an add', act: (r: ReturnType<typeof render>) => r.add.click() },
      { name: 'a move', act: (r: ReturnType<typeof render>) => r.row('a').next.click() },
      {
        name: 'a submit',
        act: (r: ReturnType<typeof render>) =>
          r.form.dispatchEvent(new Event('submit', { cancelable: true })),
      },
      {
        name: 'a value from outside',
        act: (r: ReturnType<typeof render>) => r.update({ value: ['x', 'y'] }),
        value: ['a', 'b', 'c'],
      },
    ])('is given up by $name', ({ act, value }) => {
      const rendered = render(
        value && {
          value,
          onValueChange: (next: unknown) => rendered.update({ value: next }),
        },
      )
      const { item, remove } = rendered.row('b')
      press(remove)
      expect(item.isConnected).toBe(true)
      expect(rendered.undo!.isConnected).toBe(true)
      act(rendered)
      expect(item.isConnected).toBe(false)
      expect(rendered.undo!.isConnected).toBe(false)
    })

    it('is given up by a reset, which brings the first value back', () => {
      const { row, form, keys, undo } = render()
      press(row('b').remove)
      expect(undo!.isConnected).toBe(true)
      form.reset()
      vi.advanceTimersByTime(1)
      expect(keys()).toEqual(['a', 'b', 'c'])
      expect(undo!.isConnected).toBe(false)
      expect(row('b').text.disabled).toBe(false)
    })

    it('holds one removal: a second one lets the first row go', () => {
      const { row, undo, keys } = render()
      const first = row('a').item
      press(row('a').remove)
      press(row('b').remove)
      expect(first.isConnected).toBe(false)
      press(undo!)
      expect(keys()).toEqual(['b', 'c'])
    })

    it('waits for a controlled value that answers later, with what was typed', () => {
      const asked: unknown[] = []
      const { row, undo, update } = render({
        value: ['a', 'b'],
        onValueChange: (next: unknown) => asked.push(next),
      })
      const { item, text, remove } = row('b')
      text.value = 'typed'
      press(remove)
      expect(item.hasAttribute('hidden')).toBe(false)
      update({ value: asked[0] })
      expect(item.hasAttribute('hidden')).toBe(true)
      press(undo!)
      expect(asked[1]).toEqual(['a', 'b'])
      expect(item.isConnected).toBe(true)
      update({ value: asked[1] })
      expect(row('b').text).toBe(text)
      expect(text.value).toBe('typed')
      expect(text.disabled).toBe(false)
      expect(undo!.isConnected).toBe(false)
    })
  })

  it('leaves the focus to the row when Undo leaves before the row came back', async () => {
    document.body.innerHTML =
      '<div><div id="b" hidden><input></div><button id="add"></button><button id="undo"></button></div>'
    const root = document.body.firstElementChild as HTMLElement
    const [add, undo] = ['add', 'undo'].map((id) => document.getElementById(id)!)
    let value: unknown[] = ['a']
    let removal: unknown = { item: 'b', key: 'b', index: 1, rest: ['a'] }
    const controller = new loaded.repeater.RepeaterController(
      () =>
        ({
          value,
          removal,
          min: 0,
          setValue: (next: unknown[]) => {
            value = next
            return true
          },
          setRemoval: (next: unknown) => {
            removal = next
          },
          batch: (fn: () => void) => fn(),
        }) as never,
    )
    root.addEventListener('focusin', (event) => controller.focusChanged(true, event))
    controller.mount(root)
    const row = document.getElementById('b')!
    controller.registerItem(row, () => 'b')
    controller.registerAdd(add)
    const removeUndo = controller.registerUndo(undo)
    controller.afterRender(value)

    undo.focus()
    controller.undo({ trigger: undo })
    expect(value).toEqual(['a', 'b'])
    undo.remove()
    removeUndo()
    await Promise.resolve()
    expect(focused()).toBe(document.body)

    row.hidden = false
    controller.afterRender(value)
    expect(focused()).toBe(row.firstElementChild)
    controller.dispose()
  })

  describe('move', () => {
    it('keeps what was typed with its row and gives it the names of its new place', () => {
      const { row, entries } = render()
      row('a').text.value = 'first'
      press(row('a').next)
      expect(entries()).toEqual([
        ['lines.0.text', 'text b'],
        ['lines.1.text', 'first'],
        ['lines.2.text', 'text c'],
      ])
      expect(focused()).toBe(row('a').next)
    })

    it('announces the row by the name it had', () => {
      const { row, status } = render()
      press(row('a').next)
      expect(status.textContent).toBe('item 1 moved to position 2 of 3')
      expect(row('a').next.getAttribute('aria-label')).toBe('Move item 2 down')
    })

    it('moves with the keys of the Handle', () => {
      const onValueChange = vi.fn()
      const { row, keys } = render({ onValueChange })
      row('a').handle.focus()
      row('a').handle.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true, bubbles: true }),
      )
      expect(keys()).toEqual(['b', 'a', 'c'])
      expect(onValueChange.mock.calls[0][1]).toMatchObject({ reason: 'keyboard', from: 0, to: 1 })
      expect(focused()).toBe(row('a').handle)
    })
  })

  describe('errors of the Form', () => {
    const errors = { 'lines.0.text': 'A', 'lines.1.text': 'B', 'lines.2.text': 'C', other: 'O' }

    it('follow their rows through a removal and an undo', () => {
      const { row, undo, errors: read } = render({}, { errors })
      press(row('a').remove)
      expect(read()).toEqual({ 'lines.0.text': 'B', 'lines.1.text': 'C', other: 'O' })
      press(undo!)
      expect(read()).toEqual({ 'lines.1.text': 'B', 'lines.2.text': 'C', other: 'O' })
    })

    it('follow their rows through a move', () => {
      const { row, errors: read } = render({}, { errors })
      press(row('a').next)
      expect(read()).toEqual({ ...errors, 'lines.0.text': 'B', 'lines.1.text': 'A' })
    })

    it('stay when the change was canceled', () => {
      const { row, errors: read } = render(
        { onValueChange: (_: unknown, details: { cancel(): void }) => details.cancel() },
        { errors },
      )
      press(row('a').remove)
      expect(read()).toBe(errors)
    })
  })

  describe('a controlled value that answers later than a frame, or never', () => {
    const renderAsked = (value: unknown[] = ['a', 'b', 'c']) => {
      const asked: unknown[][] = []
      const rendered = render({ value, onValueChange: (next: unknown[]) => asked.push(next) })
      const answer = () => rendered.update({ value: asked.at(-1) })
      return { ...rendered, answer }
    }

    it('focuses the added row once it is there', async () => {
      const { add, row, answer } = renderAsked()
      press(add)
      await frame()
      expect(focused()).toBe(add)
      answer()
      expect(focused()).toBe(row('new1').text)
    })

    it('focuses the row that came back, and says so', async () => {
      const { row, undo, status, answer } = renderAsked()
      press(row('b').remove)
      answer()
      press(undo!)
      await frame()
      vi.advanceTimersByTime(DELAY)
      expect(status.textContent).toBe('')
      answer()
      await Promise.resolve()
      expect(focused()).toBe(row('b').text)
      vi.advanceTimersByTime(DELAY)
      expect(status.textContent).toBe('item 2 restored, position 2 of 3')
    })

    it('leaves the focus to a user who moved it', async () => {
      const { add, row, answer } = renderAsked()
      press(add)
      row('a').text.focus()
      answer()
      await frame()
      expect(row('new1').text.isConnected).toBe(true)
      expect(focused()).toBe(row('a').text)
    })

    it('leaves the focus once another change was asked for', async () => {
      const { add, row, keys, update } = renderAsked()
      press(add)
      row('a').next.click()
      update({ value: ['b', 'a', 'c', 'new1'] })
      await frame()
      expect(keys()).toContain('new1')
      expect(focused()).toBe(row('a').next)
    })

    it('says a removal only once the row left', () => {
      const { row, status, answer } = renderAsked()
      press(row('b').remove)
      vi.advanceTimersByTime(DELAY * 5)
      expect(status.textContent).toBe('')
      answer()
      vi.advanceTimersByTime(DELAY)
      expect(status.textContent).toBe('item 2 removed, 2 left. Undo is available.')
    })
  })

  describe('actionsRef', () => {
    const withActions = (options: Record<string, unknown> = {}) => {
      const actionsRef: { current: any } = { current: null }
      const rendered = render({ actionsRef, ...options })
      return { ...rendered, actionsRef, actions: actionsRef.current }
    }

    it('adds, removes, moves and undoes, and is empty after the Root left', () => {
      const { actions, actionsRef, keys } = withActions()
      expect(actions.add('x', 1)).toBe(true)
      expect(keys()).toEqual(['a', 'x', 'b', 'c'])
      expect(actions.move('x', 0)).toBe(true)
      expect(keys()).toEqual(['x', 'a', 'b', 'c'])
      expect(actions.remove('a')).toBe(true)
      expect(actions.undo()).toBe(true)
      expect(keys()).toEqual(['x', 'a', 'b', 'c'])
      expect(actions.undo()).toBe(false)
      expect(actions.remove('missing')).toBe(false)
      unmounts.pop()!()
      expect(actionsRef.current).toBe(null)
    })

    it('leaves the focus unless its row was removed, and says what it added', async () => {
      const { actions, row, status } = withActions()
      row('a').text.focus()
      actions.add()
      vi.advanceTimersByTime(DELAY)
      expect(status.textContent).toBe('item 4 added, position 4 of 4')
      actions.remove('b')
      await frame()
      expect(focused()).toBe(row('a').text)
      actions.remove('a')
      expect(focused()).toBe(row('c').text)
    })
  })

  it('moves the focus when a value from outside takes the focused row away, and only then', async () => {
    const { row, update } = render({ value: ['a', 'b', 'c'] })
    row('b').text.focus()
    update({ value: ['b', 'c'] })
    expect(focused()).toBe(row('b').text)
    update({ value: ['c'] })
    expect(focused()).toBe(row('c').text)
    row('c').text.blur()
    await Promise.resolve()
    update({ value: ['d'] })
    expect(focused()).toBe(document.body)
  })

  it.each([
    { option: 'disabled', marks: true },
    { option: 'readOnly', marks: false },
    { option: 'parentDisabled', marks: true },
  ])('changes nothing while `$option`', ({ option, marks }) => {
    const { row, add, keys } = render({ [option]: true })
    for (const button of [add, row('a').remove, row('a').next]) {
      expect(button.getAttribute('aria-disabled')).toBe('true')
      expect(button.hasAttribute('data-disabled')).toBe(marks)
      button.click()
    }
    expect(keys()).toEqual(['a', 'b', 'c'])
  })

  it('tells rows apart by their key, not by their content', () => {
    const { row, keys } = render({
      defaultValue: [{ id: 1 }, { id: 2 }, { id: 3 }],
      itemToStringLabel: (item: { id: number }, index: number) => `line ${item.id} at ${index}`,
    })
    expect(row(2).remove.getAttribute('aria-label')).toBe('Remove line 2 at 1')
    press(row(1).remove)
    expect(keys()).toEqual([{ id: 2 }, { id: 3 }])
    expect(row(2).remove.getAttribute('aria-label')).toBe('Remove line 2 at 0')
  })

  it.each([
    { name: 'a key two items have', defaultValue: ['a', 'a'], text: 'have the key "a"' },
    { name: 'an item without a key', defaultValue: [{}], text: 'has no key' },
    { name: 'fewer items than `min`', defaultValue: ['a'], min: 2, text: '`min` is 2' },
  ])('warns for $name', ({ defaultValue, min, text }) => {
    const { reset } = loaded.warnings
    reset()
    render({ defaultValue, min })
    vi.advanceTimersByTime(1)
    expect(warned.mock.calls.flat().join()).toContain(text)
  })
})
