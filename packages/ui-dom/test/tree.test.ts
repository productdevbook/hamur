// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_TREE_LABELS } from '@hamur/ui-core'
import {
  TreeController,
  createTreeChangeDetails,
  getTreeHiddenInputs,
  getTreeItemProps,
  getTreeRootProps,
} from '../src/tree'
import type { TreeControllerParams, TreeItemMeta, TreeKeyboardEvent } from '../src/tree'

/**
 * The DOM glue of Tree without a framework: a small adapter holds the value and the expansion,
 * registers one element per item of the data, and sends key and click events to the controller.
 * The behavior tests cover the same paths through every adapter.
 */

const CHILDREN: Record<string, readonly string[]> = {
  docs: ['intro', 'api'],
  api: ['tree', 'select'],
  reports: ['q3', 'q4'],
}
const ROOTS = ['docs', 'reports', 'readme']
const NAMES: Record<string, string> = {
  docs: 'Docs',
  intro: 'Intro',
  api: 'API',
  tree: 'Tree',
  select: 'Select',
  reports: 'Reports',
  q3: 'Q3',
  q4: 'Q4',
  readme: 'Readme',
}

const controllers: TreeController[] = []

afterEach(() => {
  controllers.splice(0).forEach((controller) => controller.dispose())
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

function setup(
  options: {
    params?: Partial<TreeControllerParams>
    value?: unknown
    expanded?: string[]
    disabled?: string[]
  } = {},
) {
  let value: unknown = options.value ?? (options.params?.multiple ? [] : null)
  let expanded: unknown[] = options.expanded ?? []
  const commits: { value: unknown; reason: string; item: unknown }[] = []
  const expandedCommits: { value: unknown[]; reason: string }[] = []
  const root = document.createElement('div')
  root.setAttribute('role', 'tree')
  const status = document.createElement('div')
  document.body.append(root, status)

  const params: TreeControllerParams = {
    multiple: false,
    cascade: false,
    cascadeValue: 'all',
    selectable: true,
    disallowEmptySelection: false,
    expandOnPress: true,
    readOnly: false,
    disabled: false,
    orientation: 'vertical',
    loopFocus: false,
    direction: 'ltr',
    allowMove: false,
    isItemEqualToValue: Object.is,
    items: ROOTS,
    getItemChildren: (item: string) => CHILDREN[item],
    itemToStringLabel: (item: string) => NAMES[item],
    labels: DEFAULT_TREE_LABELS,
    getValue: () => value,
    getExpanded: () => expanded,
    commit(next, reason, _event, extra) {
      commits.push({ value: next, reason, item: extra.item })
      value = next
    },
    commitExpanded(next, reason) {
      expandedCommits.push({ value: next, reason })
      expanded = next
      return true
    },
    onStateChange() {},
    ...options.params,
  }
  const controller = new TreeController(() => params)
  controllers.push(controller)
  controller.setRootElement(root)
  controller.setStatusElement(status)
  Object.assign(status, controller.getStatusProps())

  const elements: Record<string, HTMLElement> = {}
  for (const name of Object.keys(NAMES)) {
    const element = document.createElement('div')
    element.textContent = NAMES[name]
    element.tabIndex = -1
    root.append(element)
    elements[name] = element
    const meta: TreeItemMeta = {
      value: name,
      parent: null,
      disabled: options.disabled?.includes(name) ?? false,
      selectable: undefined,
      expandable: false,
      hasGroup: false,
      active: false,
      getText: () => NAMES[name],
    }
    controller.registerItem(element, () => meta)
  }

  const key = (target: string, pressed: string, modifiers: Partial<TreeKeyboardEvent> = {}) => {
    const event: TreeKeyboardEvent = {
      key: pressed,
      shiftKey: false,
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      target: elements[target],
      preventDefault: vi.fn(),
      stopPropagation: vi.fn(),
      ...modifiers,
    }
    controller.onKeyDown(event)
    return event
  }

  const rows = () => controller.getRows().map((row) => row.value)

  return {
    controller,
    elements,
    status,
    commits,
    expandedCommits,
    key,
    rows,
    params,
    getValue: () => value,
    getExpanded: () => expanded,
  }
}

describe('TreeController', () => {
  it('lists the visible rows from the data and the expansion', () => {
    const { rows } = setup({ expanded: ['docs'] })
    expect(rows()).toEqual(['docs', 'intro', 'api', 'reports', 'readme'])
  })

  it('reports level, position, size and the tab stop of an item', () => {
    const { controller } = setup({ expanded: ['docs'] })
    const info = controller.getItemInfo('api', 1)
    expect(info).toMatchObject({ level: 2, posinset: 2, setsize: 2, branch: true, expanded: false })
    expect(controller.getItemInfo('docs', 1).tabStop).toBe(true)
    expect(controller.getItemInfo('readme', 1).branch).toBe(false)
  })

  it('puts the tab stop on the nearest visible ancestor of the selection', () => {
    const { controller } = setup({ value: 'q3' })
    expect(controller.getTabStopElement()?.textContent).toBe('Reports')
  })

  it('Down and Up move focus over the visible rows', () => {
    const { elements, key } = setup({ expanded: ['docs'] })
    elements.docs.focus()
    key('docs', 'ArrowDown')
    expect(document.activeElement).toBe(elements.intro)
    key('intro', 'ArrowUp')
    expect(document.activeElement).toBe(elements.docs)
  })

  it('Right expands a closed parent and then enters it; Left goes back and collapses', () => {
    const { elements, key, expandedCommits, getExpanded } = setup()
    elements.docs.focus()
    key('docs', 'ArrowRight')
    expect(getExpanded()).toEqual(['docs'])
    expect(expandedCommits[0].reason).toBe('keyboard')
    key('docs', 'ArrowRight')
    expect(document.activeElement).toBe(elements.intro)
    key('intro', 'ArrowLeft')
    expect(document.activeElement).toBe(elements.docs)
    key('docs', 'ArrowLeft')
    expect(getExpanded()).toEqual([])
  })

  it('* expands the closed siblings of the focused item in one change', () => {
    const { elements, key, expandedCommits, getExpanded } = setup()
    elements.docs.focus()
    key('docs', '*')
    expect(expandedCommits).toHaveLength(1)
    expect(getExpanded().toSorted()).toEqual(['docs', 'reports'])
  })

  it('Enter selects in single mode with reason keyboard, and the click selects with pointer', () => {
    const { controller, elements, key, commits } = setup()
    elements.readme.focus()
    key('readme', 'Enter')
    expect(commits.at(-1)).toMatchObject({ value: 'readme', reason: 'keyboard', item: 'readme' })
    const click = new MouseEvent('click', { detail: 1 })
    Object.defineProperty(click, 'target', { value: elements.docs })
    controller.onItemClick(elements.docs, click)
    expect(commits.at(-1)).toMatchObject({ value: 'docs', reason: 'pointer' })
  })

  it('a disabled item takes focus but is neither selected nor expanded', () => {
    const { elements, key, commits, expandedCommits } = setup({ disabled: ['docs'] })
    elements.docs.focus()
    key('docs', 'Enter')
    key('docs', 'ArrowRight')
    expect(commits).toHaveLength(0)
    expect(expandedCommits).toHaveLength(0)
  })

  it('Shift+Down extends the range in multiple mode', () => {
    const { elements, key, getValue } = setup({ params: { multiple: true } })
    elements.docs.focus()
    key('docs', ' ')
    key('docs', 'ArrowDown', { shiftKey: true })
    expect(getValue()).toEqual(['docs', 'reports'])
  })

  it('with cascade, checking a parent checks its descendants and reports the changes', () => {
    const { elements, key, getValue, controller } = setup({
      params: { multiple: true, cascade: true },
      expanded: ['reports'],
    })
    elements.reports.focus()
    key('reports', ' ')
    expect((getValue() as string[]).toSorted()).toEqual(['q3', 'q4', 'reports'])
    expect(controller.getItemInfo('q3', 2).checked).toBe('checked')
  })

  it('projects the cascade value for the form in the cascadeValue form', () => {
    const { controller } = setup({
      params: { multiple: true, cascade: true, cascadeValue: 'leaves' },
      value: ['reports'],
    })
    expect(controller.getFormValue()).toEqual(['q3', 'q4'])
  })

  it('typeahead focuses the next visible item whose text starts with the typed character', () => {
    const { elements, key } = setup()
    elements.docs.focus()
    key('docs', 'r')
    expect(document.activeElement).toBe(elements.reports)
  })

  it('announces expand and selection through the status region when the texts are set', () => {
    const { elements, key, status, params } = setup()
    params.labels = { ...DEFAULT_TREE_LABELS, expanded: '{name} open', selected: '{name} picked' }
    elements.docs.focus()
    key('docs', 'ArrowRight')
    expect(status.textContent?.replace(/⁠/g, '')).toBe('Docs open')
    key('docs', 'Enter')
    expect(status.textContent?.replace(/⁠/g, '')).toBe('Docs picked')
  })

  it('loads the children of an unloaded parent, aborts on collapse, and reports a failure', async () => {
    let resolve!: (children: string[]) => void
    const signals: AbortSignal[] = []
    const onLoadChildrenError = vi.fn()
    const loadChildren = vi.fn((_item: string, { signal }: { signal: AbortSignal }) => {
      signals.push(signal)
      return new Promise<string[]>((done) => {
        resolve = done
      })
    })
    const { controller, getExpanded } = setup({
      params: {
        getItemChildren: (item: string) => (item === 'reports' ? null : CHILDREN[item]),
        loadChildren,
        onLoadChildrenError,
      },
    })
    controller.setExpanded('reports', true, 'pointer', undefined)
    expect(loadChildren).toHaveBeenCalledTimes(1)
    expect(controller.getItemInfo('reports', 1).loading).toBe(true)
    controller.setExpanded('reports', false, 'pointer', undefined)
    expect(signals[0].aborted).toBe(true)

    controller.setExpanded('reports', true, 'pointer', undefined)
    resolve(['q3', 'q4'])
    await Promise.resolve()
    await Promise.resolve()
    expect(getExpanded()).toEqual(['reports'])
  })

  it('reports a keyboard move with Ctrl+X and Ctrl+V and refuses a move into its own subtree', () => {
    const onItemMove = vi.fn()
    const { elements, key, controller } = setup({
      params: { allowMove: true, onItemMove },
      expanded: ['docs'],
    })
    elements.docs.focus()
    key('docs', 'x', { ctrlKey: true })
    expect(controller.isMoving()).toBe(true)
    key('intro', 'v', { ctrlKey: true })
    expect(onItemMove).not.toHaveBeenCalled()
    key('readme', 'v', { ctrlKey: true })
    expect(onItemMove).toHaveBeenCalledTimes(1)
    expect(onItemMove.mock.calls[0][0]).toEqual({
      items: ['docs'],
      target: 'readme',
      position: 'after',
    })
    expect(onItemMove.mock.calls[0][1].reason).toBe('keyboard')
  })
})

describe('removal of the focused item', () => {
  function mountItems() {
    const params = { ...setup().params, items: undefined, getItemChildren: undefined }
    const root = document.createElement('div')
    document.body.append(root)
    const fresh = new TreeController(() => params)
    controllers.push(fresh)
    fresh.setRootElement(root)
    const mount = (value: string) => {
      const element = document.createElement('div')
      element.tabIndex = -1
      root.append(element)
      const meta: TreeItemMeta = {
        value,
        parent: null,
        disabled: false,
        selectable: undefined,
        expandable: false,
        hasGroup: false,
        active: false,
        getText: () => NAMES[value],
      }
      const unregister = fresh.registerItem(element, () => meta)
      return {
        element,
        unmount() {
          unregister()
          element.remove()
        },
      }
    }
    return { controller: fresh, mount }
  }

  it('resolves the tab stop after every unregister of the commit, against the items before it', async () => {
    const { controller, mount } = mountItems()
    mount('docs')
    const reports = mount('reports')
    const readme = mount('readme')
    reports.element.focus()
    controller.onItemFocus(reports.element)
    expect(controller.getItemInfo('reports', 1).tabStop).toBe(true)

    // A renderer that unregisters a later sibling first, and reads the tree between unregisters.
    readme.unmount()
    controller.getRows()
    reports.unmount()
    controller.getRows()
    mount('readme')
    await Promise.resolve()

    expect(controller.getItemInfo('readme', 1).tabStop).toBe(true)
    expect(controller.getItemInfo('docs', 1).tabStop).toBe(false)
  })
})

const spyChildren = () => vi.fn((item: string) => CHILDREN[item])

describe('modelScope', () => {
  it("with 'open', asks for the children of the open items only", () => {
    const getItemChildren = spyChildren()
    const { controller, elements, key, rows } = setup({
      params: {
        modelScope: 'open',
        isItemBranch: (item: string) => item in CHILDREN,
        getItemChildren,
      },
      expanded: ['docs'],
    })
    expect(rows()).toEqual(['docs', 'intro', 'api', 'reports', 'readme'])
    expect(getItemChildren.mock.calls.map(([item]) => item).toSorted()).toEqual(['docs'])
    elements.docs.focus()
    key('docs', 'ArrowDown')
    key('intro', 'ArrowDown')
    expect(document.activeElement).toBe(elements.api)
    getItemChildren.mockClear()
    key('api', 'ArrowRight')
    expect(rows()).toEqual(['docs', 'intro', 'api', 'tree', 'select', 'reports', 'readme'])
    expect(getItemChildren.mock.calls.map(([item]) => item).toSorted()).toEqual(['api', 'docs'])
    expect(controller.getItemInfo('q3', 1).known).toBe(false)
  })

  it("with 'open', a closed parent is still a branch with aria-expanded false", () => {
    const { controller } = setup({
      params: { modelScope: 'open', isItemBranch: (item: string) => item in CHILDREN },
    })
    const info = controller.getItemInfo('reports', 1)
    expect(info).toMatchObject({ branch: true, expanded: false })
    expect(controller.getItemInfo('readme', 1).branch).toBe(false)
    const props = getTreeItemProps({
      controller,
      id: 'reports',
      info,
      cascade: false,
      active: false,
      labelledBy: undefined,
      virtualFocus: false,
    })
    expect(props['aria-expanded']).toBe(false)
  })

  it("with 'open', a filter query builds every item", () => {
    const getItemChildren = spyChildren()
    const { controller } = setup({
      params: {
        modelScope: 'open',
        isItemBranch: (item: string) => item in CHILDREN,
        getItemChildren,
        getFilter: () => ({ query: 'q', match: (text: string) => text.startsWith('Q') }),
      },
    })
    expect(controller.getRows().map((row) => row.value)).toEqual(['reports', 'q3', 'q4'])
    expect(new Set(getItemChildren.mock.calls.map(([item]) => item))).toEqual(
      new Set(Object.keys(NAMES)),
    )
  })

  it('by default asks for the children of every item, open or not', () => {
    const getItemChildren = spyChildren()
    const { rows } = setup({ params: { getItemChildren } })
    expect(rows()).toEqual(['docs', 'reports', 'readme'])
    expect(getItemChildren).toHaveBeenCalledWith('api')
    expect(getItemChildren).toHaveBeenCalledWith('q3')
  })
})

describe('props', () => {
  it('getTreeRootProps gives the tree role and the flags', () => {
    const { controller } = setup()
    const props = getTreeRootProps({
      controller,
      id: 'files',
      labelledBy: undefined,
      multiple: true,
      orientation: 'vertical',
      disabled: false,
      required: true,
      validateOnBlur: false,
      value: [],
      setFieldTouched: () => {},
      setFieldFocused: () => {},
      commitValidation: () => {},
    })
    expect(props).toMatchObject({
      id: 'files',
      role: 'tree',
      'aria-multiselectable': true,
      'aria-required': true,
    })
  })

  it('getTreeItemProps gives a roving tabindex, or none under virtual focus', () => {
    const { controller } = setup()
    const info = controller.getItemInfo('docs', 1)
    const roving = getTreeItemProps({
      controller,
      id: 'docs',
      info,
      cascade: false,
      active: false,
      labelledBy: 'docs-content',
      virtualFocus: false,
    })
    expect(roving).toMatchObject({
      role: 'treeitem',
      tabIndex: 0,
      'aria-level': 1,
      'aria-expanded': false,
      'aria-selected': false,
      'aria-labelledby': 'docs-content',
    })
    const virtual = getTreeItemProps({
      controller,
      id: 'docs',
      info,
      cascade: false,
      active: false,
      labelledBy: undefined,
      virtualFocus: true,
    })
    expect(virtual.tabIndex).toBe(undefined)
  })

  it('getTreeHiddenInputs gives one entry per value when multiple and named', () => {
    const hidden = getTreeHiddenInputs({
      value: ['q3', 'q4'],
      multiple: true,
      name: 'file',
      id: 'tree',
      required: false,
      itemToStringValue: undefined,
    })
    expect(hidden.entries.map((entry) => entry.value)).toEqual(['q3', 'q4'])
  })

  it('createTreeChangeDetails maps a press to the given reason and carries the item', () => {
    const details = createTreeChangeDetails(
      'pointer',
      new MouseEvent('click'),
      { item: 'q3' },
      'item-press',
    )
    expect(details.reason).toBe('item-press')
    expect((details as any).item).toBe('q3')
    const plain = createTreeChangeDetails('keyboard', new KeyboardEvent('keydown'), { item: 'q3' })
    expect(plain.reason).toBe('keyboard')
  })
})
