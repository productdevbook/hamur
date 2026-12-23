// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { createLargeEmojiFixture, emojiFixture } from '../../../ui-core/test/emoji-picker-fixture'
import { EMOJI_PICKER_SKIN_TONES } from '../../../ui-core/src/emoji-picker'
import type { EmojiData } from '../../../ui-core/src/emoji-picker'
import { mount } from './mount'

const isJSDOM = /jsdom/.test(navigator.userAgent)

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

interface Mounted {
  element: HTMLElement
  unmount(): void
}

describe('emojiPickerPrimitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let picker: typeof import('../../src/emoji-picker')
  const unmounts: (() => void)[] = []

  beforeAll(async () => {
    k = await loadKernel()
    picker = await import('../../src/emoji-picker')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const track = <T extends Mounted>(mounted: T) => {
    unmounts.push(mounted.unmount)
    return mounted
  }

  function build(options: Record<string, unknown> = {}) {
    const instance = k.kernel.createInstance(picker.emojiPickerPrimitive, {
      host: k.testHost.host(),
      options: { data: emojiFixture, emojiVersion: 15, ...options },
    })
    const root = track(mount(instance as never, 'root', { tag: 'div' }))
    const search = track(
      mount(instance as never, 'search', { tag: 'input', container: () => root.element }),
    )
    const clear = track(
      mount(instance as never, 'searchClear', { tag: 'button', container: () => root.element }),
    )
    const viewport = track(
      mount(instance as never, 'viewport', { tag: 'div', container: () => root.element }),
    )
    const list = track(
      mount(instance as never, 'list', { tag: 'div', container: () => viewport.element }),
    )
    const status = track(
      mount(instance as never, 'status', { tag: 'div', container: () => root.element }),
    )
    const tones = track(
      mount(instance as never, 'skinTone', { tag: 'div', container: () => root.element }),
    )
    const toneItems = EMOJI_PICKER_SKIN_TONES.map((value) =>
      track(
        mount(instance as never, 'skinToneItem', {
          tag: 'button',
          props: { key: `tone-${value}`, value },
          container: () => tones.element,
        }),
      ),
    )
    const mounted = new Map<string, Mounted>()
    const place = (
      key: string,
      slot: string,
      tag: string,
      props: Record<string, unknown>,
      parent: () => Element,
    ) => {
      if (!mounted.has(key)) {
        mounted.set(key, track(mount(instance as never, slot, { tag, props, container: parent })))
      }
      return mounted.get(key)!
    }
    const draw = () => {
      const view = picker.getEmojiPickerView(instance.state as never, instance.options as never)
      const wanted = new Set<string>()
      for (const group of view.window.groups) {
        const groupKey = `group:${group.id}`
        wanted.add(groupKey)
        const groupMount = place(
          groupKey,
          'group',
          'div',
          { key: groupKey, group },
          () => list.element,
        )
        const labelKey = `label:${group.id}`
        wanted.add(labelKey)
        place(labelKey, 'groupLabel', 'div', { key: labelKey, group }, () => groupMount.element)
        for (const row of group.rows) {
          const rowKey = `row:${group.id}:${row.index}`
          wanted.add(rowKey)
          const rowMount = place(
            rowKey,
            'row',
            'div',
            { key: rowKey, row },
            () => groupMount.element,
          )
          for (const cell of row.cells) {
            const cellKey = `cell:${cell.key}`
            wanted.add(cellKey)
            place(cellKey, 'item', 'div', { key: cell.key, cell }, () => rowMount.element)
          }
        }
      }
      for (const [key, entry] of mounted) {
        if (!wanted.has(key)) {
          entry.unmount()
          mounted.delete(key)
        }
      }
      return view
    }
    const stop = instance.watch((tracker) => {
      void picker.getEmojiPickerView(
        instance.view(tracker).state as never,
        instance.view(tracker).options as never,
      )
      queueMicrotask(draw)
    })
    unmounts.push(stop)
    draw()
    const view = () => picker.getEmojiPickerView(instance.state as never, instance.options as never)
    const cells = () => [...list.element.querySelectorAll<HTMLElement>('[role="gridcell"]')]
    const cell = (name: string) =>
      cells().find((element) => element.getAttribute('aria-label') === name)!
    const keydown = (element: Element, key: string, init: KeyboardEventInit = {}) => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
      element.dispatchEvent(event)
      return event
    }
    const type = (text: string) => {
      const input = search.element as HTMLInputElement
      input.focus()
      input.value = text
      input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
    }
    return {
      instance,
      root,
      search: search.element as HTMLInputElement,
      clear,
      viewport: viewport.element,
      list: list.element,
      status: status.element,
      tones: tones.element,
      toneItems: toneItems.map((item) => item.element),
      view,
      cells,
      cell,
      keydown,
      type,
    }
  }

  async function ready(options: Record<string, unknown> = {}) {
    const picked = build(options)
    await flush()
    await flush()
    return picked
  }

  it('renders a grid of named cells with one-based row and column indices', async () => {
    const { list, cells } = await ready({ columns: 5, virtualized: false })
    expect(list.getAttribute('role')).toBe('grid')
    expect(list.getAttribute('aria-colcount')).toBe('5')
    const rowCount = Number(list.getAttribute('aria-rowcount'))
    expect(rowCount).toBe(3 + 2 + 2 + 1 + 1)
    const rows = [...list.querySelectorAll('[role="row"]')]
    expect(rows.map((row) => row.getAttribute('aria-rowindex'))).toContain('1')
    expect(rows.map((row) => row.getAttribute('aria-rowindex'))).not.toContain('0')
    expect(list.querySelectorAll('[role="rowgroup"]')).toHaveLength(5)
    const first = cells()[0]!
    expect(first.getAttribute('aria-label')).toBe('grinning face')
    expect(first.getAttribute('aria-colindex')).toBe('1')
    expect(cells()[2]!.getAttribute('aria-colindex')).toBe('3')
    expect(cells()[5]!.getAttribute('aria-colindex')).toBe('1')
    expect(first.hasAttribute('title')).toBe(false)
  })

  it('names each rowgroup after its group and hides the label from assistive technology', async () => {
    const { list } = await ready()
    const groups = [...list.querySelectorAll('[role="rowgroup"]')]
    expect(groups.map((group) => group.getAttribute('aria-label'))).toEqual([
      'Smileys',
      'People',
      'Food',
      'Flags',
      'Custom',
    ])
    expect(list.querySelector('[data-group][aria-hidden="true"]')).not.toBeNull()
  })

  it('has one tab stop that follows the highlighted cell', async () => {
    const { cells, cell, keydown } = await ready()
    const stops = () => cells().filter((element) => element.tabIndex === 0)
    expect(stops()).toHaveLength(1)
    expect(stops()[0]).toBe(cells()[0])
    cells()[0]!.focus()
    keydown(cells()[0]!, 'ArrowRight')
    await flush()
    expect(document.activeElement).toBe(cells()[1])
    expect(stops()).toEqual([cell('grinning face with big eyes')])
  })

  it('moves into the grid with Down from the search and back with Up from the first row', async () => {
    const { search, cells, keydown } = await ready()
    search.focus()
    const down = keydown(search, 'ArrowDown')
    await flush()
    expect(down.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(cells()[0])
    expect(cells()[0]!.hasAttribute('data-highlighted')).toBe(true)
    keydown(cells()[0]!, 'ArrowUp')
    expect(document.activeElement).toBe(search)
  })

  it('moves by cell, row, line and page with the keys of a grid', async () => {
    const { cells, keydown, cell } = await ready({ columns: 4 })
    cells()[0]!.focus()
    const press = async (key: string, init?: KeyboardEventInit) => {
      keydown(document.activeElement!, key, init)
      await flush()
    }
    await press('ArrowDown')
    expect(document.activeElement).toBe(cells()[4])
    await press('ArrowRight')
    expect(document.activeElement).toBe(cells()[5])
    await press('End')
    expect(document.activeElement).toBe(cells()[7])
    await press('Home')
    expect(document.activeElement).toBe(cells()[4])
    await press('ArrowLeft')
    expect(document.activeElement).toBe(cells()[3])
    await press('End', { ctrlKey: true })
    expect(document.activeElement).toBe(cell('party parrot'))
    await press('Home', { ctrlKey: true })
    expect(document.activeElement).toBe(cells()[0])
  })

  it('clamps Down to the last cell of a shorter row', async () => {
    const { keydown, cell } = await ready({ columns: 5 })
    cell('crying face').focus()
    keydown(document.activeElement!, 'ArrowDown')
    await flush()
    expect(document.activeElement).toBe(cell('shaking face'))
  })

  it('follows the visual direction in right-to-left', async () => {
    const { cells, keydown } = await ready({ direction: 'rtl' })
    cells()[1]!.focus()
    keydown(cells()[1]!, 'ArrowLeft')
    await flush()
    expect(document.activeElement).toBe(cells()[2])
  })

  it('hands a printable key typed in the grid to the search field', async () => {
    const onSearchChange = vi.fn()
    const { cells, keydown, search, status } = await ready({ onSearchChange })
    cells()[3]!.focus()
    const event = keydown(cells()[3]!, 'p')
    await flush()
    expect(event.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(search)
    expect(search.value).toBe('p')
    expect(onSearchChange).toHaveBeenCalledTimes(1)
    expect(onSearchChange.mock.calls[0]![0]).toBe('p')
    expect(onSearchChange.mock.calls[0]![1].reason).toBe('input-change')
    expect(status.textContent).not.toBe('')
  })

  it('leaves Space and modifier keys in the grid alone', async () => {
    const onSearchChange = vi.fn()
    const { cells, keydown } = await ready({ onSearchChange })
    cells()[0]!.focus()
    expect(keydown(cells()[0]!, 'a', { ctrlKey: true }).defaultPrevented).toBe(false)
    expect(onSearchChange).not.toHaveBeenCalled()
  })

  it('filters by the search, announces how many were found and none when there are none', async () => {
    const { type, cells, status, root } = await ready()
    type('smile')
    await flush()
    expect(status.textContent).toBe('5 emoji found')
    expect(cells().length).toBe(5)
    expect(root.element.hasAttribute('data-searching')).toBe(true)
    type('qqq')
    await flush()
    expect(status.textContent).toBe('No emoji found')
    expect(root.element.hasAttribute('data-empty')).toBe(true)
    type('')
    await flush()
    expect(root.element.hasAttribute('data-searching')).toBe(false)
  })

  it('clears a filled search with Escape and leaves an empty one to the host', async () => {
    const { type, search, keydown } = await ready()
    type('pizza')
    await flush()
    const first = keydown(search, 'Escape')
    await flush()
    expect(first.defaultPrevented).toBe(true)
    expect(search.value).toBe('')
    const second = keydown(search, 'Escape')
    expect(second.defaultPrevented).toBe(false)
  })

  it('clears the search with the clear button and gives the focus back to the field', async () => {
    const { type, search, clear } = await ready()
    expect(clear.element.isConnected).toBe(false)
    type('pizza')
    await flush()
    expect(clear.element.isConnected).toBe(true)
    expect(clear.element.getAttribute('aria-label')).toBe('Clear search')
    clear.element.click()
    await flush()
    expect(search.value).toBe('')
    expect(document.activeElement).toBe(search)
  })

  it('selects with Enter, Space and a click, in the reasons of each', async () => {
    const onEmojiSelect = vi.fn()
    const { cell, keydown } = await ready({ onEmojiSelect })
    cell('pizza').focus()
    keydown(cell('pizza'), 'Enter')
    keydown(cell('pizza'), ' ')
    cell('banana').click()
    expect(onEmojiSelect.mock.calls.map((call) => call[1].reason)).toEqual([
      'keyboard',
      'keyboard',
      'item-press',
    ])
    expect(onEmojiSelect.mock.calls[0]![0]).toMatchObject({
      emoji: '🍕',
      neutral: '🍕',
      value: '🍕',
      name: 'pizza',
      group: 'food',
      version: 1,
      custom: null,
      skinTone: 'none',
    })
  })

  it('passes the glyph with the skin tone applied and the entry of a custom emoji', async () => {
    const onEmojiSelect = vi.fn()
    const { cell } = await ready({ onEmojiSelect, skinTone: 'dark' })
    cell('thumbs up').click()
    expect(onEmojiSelect.mock.calls[0]![0]).toMatchObject({
      emoji: '👍🏿',
      neutral: '👍',
      skinTone: 'dark',
    })
    cell('party parrot').click()
    expect(onEmojiSelect.mock.calls[1]![0].custom).toMatchObject({ id: 'party-parrot' })
    expect(onEmojiSelect.mock.calls[1]![0].value).toBe('party-parrot')
  })

  it('sets the value only when selectable, marks every cell and lets the details cancel it', async () => {
    const onValueChange = vi.fn()
    const first = await ready({ onValueChange })
    first.cell('pizza').click()
    expect(onValueChange).not.toHaveBeenCalled()
    expect(first.cell('pizza').hasAttribute('aria-selected')).toBe(false)
    document.body.innerHTML = ''

    const second = await ready({ selectable: true, onValueChange })
    expect(second.cells().every((cell) => cell.getAttribute('aria-selected') === 'false')).toBe(
      true,
    )
    second.cell('pizza').click()
    await flush()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0]![0]).toBe('🍕')
    expect(second.cell('pizza').getAttribute('aria-selected')).toBe('true')
    expect(second.cell('banana').getAttribute('aria-selected')).toBe('false')
    expect(second.cell('pizza').hasAttribute('data-selected')).toBe(true)
  })

  it('stops the value change when onEmojiSelect cancels the details', async () => {
    const { cell } = await ready({
      selectable: true,
      onEmojiSelect: (_: unknown, details: { cancel(): void }) => details.cancel(),
    })
    cell('pizza').click()
    await flush()
    expect(cell('pizza').getAttribute('aria-selected')).toBe('false')
  })

  it('ignores interaction while disabled or read-only', async () => {
    const onEmojiSelect = vi.fn()
    const { cell } = await ready({ onEmojiSelect, disabled: true })
    cell('pizza').click()
    expect(onEmojiSelect).not.toHaveBeenCalled()
    document.body.innerHTML = ''
    const readOnly = await ready({ onEmojiSelect, readOnly: true })
    readOnly.cell('pizza').click()
    expect(onEmojiSelect).not.toHaveBeenCalled()
  })

  it('applies the skin tone to the cells with variants and checks one radio', async () => {
    const onSkinToneChange = vi.fn()
    const { toneItems, view, tones, keydown } = await ready({ onSkinToneChange })
    expect(tones.getAttribute('role')).toBe('radiogroup')
    expect(toneItems.map((item) => item.getAttribute('aria-checked'))).toEqual([
      'true',
      'false',
      'false',
      'false',
      'false',
      'false',
    ])
    expect(toneItems.filter((item) => item.tabIndex === 0)).toHaveLength(1)
    toneItems[3]!.click()
    await flush()
    expect(onSkinToneChange.mock.calls[0]![0]).toBe('medium')
    expect(toneItems[3]!.getAttribute('aria-checked')).toBe('true')
    expect(toneItems[3]!.tabIndex).toBe(0)
    expect(view().model.cells.find((cell) => cell.name === 'waving hand')!.emoji).toBe('👋🏽')
    expect(view().model.cells.find((cell) => cell.name === 'pizza')!.emoji).toBe('🍕')
    toneItems[3]!.focus()
    keydown(toneItems[3]!, 'ArrowRight')
    await flush()
    expect(document.activeElement).toBe(toneItems[4])
    expect(toneItems[4]!.getAttribute('aria-checked')).toBe('true')
    expect(toneItems[3]!.getAttribute('aria-label')).toBe('Medium')
  })

  it('hides what a number as emojiVersion says the platform cannot draw', async () => {
    const { view, cell, list } = await ready({ emojiVersion: 13 })
    expect(view().model.cells.some((entry) => entry.name === 'melting face')).toBe(false)
    expect(cell('smiling face with tear')).toBeDefined()
    expect(Number(list.getAttribute('aria-rowcount'))).toBe(view().model.rows.length)
  })

  it('detects the version from the data itself, one probe per version', () => {
    const drawn: string[] = []
    const support = picker.detectSupportedEmojiVersion(emojiFixture, (glyph) => {
      drawn.push(glyph)
      return emojiFixture.emojis.find((entry) => entry.emoji === glyph)!.version <= 13
    })
    expect(support).toEqual({ version: 13, flags: true })
    expect(drawn).toContain('🫠')
    expect(new Set(drawn).size).toBe(drawn.length)
    expect(
      picker.detectSupportedEmojiVersion(
        emojiFixture,
        (glyph) => !glyph.startsWith('🇩') && !glyph.startsWith('🇹'),
      ),
    ).toMatchObject({ flags: false })
    expect(picker.detectSupportedEmojiVersion(emojiFixture, () => null)).toEqual({
      version: null,
      flags: true,
    })
  })

  it('shows nothing hidden in an environment that cannot probe', async () => {
    const { view } = await ready({ emojiVersion: 'auto' })
    expect(view().status).toBe('ready')
    expect(view().model.cells.some((entry) => entry.name === 'melting face')).toBe(true)
  })

  it('loads data from a function that returns a promise and reports the failure', async () => {
    const loaded = build({ data: () => Promise.resolve(emojiFixture) })
    expect(loaded.view().status).toBe('loading')
    expect(loaded.root.element.hasAttribute('data-loading')).toBe(true)
    await flush()
    await flush()
    expect(loaded.view().status).toBe('ready')
    expect(loaded.root.element.hasAttribute('data-loading')).toBe(false)
    document.body.innerHTML = ''
    const failed = build({ data: () => Promise.reject(new Error('offline')) })
    await flush()
    await flush()
    expect(failed.view().status).toBe('error')
    expect(failed.status.textContent).toBe('Emoji could not be loaded')
  })

  it('runs a data function once on mount and ignores a late promise after unmount', async () => {
    let resolve!: (data: EmojiData) => void
    const data = vi.fn(() => new Promise<EmojiData>((done) => (resolve = done)))
    const loaded = build({ data })
    await flush()
    expect(data).toHaveBeenCalledTimes(1)
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    resolve(emojiFixture)
    await flush()
    expect(loaded.view().status).toBe('loading')
  })

  it('renders the recent group first and drops it while searching', async () => {
    const { view, type } = await ready({ recent: ['🍕', 'party-parrot'] })
    expect(view().model.groups[0]!.id).toBe('recent')
    expect(view().model.groups[0]!.label).toBe('Recent')
    type('pizza')
    await flush()
    expect(view().model.groups.map((group) => group.id)).toEqual(['search-results'])
  })

  // In a browser a Viewport with no height of its own is as high as every row.
  it.skipIf(!isJSDOM)(
    'renders only the rows near the scroll position, with the total in the grid',
    async () => {
      const data = createLargeEmojiFixture(4, 400)
      const { list, view, viewport, instance } = await ready({ data, columns: 8 })
      const total = view().model.rows.length
      expect(total).toBe(200)
      expect(Number(list.getAttribute('aria-rowcount'))).toBe(200)
      const renderedRows = () => [...list.querySelectorAll('[role="row"]')]
      expect(renderedRows().length).toBeLessThan(total)
      expect(renderedRows()[0]!.getAttribute('aria-rowindex')).toBe('1')

      Object.defineProperty(viewport, 'clientHeight', { value: 300, configurable: true })
      Object.defineProperty(viewport, 'scrollTop', {
        value: 3000,
        writable: true,
        configurable: true,
      })
      viewport.dispatchEvent(new Event('scroll'))
      await flush()
      await flush()
      const indices = renderedRows().map((row) => Number(row.getAttribute('aria-rowindex')))
      expect(Math.max(...indices)).toBeGreaterThan(90)
      expect(Math.min(...indices)).toBeGreaterThan(1)
      expect(instance.state).toBeDefined()
    },
  )

  it('renders every row when virtualized is off', async () => {
    const data = createLargeEmojiFixture(2, 200)
    const { list } = await ready({ data, virtualized: false })
    expect(list.querySelectorAll('[role="row"]')).toHaveLength(50)
  })

  it('keeps the focused row rendered when it is scrolled out of the window', async () => {
    const data = createLargeEmojiFixture(4, 400)
    const { cells, keydown, list } = await ready({ data })
    cells()[0]!.focus()
    keydown(cells()[0]!, 'End', { ctrlKey: true })
    await flush()
    await flush()
    expect(document.activeElement!.getAttribute('aria-label')).toBe('emoji 3-399')
    const rows = [...list.querySelectorAll('[role="row"]')]
    expect(rows.some((row) => row.getAttribute('aria-rowindex') === '200')).toBe(true)
  })

  it('places the group a category jumps to at its offset while a cell groups away keeps focus', async () => {
    const data = createLargeEmojiFixture(4, 400)
    const { cells, viewport, view, instance } = await ready({ data })
    const category = track(
      mount(instance as never, 'category', {
        tag: 'button',
        props: { key: 'c3', value: 'group-3' },
        container: () => document.body,
      }),
    )
    Object.defineProperty(viewport, 'clientHeight', { value: 300, configurable: true })
    Object.defineProperty(viewport, 'scrollTop', { value: 0, writable: true, configurable: true })
    cells()[0]!.focus()
    await flush()
    category.element.click()
    await flush()
    const { window, rowHeight, labelHeight } = view()
    expect(window.groups[0]!.rows[0]!.index).toBe(0)
    let top = window.before
    let target: number | null = null
    for (const group of window.groups) {
      top += labelHeight
      for (const row of group.rows) {
        top += row.before ?? 0
        if (target === null && group.id === 'group-3') {
          target = top
        }
        top += rowHeight + (row.after ?? 0)
      }
    }
    expect(viewport.scrollTop).toBe(3 * (labelHeight + 50 * rowHeight))
    expect(target).toBe(viewport.scrollTop + labelHeight)
  })

  it('scrolls a category group to the top and marks the category in view', async () => {
    const data = createLargeEmojiFixture(4, 400)
    const { viewport, instance } = await ready({ data })
    const category = track(
      mount(instance as never, 'category', {
        tag: 'button',
        props: { key: 'c1', value: 'group-1' },
        container: () => document.body,
      }),
    )
    const first = track(
      mount(instance as never, 'category', {
        tag: 'button',
        props: { key: 'c0', value: 'group-0' },
        container: () => document.body,
      }),
    )
    Object.defineProperty(viewport, 'scrollTop', { value: 0, writable: true, configurable: true })
    expect(first.element.getAttribute('aria-current')).toBe('true')
    expect(category.element.getAttribute('aria-label')).toBe('Group 1')
    category.element.click()
    await flush()
    expect(viewport.scrollTop).toBe(28 + 50 * 32 + 0)
    expect(category.element.getAttribute('aria-current')).toBe('true')
    expect(first.element.hasAttribute('aria-current')).toBe(false)
  })

  it('turns the search into a combobox that points at the highlighted cell in keepSearchFocus', async () => {
    const onEmojiSelect = vi.fn()
    const { search, keydown, cells } = await ready({ keepSearchFocus: true, onEmojiSelect })
    expect(search.getAttribute('role')).toBe('combobox')
    expect(search.getAttribute('aria-haspopup')).toBe('grid')
    expect(search.hasAttribute('aria-activedescendant')).toBe(false)
    expect(cells().every((cell) => cell.tabIndex === -1)).toBe(true)
    search.focus()
    keydown(search, 'ArrowDown')
    await flush()
    expect(document.activeElement).toBe(search)
    expect(search.getAttribute('aria-activedescendant')).toBe(cells()[0]!.id)
    expect(cells()[0]!.hasAttribute('data-highlighted')).toBe(true)
    keydown(search, 'ArrowRight')
    await flush()
    expect(search.getAttribute('aria-activedescendant')).toBe(cells()[1]!.id)
    const enter = keydown(search, 'Enter')
    expect(enter.defaultPrevented).toBe(true)
    expect(onEmojiSelect.mock.calls[0]![0].name).toBe('grinning face with big eyes')
  })

  it('keeps Left and Right with the caret while no cell is highlighted in keepSearchFocus', async () => {
    const { search, keydown } = await ready({ keepSearchFocus: true })
    search.focus()
    expect(keydown(search, 'ArrowLeft').defaultPrevented).toBe(false)
    expect(keydown(search, 'ArrowRight').defaultPrevented).toBe(false)
  })

  it('names the controls from the labels and lets the app translate them', async () => {
    const { search, toneItems, tones } = await ready({
      labels: { search: 'Ara', skinTone: 'Ten', skinTones: { dark: 'Koyu' } },
    })
    expect(search.getAttribute('aria-label')).toBe('Ara')
    expect(tones.getAttribute('aria-label')).toBe('Ten')
    expect(toneItems[5]!.getAttribute('aria-label')).toBe('Koyu')
  })

  it('submits the chosen emoji through a hidden input only when selectable', async () => {
    const { instance, cell } = await ready({ selectable: true, name: 'reaction' })
    const input = track(mount(instance as never, 'input', { tag: 'input' }))
    expect(input.element.getAttribute('type')).toBe('hidden')
    expect(input.element.getAttribute('name')).toBe('reaction')
    cell('pizza').click()
    await flush()
    expect(input.element.getAttribute('value')).toBe('🍕')
    document.body.innerHTML = ''
    const plain = await ready({ name: 'reaction' })
    const absent = track(mount(plain.instance as never, 'input', { tag: 'input' }))
    expect(absent.element.isConnected).toBe(false)
  })
})
