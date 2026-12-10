// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reset as resetWarnings } from '@hamur/ui-utils/warn'
import { getJsonTreeViewLabels } from '@hamur/ui-core'
import { JSON_TREE_VIEW_MATCH_DELAY, JsonTreeViewController } from '../src/json-tree-view'
import type { JsonTreeViewControllerParams } from '../src/json-tree-view'

const PERSON = {
  name: 'Ada',
  age: 36,
  tags: ['math', 'logic'],
  address: { city: 'London' },
  active: true,
  spouse: null,
}
const LABELS = getJsonTreeViewLabels(undefined)

let writeText: ReturnType<typeof vi.fn>
let warnSpy: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  writeText = vi.fn(() => Promise.resolve())
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  document.body.innerHTML = ''
  window.getSelection()?.removeAllRanges()
  warnSpy.mockRestore()
  vi.useRealTimers()
  resetWarnings()
})

function setup(overrides: Partial<JsonTreeViewControllerParams> = {}) {
  const state = { highlighted: '/name' as unknown, matchCount: 0, hidden: new Set<string>() }
  const announce = vi.fn()
  const onItemCopy = vi.fn()
  const params: JsonTreeViewControllerParams = {
    value: PERSON,
    sortKeys: false,
    rangeThreshold: 100,
    query: '',
    queryTarget: 'all',
    copyable: true,
    labels: LABELS,
    id: 'r1',
    onItemCopy,
    getHighlightedId: () => state.highlighted,
    getMatchCount: () => state.matchCount,
    isRendered: (id) => !state.hidden.has(id),
    announce,
    ...overrides,
  }
  const controller = new JsonTreeViewController(() => params)
  const root = document.createElement('div')
  root.setAttribute('role', 'tree')
  const item = document.createElement('div')
  item.setAttribute('role', 'treeitem')
  item.tabIndex = 0
  item.textContent = 'name: "Ada"'
  root.append(item)
  document.body.append(root)
  controller.setRootElement(root)

  const press = (init: KeyboardEventInit = { key: 'c', ctrlKey: true }, target: Element = item) => {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
    target.dispatchEvent(event)
    return event
  }

  return { controller, params, state, root, item, press, announce, onItemCopy }
}

describe('JsonTreeViewController', () => {
  it('gives Tree the top-level ids, the open-only scope and the children by id', () => {
    const { controller } = setup()
    const tree = controller.getTreeParams()
    expect(tree.items).toEqual(['/name', '/age', '/tags', '/address', '/active', '/spouse'])
    expect(tree.modelScope).toBe('open')
    expect(tree.selectable).toBe(false)
    expect(tree.isItemBranch!('/tags')).toBe(true)
    expect(tree.isItemBranch!('/name')).toBe(false)
    expect(tree.getItemChildren!('/tags')).toEqual(['/tags/0', '/tags/1'])
    expect(tree.itemToStringLabel!('/address')).toBe('address')
    expect(controller.getTreeParams()).toBe(tree)
    expect(controller.getDefaultExpanded(1)).toEqual(['/tags', '/address'])
  })

  it('gives Tree a filter only while the query is not empty', () => {
    const { controller, params } = setup()
    const tree = controller.getTreeParams()
    expect(tree.getFilter!()).toBeNull()
    params.query = 'lon'
    const filter = tree.getFilter!()!
    expect(filter.query).toBe('lon')
    expect(filter.match!('', 'lon', '/address/city')).toBe(false)
    controller.getChildren(controller.getNode('/address')!)
    expect(filter.match!('', 'lon', '/address/city')).toBe(true)
    expect(tree.getFilter!()!.match).toBe(filter.match)
  })

  it('names each type once and merges the app’s aria-describedby first', () => {
    const { controller } = setup()
    const descriptions = controller.getDescriptions()
    expect(descriptions).toHaveLength(11)
    expect(descriptions.find((entry) => entry.type === 'bigint')).toEqual({
      id: 'r1-t-bigint',
      type: 'bigint',
      text: 'big integer',
    })
    const age = controller.getNode('/age')!
    expect(controller.getItemDescribedBy(age, 'hint')).toBe('hint r1-t-number')
    expect(controller.getItemDescribedBy(age, undefined)).toBe('r1-t-number')
  })
})

describe('copy', () => {
  it('writes the focused item on Ctrl+C in the keydown and announces it', async () => {
    const { press, announce, onItemCopy, controller } = setup()
    const event = press()
    expect(event.defaultPrevented).toBe(true)
    expect(writeText).toHaveBeenCalledWith('Ada')
    await Promise.resolve()
    await Promise.resolve()
    expect(announce).toHaveBeenCalledWith('Copied')
    expect(onItemCopy).toHaveBeenCalledWith({
      node: controller.getNode('/name'),
      text: 'Ada',
      failure: null,
    })
  })

  it('takes Meta+C too, and getCopyText replaces the text', () => {
    const { press } = setup({ getCopyText: (node) => node.id })
    press({ key: 'c', metaKey: true })
    expect(writeText).toHaveBeenCalledWith('/name')
  })

  it.each([
    { name: 'no modifier', init: { key: 'c' } },
    { name: 'Alt', init: { key: 'c', ctrlKey: true, altKey: true } },
    { name: 'Shift', init: { key: 'C', ctrlKey: true, shiftKey: true } },
    { name: 'another key', init: { key: 'v', ctrlKey: true } },
  ])('does nothing with $name', ({ init }) => {
    const { press } = setup()
    const event = press(init)
    expect(event.defaultPrevented).toBe(false)
    expect(writeText).not.toHaveBeenCalled()
  })

  it('does nothing from an editable element inside the row', () => {
    const { press, item } = setup()
    const input = document.createElement('input')
    item.append(input)
    expect(press(undefined, input).defaultPrevented).toBe(false)
    expect(writeText).not.toHaveBeenCalled()
    expect(press(undefined, item).defaultPrevented).toBe(true)
  })

  it('leaves Ctrl+C to the browser while text is selected inside the tree', () => {
    const { press, item } = setup()
    const range = document.createRange()
    range.selectNodeContents(item)
    window.getSelection()!.addRange(range)
    expect(press().defaultPrevented).toBe(false)
    expect(writeText).not.toHaveBeenCalled()
    window.getSelection()!.removeAllRanges()
    expect(press().defaultPrevented).toBe(true)
  })

  it('does nothing when copyable is false', () => {
    const { press, controller } = setup({ copyable: false })
    expect(press().defaultPrevented).toBe(false)
    expect(controller.getRootProps()).toEqual({})
  })

  it('announces a failure and reports its code', async () => {
    writeText.mockImplementation(() =>
      Promise.reject(Object.assign(new Error('denied'), { name: 'NotAllowedError' })),
    )
    const { press, announce, onItemCopy } = setup()
    press()
    await vi.waitFor(() => expect(announce).toHaveBeenCalledWith('Copy failed'))
    expect(onItemCopy.mock.calls[0][0].failure).toBe('not-allowed')
  })

  it('dispose() removes the keydown listener', () => {
    const { press, controller } = setup()
    controller.dispose()
    expect(press().defaultPrevented).toBe(false)
    expect(writeText).not.toHaveBeenCalled()
  })
})

describe('highlight', () => {
  it('keeps the last node on Tree’s null and reports null once the node is not rendered', () => {
    const onHighlightChange = vi.fn()
    const { controller, state, params } = setup({ onHighlightChange })
    controller.handleHighlightChange('/age')
    expect(onHighlightChange).toHaveBeenLastCalledWith(controller.getNode('/age'))
    controller.handleHighlightChange(null)
    controller.handleHighlightChange('/age')
    controller.sync()
    expect(onHighlightChange).toHaveBeenCalledTimes(1)

    params.value = { ...PERSON, age: 37 }
    controller.sync()
    expect(onHighlightChange).toHaveBeenCalledTimes(2)
    expect(onHighlightChange.mock.calls[1][0]).toMatchObject({ id: '/age', value: 37 })

    state.hidden.add('/age')
    controller.sync()
    expect(onHighlightChange).toHaveBeenLastCalledWith(null)
    controller.sync()
    expect(onHighlightChange).toHaveBeenCalledTimes(3)
  })
})

describe('match count', () => {
  it('announces and reports the count 300 ms after the last change of the query', () => {
    vi.useFakeTimers()
    const onMatchCountChange = vi.fn()
    const clearStatus = vi.fn()
    const { controller, params, state, announce } = setup({ onMatchCountChange, clearStatus })
    state.matchCount = 1
    params.query = 'l'
    controller.sync()
    vi.advanceTimersByTime(JSON_TREE_VIEW_MATCH_DELAY - 1)
    params.query = 'lo'
    controller.sync()
    vi.advanceTimersByTime(JSON_TREE_VIEW_MATCH_DELAY - 1)
    expect(announce).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(announce).toHaveBeenCalledWith('1 match')
    expect(onMatchCountChange).toHaveBeenCalledWith(1)
    state.matchCount = 0
    params.query = 'lox'
    controller.sync()
    vi.advanceTimersByTime(JSON_TREE_VIEW_MATCH_DELAY)
    expect(announce).toHaveBeenLastCalledWith('No matches')
    announce.mockClear()
    params.query = ''
    controller.sync()
    vi.advanceTimersByTime(JSON_TREE_VIEW_MATCH_DELAY)
    expect(announce).not.toHaveBeenCalled()
    expect(clearStatus).toHaveBeenCalledTimes(1)
  })

  it('recounts once, 300 ms later, when queryTarget changes and the query stays', () => {
    vi.useFakeTimers()
    const onMatchCountChange = vi.fn()
    const { controller, params, state, announce } = setup({ onMatchCountChange })
    state.matchCount = 2
    params.query = 'a'
    controller.sync()
    vi.advanceTimersByTime(JSON_TREE_VIEW_MATCH_DELAY)
    expect(onMatchCountChange).toHaveBeenCalledTimes(1)
    const allMatch = controller.getTreeParams().getFilter()!.match
    expect(allMatch('', 'a', '/name')).toBe(true)

    state.matchCount = 1
    params.queryTarget = 'keys'
    controller.sync()
    const keysMatch = controller.getTreeParams().getFilter()!.match
    expect(keysMatch).not.toBe(allMatch)
    expect(keysMatch('', 'a', '/name')).toBe(true)
    expect(keysMatch('', 'Ada', '/name')).toBe(false)
    controller.sync()
    vi.advanceTimersByTime(JSON_TREE_VIEW_MATCH_DELAY - 1)
    expect(onMatchCountChange).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1)
    expect(onMatchCountChange).toHaveBeenCalledTimes(2)
    expect(onMatchCountChange).toHaveBeenLastCalledWith(1)
    expect(announce).toHaveBeenLastCalledWith('1 match')
    controller.sync()
    vi.advanceTimersByTime(JSON_TREE_VIEW_MATCH_DELAY)
    expect(onMatchCountChange).toHaveBeenCalledTimes(2)
  })

  it('does not count when queryTarget changes while the query is empty', () => {
    vi.useFakeTimers()
    const onMatchCountChange = vi.fn()
    const clearStatus = vi.fn()
    const { controller, params, announce } = setup({ onMatchCountChange, clearStatus })
    controller.sync()
    params.queryTarget = 'values'
    controller.sync()
    vi.advanceTimersByTime(JSON_TREE_VIEW_MATCH_DELAY)
    expect(announce).not.toHaveBeenCalled()
    expect(onMatchCountChange).not.toHaveBeenCalled()
    expect(clearStatus).not.toHaveBeenCalled()
  })

  it('dispose() cancels a pending count', () => {
    vi.useFakeTimers()
    const { controller, params, announce } = setup()
    params.query = 'a'
    controller.sync()
    controller.dispose()
    vi.advanceTimersByTime(JSON_TREE_VIEW_MATCH_DELAY)
    expect(announce).not.toHaveBeenCalled()
  })
})

describe('warnings', () => {
  it('warns once per Root for a function and for a Map', () => {
    const value = { f() {}, g() {}, m: new Map(), n: new Map() }
    const { controller } = setup({ value })
    controller.getNodes()
    const messages = warnSpy.mock.calls.map(([message]) => String(message))
    expect(messages.filter((message) => message.includes('function or symbol'))).toEqual([
      expect.stringContaining("$['f']"),
    ])
    expect(messages.filter((message) => message.includes('received a Map'))).toEqual([
      expect.stringContaining("$['m']"),
    ])
  })
})
