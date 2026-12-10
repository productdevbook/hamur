// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { DEFAULT_TREE_LABELS } from '@hamur/ui-core'
import { TreeController } from '../src/tree'
import type { TreeControllerParams } from '../src/tree'
import { getTreeSelectInitialFocus, getTreeSelectValueDisplay } from '../src/tree-select'

const CHILDREN: Record<string, readonly string[]> = { reports: ['q3', 'q4'] }
const NAMES: Record<string, string> = { reports: 'Reports', q3: 'Q3', q4: 'Q4', readme: 'Readme' }

const controllers: TreeController[] = []

afterEach(() => {
  controllers.splice(0).forEach((controller) => controller.dispose())
  document.body.innerHTML = ''
})

function setup(value: unknown = null, query = '') {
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
    items: ['reports', 'readme'],
    getItemChildren: (item: string) => CHILDREN[item],
    itemToStringLabel: (item: string) => NAMES[item],
    focusMode: 'virtual',
    getFilter: () => ({
      query,
      match: (text, q) => text.toLowerCase().includes(q.toLowerCase()),
    }),
    labels: DEFAULT_TREE_LABELS,
    getValue: () => value,
    getExpanded: () => [],
    commit() {},
    commitExpanded: () => true,
    onStateChange() {},
  }
  const controller = new TreeController(() => params)
  controllers.push(controller)
  const root = document.createElement('div')
  document.body.append(root)
  const elements: Record<string, HTMLElement> = {}
  for (const name of Object.keys(NAMES)) {
    const element = document.createElement('div')
    element.id = `item-${name}`
    root.append(element)
    elements[name] = element
    controller.registerItem(element, () => ({
      value: name,
      parent: null,
      disabled: false,
      selectable: undefined,
      expandable: false,
      hasGroup: false,
      active: false,
      getText: () => NAMES[name],
    }))
  }
  return { controller, elements }
}

describe('TreeSelect DOM glue', () => {
  it('filters to the matches and their ancestors without touching the expansion', () => {
    const { controller } = setup(null, 'q3')
    expect(controller.getRows().map((row) => row.value)).toEqual(['reports', 'q3'])
    expect(controller.getItemInfo('q3', 2).match).toBe(true)
    expect(controller.getItemInfo('reports', 1).match).toBe(false)
    expect(controller.getItemInfo('q4', 2).hidden).toBe(true)
  })

  it('shows the label of a value inside a collapsed branch', () => {
    const { controller } = setup('q3')
    expect(
      getTreeSelectValueDisplay({
        controller,
        value: ['readme', 'q3'],
        multiple: true,
        itemToStringLabel: (item: string) => NAMES[item],
      }),
    ).toBe('Readme, Q3')
  })

  it('focuses the nearest visible ancestor of the value on open', () => {
    const { controller, elements } = setup('q3')
    expect(getTreeSelectInitialFocus(controller)).toBe(elements.reports)
  })
})
