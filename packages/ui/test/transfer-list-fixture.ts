import { expect, vi } from 'vitest'

export const label = 'Upgrades'

export const sourceLabel = 'Available'

export const targetLabel = 'Chosen'

export const items = ['Leather seats', 'Front seat warmers', 'Rear bike rack', 'Sunroof']

export const defaultValue = ['Rear bike rack']

export const defaultSelection = ['Sunroof']

export const actions = [
  'moveAllToTarget',
  'moveToTarget',
  'moveToSource',
  'moveAllToSource',
] as const

export type TransferListClassNames = Record<
  | 'root'
  | 'source'
  | 'target'
  | 'label'
  | 'list'
  | 'item'
  | 'itemText'
  | 'itemIndicator'
  | 'check'
  | 'actions'
  | 'action'
  | 'icon',
  string
>

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

const classesOf = (element: Element) => sorted(element.getAttribute('class') ?? '')

function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)!
}

function all(name: string, within: ParentNode = document) {
  return [...within.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]
}

function texts(list: HTMLElement) {
  return all('transfer-list-item', list).map((item) => item.textContent?.trim())
}

/**
 * The composed transfer list with Rear bike rack chosen and Sunroof selected: each part's classes
 * (as sets, since Angular writes them one by one), the Root a `group` named by the app, each List a
 * multi-select `listbox` named by its Label, every option's box kept mounted and filled only on
 * Sunroof, and the role-less Actions holding the four moves, each named by its default label and
 * drawn with its lucide chevrons, the moves back `aria-disabled` while Chosen has no selection.
 */
export async function expectTransferList(classNames: TransferListClassNames) {
  const root = slot('transfer-list')
  expect(classesOf(root)).toEqual(sorted(classNames.root))
  expect(root.getAttribute('role')).toBe('group')
  expect(root.getAttribute('aria-label')).toBe(label)

  const source = slot('transfer-list-source')
  const target = slot('transfer-list-target')
  expect(classesOf(source)).toEqual(sorted(classNames.source))
  expect(classesOf(target)).toEqual(sorted(classNames.target))

  const labels = all('transfer-list-label')
  expect(labels.map(classesOf)).toEqual([sorted(classNames.label), sorted(classNames.label)])
  expect(labels.map((element) => element.textContent?.trim())).toEqual([sourceLabel, targetLabel])

  const lists = all('transfer-list-list')
  expect(lists.map(classesOf)).toEqual([sorted(classNames.list), sorted(classNames.list)])
  expect(lists.map((list) => list.getAttribute('role'))).toEqual(['listbox', 'listbox'])
  expect(lists.map((list) => list.getAttribute('aria-multiselectable'))).toEqual(['true', 'true'])
  await vi.waitFor(() =>
    expect(lists.map((list) => list.getAttribute('aria-labelledby'))).toEqual(
      labels.map((element) => element.id),
    ),
  )
  expect(lists[0].parentElement).toBe(source)
  expect(lists[1].parentElement).toBe(target)
  expect(texts(lists[0])).toEqual(['Leather seats', 'Front seat warmers', 'Sunroof'])
  expect(texts(lists[1])).toEqual(['Rear bike rack'])

  const options = all('transfer-list-item')
  expect(options.map(classesOf)).toEqual(options.map(() => sorted(classNames.item)))
  expect(options.map((option) => option.getAttribute('role'))).toEqual(options.map(() => 'option'))
  expect(options.map((option) => option.getAttribute('aria-selected'))).toEqual([
    'false',
    'false',
    'true',
    'false',
  ])
  expect(all('transfer-list-item-text').map(classesOf)).toEqual(
    options.map(() => sorted(classNames.itemText)),
  )

  const indicators = options.map((option) => all('transfer-list-item-indicator', option)[0])
  expect(indicators.map((indicator) => indicator && classesOf(indicator))).toEqual(
    options.map(() => sorted(classNames.itemIndicator)),
  )
  expect(indicators.map((indicator) => indicator.getAttribute('aria-hidden'))).toEqual(
    options.map(() => 'true'),
  )
  expect(indicators.map((indicator) => indicator.hasAttribute('data-selected'))).toEqual([
    false,
    false,
    true,
    false,
  ])
  expect(indicators.map((indicator) => classesOf(indicator.querySelector('svg')!))).toEqual(
    options.map(() => sorted(classNames.check)),
  )

  const group = slot('transfer-list-actions')
  expect(classesOf(group)).toEqual(sorted(classNames.actions))
  expect(group.hasAttribute('role')).toBe(false)
  expect(group.parentElement).toBe(root)
  expect(group.previousElementSibling).toBe(source)
  expect(group.nextElementSibling).toBe(target)
  const buttons = all('transfer-list-action', group)
  expect(buttons.map((button) => button.getAttribute('data-action'))).toEqual([...actions])
  expect(buttons.map(classesOf)).toEqual(buttons.map(() => sorted(classNames.action)))
  expect(buttons.map((button) => button.getAttribute('type'))).toEqual(buttons.map(() => 'button'))
  expect(buttons.map((button) => classesOf(button.querySelector('svg')!))).toEqual(
    buttons.map(() => sorted(classNames.icon)),
  )
  expect(buttons.map((button) => button.querySelectorAll('svg path').length)).toEqual([2, 1, 1, 2])
  await vi.waitFor(() =>
    expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual([
      `Move all to ${targetLabel}`,
      `Move selected to ${targetLabel}`,
      `Move selected to ${sourceLabel}`,
      `Move all to ${sourceLabel}`,
    ]),
  )
  expect(buttons.map((button) => button.getAttribute('aria-disabled') === 'true')).toEqual([
    false,
    false,
    true,
    false,
  ])
  expect(buttons.map((button) => button.hasAttribute('data-disabled'))).toEqual([
    false,
    false,
    true,
    false,
  ])
}

/** A press on "Move selected to Chosen" moves Sunroof after Rear bike rack. */
export async function expectPressMoves(press: (action: () => void) => unknown = (a) => a()) {
  const [source, target] = all('transfer-list-list')
  const moveToTarget = document.querySelector<HTMLElement>('[data-action="moveToTarget"]')!
  expect(texts(target)).toEqual(['Rear bike rack'])
  await press(() => moveToTarget.click())
  await vi.waitFor(() => expect(texts(target)).toEqual(['Rear bike rack', 'Sunroof']))
  expect(texts(source)).toEqual(['Leather seats', 'Front seat warmers'])
}
