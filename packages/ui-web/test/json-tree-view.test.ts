import { afterEach, describe, expect, it } from 'vitest'
import '../src/json-tree-view/index'

const tick = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms))

afterEach(() => {
  document.body.innerHTML = ''
})

const P = 'hamur-json-tree-view'
const row = (key: string, value: string) =>
  `<${P}-item><${P}-item-content><${P}-key>${key}</${P}-key><${P}-value>${value}</${P}-value></${P}-item-content><${P}-group></${P}-group></${P}-item>`

/** A server template: the Root's rows already written, then the status region and the descriptions. */
function mount(rows: string) {
  const template = document.createElement('template')
  template.innerHTML = `<${P} aria-label="Data">${rows}<${P}-empty></${P}-empty></${P}><${P}-status></${P}-status><${P}-descriptions></${P}-descriptions>`
  const root = template.content.querySelector(P) as HTMLElement & { value: unknown; query: string }
  root.value = { name: 'Ada', born: 1815 }
  document.body.append(template.content)
  return root
}

const items = () => [...document.querySelectorAll(`${P}-item`)]
const keys = () => [...document.querySelectorAll(`${P}-key`)].map((key) => key.textContent)

describe('JsonTreeView server markup', () => {
  it('keeps the rows the server wrote, one per node, and their texts follow the query', async () => {
    const root = mount(row('name', '"Ada"') + row('born', '1815'))
    const written = items()
    await tick()
    expect(items()).toEqual(written)
    expect(keys()).toEqual(['name', 'born'])
    expect(document.querySelectorAll(`${P}-status`)).toHaveLength(1)
    expect(document.querySelectorAll(`${P}-descriptions`)).toHaveLength(1)
    root.query = 'na'
    await tick()
    expect(document.querySelector(`${P}-key mark`)?.textContent).toBe('na')
  })

  it('replaces rows that are not one per node', async () => {
    mount(row('name', '"Ada"'))
    await tick()
    expect(keys()).toEqual(['name', 'born'])
  })
})

const PERSON = {
  name: 'Ada',
  age: 36,
  tags: ['math', 'poetry'],
  address: { city: 'London', country: 'GB' },
}

type Root = HTMLElement & { value: unknown; query: string; expanded: unknown }

/** A JsonTreeView that renders its own rows, its value set before it upgrades. */
async function mountTree(value: unknown, attributes = '', around = '$') {
  const template = document.createElement('template')
  template.innerHTML = around.replace('$', `<${P} aria-label="Data" ${attributes}></${P}>`)
  const root = template.content.querySelector(P) as Root
  root.value = value
  document.body.append(template.content)
  await tick(20)
  return root
}

type Detail = { value: unknown; details: { reason: string } }

function events(target: EventTarget, type: string) {
  const seen: Detail[] = []
  target.addEventListener(type, (event) => seen.push((event as CustomEvent<Detail>).detail))
  return seen
}

const treeItems = () => [...document.querySelectorAll<HTMLElement>('[role="treeitem"]')]
const keyText = (element: Element) => element.querySelector(`${P}-key`)?.textContent ?? ''
const shown = () => treeItems().map(keyText)
const node = (name: string) => treeItems().find((element) => keyText(element) === name)!
const focused = () => keyText(document.activeElement!)

async function pressKey(name: string, target: Element = document.activeElement!) {
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, composed: true }),
  )
  target.dispatchEvent(
    new KeyboardEvent('keyup', { key: name, bubbles: true, cancelable: true, composed: true }),
  )
  await tick(20)
}

describe('JsonTreeView expansion and keyboard', () => {
  it('opens a closed container with Right and closes it with Left, reporting the open ids', async () => {
    const root = await mountTree(PERSON, 'default-expanded-depth="0"')
    const changes = events(root, 'expandedchange')
    expect(shown()).toEqual(['name', 'age', 'tags', 'address'])
    node('address').focus()
    await pressKey('ArrowRight')
    expect(node('address').getAttribute('aria-expanded')).toBe('true')
    expect(shown()).toEqual(['name', 'age', 'tags', 'address', 'city', 'country'])
    await pressKey('ArrowLeft')
    expect(node('address').getAttribute('aria-expanded')).toBe('false')
    expect(shown()).toEqual(['name', 'age', 'tags', 'address'])
    expect(changes.map((change) => [change.value, change.details.reason])).toEqual([
      [['/address'], 'keyboard'],
      [[], 'keyboard'],
    ])
  })

  it('moves to the first member with Right on an open container, and to the parent with Left', async () => {
    await mountTree(PERSON)
    node('address').focus()
    await pressKey('ArrowRight')
    expect(focused()).toBe('city')
    expect(node('city').getAttribute('aria-level')).toBe('2')
    await pressKey('ArrowLeft')
    expect(focused()).toBe('address')
    expect(node('address').getAttribute('aria-expanded')).toBe('true')
  })

  it('moves through the shown rows with Down, Up, Home and End', async () => {
    await mountTree(PERSON, 'default-expanded-depth="0"')
    node('name').focus()
    await pressKey('ArrowDown')
    expect(focused()).toBe('age')
    await pressKey('End')
    expect(focused()).toBe('address')
    await pressKey('ArrowUp')
    expect(focused()).toBe('tags')
    await pressKey('Home')
    expect(focused()).toBe('name')
    expect(node('name').getAttribute('tabindex')).toBe('0')
    expect(node('age').getAttribute('tabindex')).toBe('-1')
  })

  it('toggles a container with Enter and opens every sibling container with *', async () => {
    await mountTree(PERSON, 'default-expanded-depth="0"')
    node('tags').focus()
    await pressKey('Enter')
    expect(node('tags').getAttribute('aria-expanded')).toBe('true')
    await pressKey('Enter')
    expect(node('tags').getAttribute('aria-expanded')).toBe('false')
    await pressKey('*')
    expect(node('tags').getAttribute('aria-expanded')).toBe('true')
    expect(node('address').getAttribute('aria-expanded')).toBe('true')
  })

  it('opens with Left and closes with Right in a right-to-left document', async () => {
    await mountTree(PERSON, 'default-expanded-depth="0"', '<div dir="rtl">$</div>')
    node('address').focus()
    await pressKey('ArrowRight')
    expect(node('address').getAttribute('aria-expanded')).toBe('false')
    await pressKey('ArrowLeft')
    expect(node('address').getAttribute('aria-expanded')).toBe('true')
    await pressKey('ArrowLeft')
    expect(focused()).toBe('city')
    await pressKey('ArrowRight')
    expect(focused()).toBe('address')
  })

  it('opens a container by a click on its toggle', async () => {
    const root = await mountTree(PERSON, 'default-expanded-depth="0"')
    const changes = events(root, 'expandedchange')
    node('address').querySelector<HTMLElement>(`${P}-item-toggle`)!.click()
    await tick(20)
    expect(node('address').getAttribute('aria-expanded')).toBe('true')
    expect(changes.map((change) => [change.value, change.details.reason])).toEqual([
      [['/address'], 'pointer'],
    ])
  })

  it('shows the containers the app opens through expanded', async () => {
    const root = await mountTree(PERSON)
    expect(node('address').getAttribute('aria-expanded')).toBe('true')
    root.expanded = ['/tags']
    await tick(20)
    expect(node('tags').getAttribute('aria-expanded')).toBe('true')
    expect(node('address').getAttribute('aria-expanded')).toBe('false')
    expect(shown()).toEqual(['name', 'age', 'tags', '0', '1', 'address'])
  })
})

const range = (count: number) => Array.from({ length: count }, (_, index) => index)

describe('JsonTreeView ranges', () => {
  it('shows an array of more than 100 members as closed ranges, a range opening to its members', async () => {
    await mountTree(range(250))
    expect(shown()).toEqual(['[0…99]', '[100…199]', '[200…249]'])
    expect(node('[0…99]').getAttribute('data-type')).toBe('range')
    expect(node('[0…99]').getAttribute('aria-expanded')).toBe('false')
    expect(node('[0…99]').querySelector(`${P}-count`)!.textContent).toBe('100 items')
    expect(node('[200…249]').querySelector(`${P}-count`)!.textContent).toBe('50 items')
    node('[0…99]').focus()
    await pressKey('ArrowRight')
    expect(shown()).toHaveLength(103)
    expect(node('42').getAttribute('aria-level')).toBe('2')
    expect(node('99').getAttribute('aria-posinset')).toBe('100')
    expect(node('42').querySelector(`${P}-value`)!.textContent).toBe('42')
  })

  it('splits by range-threshold, and shows an array of exactly the threshold as members', async () => {
    await mountTree(range(50), 'range-threshold="20"')
    expect(shown()).toEqual(['[0…9]', '[10…19]', '[20…29]', '[30…39]', '[40…49]'])
    document.body.innerHTML = ''
    await mountTree(range(20), 'range-threshold="20"')
    expect(shown()).toHaveLength(20)
  })
})

describe('JsonTreeView search', () => {
  it('shows the Empty and announces No matches when a query matches nothing, and hides it again', async () => {
    const root = await mountTree(PERSON)
    const empty = document.querySelector<HTMLElement>(`${P}-empty`)!
    const status = () => document.querySelector(`${P}-status`)!.textContent
    expect(empty.hidden).toBe(true)
    expect(root.hasAttribute('data-empty')).toBe(false)
    root.query = 'lon'
    await tick(650)
    expect(shown()).toEqual(['address', 'city'])
    expect(root.hasAttribute('data-filtering')).toBe(true)
    expect(empty.hidden).toBe(true)
    expect(status()).toBe('1 match')
    root.query = 'zzz'
    await tick(650)
    expect(treeItems()).toHaveLength(0)
    expect(root.hasAttribute('data-empty')).toBe(true)
    expect(empty.hidden).toBe(false)
    expect(empty.textContent).toBe('No matches')
    expect(status()).toBe('No matches')
    root.query = ''
    await tick(650)
    expect(empty.hidden).toBe(true)
    expect(root.hasAttribute('data-empty')).toBe(false)
    expect(shown()).toEqual(['name', 'age', 'tags', '0', '1', 'address', 'city', 'country'])
  })
})

const isJSDOM = navigator.userAgent.includes('jsdom')
const SCROLLER = 'style="display:block;height:200px;overflow:auto"'
const ids = (count: number) => Array.from({ length: count }, (_, index) => ({ index }))
// Custom elements are inline until the page styles them (the README's known differences).
const BLOCKS = `<style>hamur-virtualizer, hamur-virtualizer-spacer, hamur-virtualizer-window, hamur-virtualizer-row, ${P}-item { display: block }</style>$`

describe.skipIf(isJSDOM)('JsonTreeView virtualized', () => {
  it('renders the rows flat in a Virtualizer: no Group, and level, position and size on every row', async () => {
    await mountTree(PERSON, `virtualized ${SCROLLER}`, BLOCKS)
    expect(document.querySelector('hamur-virtualizer')).not.toBe(null)
    expect(document.querySelectorAll(`${P}-group`)).toHaveLength(0)
    expect(shown()).toEqual(['name', 'age', 'tags', '0', '1', 'address', 'city', 'country'])
    for (const element of treeItems())
      expect(element.parentElement?.closest(`${P}-item`)).toBe(null)
    expect(node('1').getAttribute('aria-level')).toBe('2')
    expect(node('1').getAttribute('aria-posinset')).toBe('2')
    expect(node('1').getAttribute('aria-setsize')).toBe('2')
    expect(node('address').getAttribute('aria-posinset')).toBe('4')
    expect(node('address').getAttribute('aria-setsize')).toBe('4')
  })

  it('renders only the rows near the scroll position', async () => {
    await mountTree(ids(600), `virtualized range-threshold="1000" ${SCROLLER}`, BLOCKS)
    expect(treeItems().length).toBeGreaterThan(0)
    expect(treeItems().length).toBeLessThan(600)
    expect(treeItems()[0].getAttribute('aria-setsize')).toBe('600')
  })

  it('reports the row End moves to while it is not mounted, then focuses it in view', async () => {
    const root = await mountTree(
      ids(60),
      `virtualized default-expanded-depth="0" ${SCROLLER}`,
      BLOCKS,
    )
    const highlighted: unknown[][] = []
    ;(root as Root & { onItemHighlighted: unknown }).onItemHighlighted = (
      id: unknown,
      details: { index: number },
    ) => highlighted.push([id, details.index])
    await tick()
    node('0').focus()
    expect(treeItems().some((element) => keyText(element) === '59')).toBe(false)
    await pressKey('End')
    expect(highlighted).toEqual([['/59', 59]])
    await tick(50)
    expect(focused()).toBe('59')
    expect(root.scrollTop).toBeGreaterThan(0)
    const box = root.getBoundingClientRect()
    const last = node('59').getBoundingClientRect()
    expect(last.bottom).toBeLessThanOrEqual(box.bottom + 1)
    expect(last.top).toBeGreaterThanOrEqual(box.top - 1)
  })
})
