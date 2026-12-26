import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import { removeClipboard, stubClipboard } from '../clipboard/fixtures'
import {
  ARABIC_KEY,
  A_DATE_TEXT,
  BIG_NUMBER,
  Basic,
  COPY,
  Controlled,
  Cycle,
  DEEP,
  DEFAULT_TYPE_WORDS,
  EmptyObject,
  HugeArray,
  JsonTreeView,
  Keys,
  LongArray,
  PERSON,
  PERSON_IDS,
  PERSON_OPEN_IDS,
  Primitive,
  Rtl,
  Search,
  Server,
  Sorted,
  Toolbar,
  Two,
  Types,
  Viewer,
  Virtual,
  announced,
  clearSelection,
  content,
  copyAndRecord,
  countPart,
  cssVariable,
  descriptionOf,
  descriptions,
  emptyElements,
  focus,
  formatJsonTreeViewPath,
  getJsonTreeViewContainerIds,
  getJsonTreeViewCopyText,
  groupPart,
  idOf,
  item,
  keyDown,
  keyPart,
  levelOf,
  marksOf,
  matching,
  nameOf,
  nodeOf,
  outside,
  ported,
  queryItem,
  range,
  remote,
  selectText,
  settle,
  status,
  textOf,
  tick,
  toggle,
  treeItems,
  tree,
  useFixtureStyles,
  useWarningClock,
  valuePart,
  values,
  visible,
  reasons,
} from './fixtures'

/**
 * The behavior tests of JSON Tree View. Upstream has no JSON viewer, so this file is the spec
 * (decision 73, `docs/design/log/json-tree-view.md`: the rows, the API and the neutral suite
 * plan, on top of `json-tree-view-research.md`): it is written once in the neutral form and runs
 * on every adapter and on the React mirror. The tree's keyboard, status region and focus are
 * Tree's (`src/tree/Tree.test.tsx`); this file covers what the viewer adds: the nodes built from
 * a value, their texts and identity, ranges, search, copy and the markup.
 *
 * The clipboard is a stub installed after each render (`stubClipboard`, `removeClipboard`), as in
 * Clipboard's suite. The search and warning timers fake `setTimeout` only. The tests that read
 * layout (the virtualized shape) run in a browser only.
 */

const descending = (a: string, b: string) => (a < b ? 1 : a > b ? -1 : 0)
const searchApp = () =>
  remote<{
    setQuery(query: string): void
    setQueryTarget(target: 'all' | 'keys' | 'values'): void
  }>()
const search = async (app: ReturnType<typeof searchApp>, query: string) => {
  await act(async () => {
    app.current!.setQuery(query)
  })
}

const ENTER = 'Enter'
const SPACE = ' '

const jsonOf = (value: unknown) => JSON.stringify(value, null, 2)
const sorted = (ids: readonly string[]) => ids.toSorted()

const FUNCTION_LEFT_OUT = /^(?=[^]*JsonTreeView left out a function or symbol at)(?=[^]*first)/
const PLAIN_OBJECT = /JsonTreeView received an? .+ at .+\. It shows as a plain object/
const NO_CHILDREN = /^(?=[^]*JsonTreeView\.Root needs a children function)(?=[^]*renders each node)/
const NO_NODE = /^(?=[^]*JsonTreeView\.Item needs a `node`)(?=[^]*no place in the tree)/

const words = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim()

const snapshot = (container: HTMLElement) => {
  const byId = (id: string) => container.querySelector(`[id="${CSS.escape(id)}"]`)
  const rows = Array.from(container.querySelectorAll('[role="treeitem"]')).map((element) =>
    [
      element.getAttribute('aria-level'),
      element.getAttribute('aria-posinset'),
      element.getAttribute('aria-setsize'),
      element.getAttribute('aria-expanded'),
      element.getAttribute('data-type'),
      words(byId(element.getAttribute('aria-labelledby')!)?.textContent),
      words(byId(element.getAttribute('aria-describedby')!)?.textContent),
    ].join('|'),
  )
  const region = container.querySelector('[role="status"]')
  return { rows, status: region?.textContent ?? null }
}

const readRows = () =>
  treeItems().map((element) => [
    idOf(element),
    nameOf(element),
    descriptionOf(element),
    element.getAttribute('aria-level'),
    element.getAttribute('aria-posinset'),
    element.getAttribute('aria-setsize'),
    element.getAttribute('aria-expanded'),
  ])

async function flushWarnings() {
  await tick(50)
}

describe.skipIf(!ported)('<JsonTreeView />', () => {
  const { render, renderToString } = createRenderer()

  describe('markup', () => {
    it('renders the Root as a tree named by the app, with the copy shortcuts', async () => {
      await render(<Basic />)

      expect(tree().tagName).toBe('DIV')
      expect(tree()).toHaveAttribute('role', 'tree')
      expect(screen.getByRole('tree', { name: 'Person' })).toBe(tree())
      expect(tree()).toHaveAttribute('aria-keyshortcuts', 'Control+C Meta+C')
    })

    it('removes aria-keyshortcuts with copyable={false}', async () => {
      await render(<Basic rootProps={{ copyable: false }} />)

      expect(tree()).not.toHaveAttribute('aria-keyshortcuts')
    })

    it('renders the members of the value as six items at level 1, positions 1 to 6 of 6', async () => {
      await render(<Basic />)

      const top = treeItems().filter((element) => levelOf(element) === '1')
      expect(top.map((element) => idOf(element))).toEqual(PERSON_IDS)
      top.forEach((element, index) => {
        expect(element).toHaveAttribute('role', 'treeitem')
        expect(element).toHaveAttribute('aria-posinset', String(index + 1))
        expect(element).toHaveAttribute('aria-setsize', '6')
      })
    })

    it('opens the top-level containers and puts their members at level 2', async () => {
      await render(<Basic />)

      expect(visible()).toEqual(PERSON_OPEN_IDS)
      expect(item('/tags')).toHaveAttribute('aria-expanded', 'true')
      expect(item('/address')).toHaveAttribute('aria-expanded', 'true')
      for (const id of ['/tags/0', '/tags/1', '/address/city']) {
        expect(item(id)).toHaveAttribute('aria-level', '2')
      }
      expect(item('/tags/1')).toHaveAttribute('aria-posinset', '2')
      expect(item('/tags/1')).toHaveAttribute('aria-setsize', '2')
      expect(item('/address/city')).toHaveAttribute('aria-setsize', '1')
    })

    it('puts aria-expanded on containers only', async () => {
      await render(<Basic />)

      for (const id of ['/name', '/age', '/active', '/spouse', '/tags/0', '/address/city']) {
        expect(item(id)).not.toHaveAttribute('aria-expanded')
      }
    })

    it('puts the page tab stop on the first item', async () => {
      const { user } = await render(<Basic />)

      expect(item('/name')).toHaveAttribute('tabindex', '0')
      expect(item('/age')).toHaveAttribute('tabindex', '-1')
      await user.tab()
      expect(item('/name')).toHaveFocus()
    })

    it('renders no aria-selected, aria-checked or aria-label on any item', async () => {
      await render(<Basic />)

      for (const element of treeItems()) {
        expect(element).not.toHaveAttribute('aria-selected')
        expect(element).not.toHaveAttribute('aria-checked')
        expect(element).not.toHaveAttribute('aria-label')
      }
      expect(tree()).not.toHaveAttribute('aria-multiselectable')
    })

    it.each([
      { id: '/name', name: 'name: "Ada"' },
      { id: '/age', name: 'age: 36' },
      { id: '/tags', name: 'tags: […] 2 items' },
      { id: '/tags/0', name: '0: "math"' },
      { id: '/address', name: 'address: {…} 1 key' },
      { id: '/address/city', name: 'city: "London"' },
      { id: '/active', name: 'active: true' },
      { id: '/spouse', name: 'spouse: null' },
    ])('names $id by its row text, "$name"', async ({ id, name }) => {
      await render(<Basic />)

      expect(item(id)).toHaveAttribute('aria-labelledby', content(id).id)
      expect(nameOf(item(id))).toBe(name)
    })

    it('names an item by its visible text, with no nested group in the name', async () => {
      await render(<Basic />)

      expect(item('/tags')).toHaveAccessibleName('tags: […] 2 items')
      expect(nameOf(item('/tags'))).not.toContain('math')
    })

    it.each([
      { id: '/name', type: 'string' },
      { id: '/age', type: 'number' },
      { id: '/tags', type: 'array' },
      { id: '/address', type: 'object' },
      { id: '/active', type: 'boolean' },
      { id: '/spouse', type: 'null' },
    ])('describes $id as its type word "$type"', async ({ id, type }) => {
      await render(<Basic />)

      expect(descriptionOf(item(id))).toBe(type)
    })

    it('keeps the hidden descriptions in a div after the status region, outside the tree', async () => {
      await render(<Basic />)

      expect(status()).toHaveAttribute('role', 'status')
      expect(status()).toHaveAttribute('aria-live', 'polite')
      expect(descriptions().tagName).toBe('DIV')
      expect(descriptions()).toHaveAttribute('hidden')
      expect(tree().contains(descriptions())).toBe(false)
      expect(descriptions().previousElementSibling).toBe(status())
    })

    it('renders one hidden span per type, with the label of that type', async () => {
      await render(<Basic />)

      const spans = Array.from(descriptions().querySelectorAll('span'))
      expect(spans.map((span) => span.textContent).toSorted()).toEqual(
        Object.values(DEFAULT_TYPE_WORDS).toSorted(),
      )
      expect(new Set(spans.map((span) => span.id)).size).toBe(spans.length)
    })

    it('renders the same eleven spans for a large value', async () => {
      await render(<LongArray />)

      expect(descriptions().querySelectorAll('span')).toHaveLength(11)
    })

    it('points every aria-describedby at a span of the descriptions div', async () => {
      await render(<Basic />)

      for (const element of treeItems()) {
        const target = document.getElementById(element.getAttribute('aria-describedby')!)
        expect(target).not.toBe(null)
        expect(descriptions().contains(target)).toBe(true)
      }
    })

    it('merges the app’s aria-describedby with the type’s', async () => {
      await render(
        <div>
          <span id="note">Verified</span>
          <Viewer itemProps={() => ({ 'aria-describedby': 'note' })} />
        </div>,
      )

      const tokens = item('/age').getAttribute('aria-describedby')!.split(/\s+/)
      expect(tokens).toContain('note')
      expect(tokens).toHaveLength(2)
      expect(descriptionOf(item('/age')).split(' ').toSorted()).toEqual(['Verified', 'number'])
    })

    it.each([
      { part: 'Item', read: (id: string) => item(id) },
      { part: 'Key', read: (id: string) => keyPart(id) },
      { part: 'Value', read: (id: string) => valuePart(id) },
    ])('puts the node’s type in data-type on the $part', async ({ read }) => {
      await render(<Basic />)

      const expected = {
        '/name': 'string',
        '/age': 'number',
        '/tags': 'array',
        '/address': 'object',
        '/active': 'boolean',
        '/spouse': 'null',
      }
      for (const [id, type] of Object.entries(expected)) {
        expect(read(id)).toHaveAttribute('data-type', type)
      }
    })

    it('puts the container’s type in data-type on the Count', async () => {
      await render(<Basic />)

      expect(countPart('/tags')).toHaveAttribute('data-type', 'array')
      expect(countPart('/address')).toHaveAttribute('data-type', 'object')
    })

    it('renders the Count for containers only: "2 items" and "1 key"', async () => {
      await render(<Basic />)

      expect(countPart('/tags')!.tagName).toBe('SPAN')
      expect(textOf(countPart('/tags'))).toBe('2 items')
      expect(textOf(countPart('/address'))).toBe('1 key')
      for (const id of ['/name', '/age', '/active', '/spouse', '/tags/0']) {
        expect(countPart(id)).toBe(null)
      }
    })

    it('renders the Key and the Value as bdi elements', async () => {
      await render(<Basic />)

      for (const id of PERSON_OPEN_IDS) {
        expect(keyPart(id)!.tagName).toBe('BDI')
        expect(valuePart(id)!.tagName).toBe('BDI')
      }
    })

    it('writes an object key as it is and an array index as its digits, with data-index on the index only', async () => {
      await render(<Basic />)

      expect(textOf(keyPart('/name'))).toBe('name')
      expect(textOf(keyPart('/tags/1'))).toBe('1')
      expect(keyPart('/tags/1')).toHaveAttribute('data-index', '1')
      expect(keyPart('/tags/0')).toHaveAttribute('data-index', '0')
      expect(keyPart('/name')).not.toHaveAttribute('data-index')
      expect(keyPart('/address/city')).not.toHaveAttribute('data-index')
    })

    it('shows {…} and […] for a container’s Value', async () => {
      await render(<Basic />)

      expect(textOf(valuePart('/address'))).toBe('{…}')
      expect(textOf(valuePart('/tags'))).toBe('[…]')
    })

    it('renders the ItemToggle for containers only, hidden from readers', async () => {
      await render(<Basic />)

      expect(toggle('/tags')).toHaveAttribute('aria-hidden', 'true')
      expect(toggle('/address')).toHaveAttribute('aria-hidden', 'true')
      for (const id of ['/name', '/age', '/active', '/spouse', '/tags/0', '/address/city']) {
        expect(toggle(id)).toBe(null)
      }
    })

    it('puts the level in data-level and --tree-item-level, and open state in data-expanded', async () => {
      await render(<Basic />)

      expect(item('/tags')).toHaveAttribute('data-level', '1')
      expect(item('/tags/0')).toHaveAttribute('data-level', '2')
      expect(cssVariable(item('/tags'), '--tree-item-level')).toBe('1')
      expect(cssVariable(item('/tags/0'), '--tree-item-level')).toBe('2')
      expect(item('/tags')).toHaveAttribute('data-expanded')
      expect(item('/name')).not.toHaveAttribute('data-expanded')
    })

    it('renders a role="group" inside each open container and none for a closed one', async () => {
      await render(<Basic rootProps={{ defaultExpandedDepth: 0 }} />)

      expect(screen.queryAllByRole('group')).toHaveLength(0)
      expect(groupPart('/tags')).toBe(null)

      await keyDown('ArrowRight', {}, item('/tags'))

      expect(screen.getAllByRole('group')).toHaveLength(1)
      expect(groupPart('/tags')).toHaveAttribute('role', 'group')
      expect(item('/tags').contains(groupPart('/tags'))).toBe(true)
      expect(item('/tags').contains(item('/tags/0'))).toBe(true)
    })

    it('puts data-highlighted on the focused item only', async () => {
      await render(<Basic />)

      await focus(item('/age'))

      expect(item('/age')).toHaveAttribute('data-highlighted')
      expect(item('/name')).not.toHaveAttribute('data-highlighted')
    })

    it('merges labels over the defaults: the Count and the type words', async () => {
      await render(
        <Basic
          rootProps={{
            labels: {
              keysOne: '1 Schlüssel',
              types: { ...DEFAULT_TYPE_WORDS, number: 'Zahl' },
            },
          }}
        />,
      )

      expect(textOf(countPart('/address'))).toBe('1 Schlüssel')
      expect(textOf(countPart('/tags'))).toBe('2 items')
      expect(descriptionOf(item('/age'))).toBe('Zahl')
      expect(descriptionOf(item('/name'))).toBe('string')
    })
  })

  describe('types', () => {
    it.each([
      { id: '/text', text: '"text"', type: 'string' },
      { id: '/nan', text: 'NaN', type: 'number' },
      { id: '/negativeZero', text: '-0', type: 'number' },
      { id: '/infinity', text: 'Infinity', type: 'number' },
      { id: '/negativeInfinity', text: '-Infinity', type: 'number' },
      { id: '/big', text: String(BIG_NUMBER), type: 'bigint' },
      { id: '/date', text: A_DATE_TEXT, type: 'date' },
      { id: '/invalid', text: 'Invalid Date', type: 'date' },
      { id: '/missing', text: 'undefined', type: 'undefined' },
    ])('shows $id as $text with data-type $type', async ({ id, text, type }) => {
      await render(<Types />)

      expect(textOf(valuePart(id))).toBe(text)
      expect(valuePart(id)).toHaveAttribute('data-type', type)
      expect(item(id)).toHaveAttribute('data-type', type)
      expect(item(id)).not.toHaveAttribute('aria-expanded')
    })

    it.each([
      { id: '/big', word: 'big integer' },
      { id: '/date', word: 'date' },
      { id: '/invalid', word: 'date' },
      { id: '/missing', word: 'undefined' },
      { id: '/nan', word: 'number' },
    ])('describes $id as "$word"', async ({ id, word }) => {
      await render(<Types />)

      expect(descriptionOf(item(id))).toBe(word)
    })

    it('tells the string "42" from the number 42 by quotes and by description', async () => {
      await render(<Viewer value={{ quoted: '42', plain: 42 }} />)

      expect(textOf(valuePart('/quoted'))).toBe('"42"')
      expect(textOf(valuePart('/plain'))).toBe('42')
      expect(descriptionOf(item('/quoted'))).toBe('string')
      expect(descriptionOf(item('/plain'))).toBe('number')
    })

    it('writes a string as JSON writes it: quotes, \\n and \\"', async () => {
      const text = 'a "b"\nc'
      await render(<Viewer value={{ text }} />)

      expect(valuePart('/text')!.textContent).toBe(JSON.stringify(text))
    })

    it('shows a hole as undefined at its index, and the array’s own indices', async () => {
      await render(<Types />)

      expect(visible().filter((id) => id.startsWith('/holes/'))).toEqual([
        '/holes/0',
        '/holes/1',
        '/holes/2',
      ])
      expect(textOf(valuePart('/holes/0'))).toBe('1')
      expect(textOf(valuePart('/holes/1'))).toBe('undefined')
      expect(valuePart('/holes/1')).toHaveAttribute('data-type', 'undefined')
      expect(textOf(valuePart('/holes/2'))).toBe('3')
      expect(textOf(countPart('/holes'))).toBe('3 items')
    })

    it('shows the result of toJSON in place of an object that has one', async () => {
      await render(<Viewer value={{ when: { toJSON: () => ({ at: 'noon' }) } }} />)

      expect(visible()).toEqual(['/when', '/when/at'])
      expect(textOf(valuePart('/when/at'))).toBe('"noon"')
    })

    describe('functions and symbols', () => {
      useWarningClock()

      it.skipIf(!isJSDOM)(
        'leaves them out of an object and shows undefined for them in an array, with one warning',
        async () => {
          await expect(async () => {
            await render(
              <Viewer
                value={{
                  keep: 1,
                  first: () => 1,
                  token: Symbol('s'),
                  list: [() => 1, 2],
                }}
              />,
            )
            await flushWarnings()
          }).toWarnDev(FUNCTION_LEFT_OUT)

          expect(visible()).toEqual(['/keep', '/list', '/list/0', '/list/1'])
          expect(textOf(valuePart('/list/0'))).toBe('undefined')
          expect(valuePart('/list/0')).toHaveAttribute('data-type', 'undefined')
          expect(textOf(valuePart('/list/1'))).toBe('2')
          expect(item('/list')).toHaveAttribute('aria-posinset', '2')
          expect(item('/list')).toHaveAttribute('aria-setsize', '2')
          expect(item('/list/1')).toHaveAttribute('aria-setsize', '2')
        },
      )
    })
  })

  describe('cycles', () => {
    it('shows a reference to an ancestor as a [Circular] leaf of type circular', async () => {
      await render(<Cycle />)

      for (const id of ['/loop/self', '/me']) {
        expect(textOf(valuePart(id))).toBe('[Circular]')
        expect(valuePart(id)).toHaveAttribute('data-type', 'circular')
        expect(item(id)).toHaveAttribute('data-type', 'circular')
        expect(item(id)).not.toHaveAttribute('aria-expanded')
        expect(countPart(id)).toBe(null)
        expect(descriptionOf(item(id))).toBe('circular reference')
      }
      expect(nameOf(item('/loop/self'))).toBe('self: [Circular]')
    })

    it('shows the same object reached by two paths in full both times', async () => {
      await render(<Cycle />)

      expect(textOf(valuePart('/first/n'))).toBe('1')
      expect(textOf(valuePart('/second/n'))).toBe('1')
      expect(item('/first')).toHaveAttribute('aria-expanded', 'true')
      expect(item('/second')).toHaveAttribute('aria-expanded', 'true')
      expect(valuePart('/first/n')).toHaveAttribute('data-type', 'number')
    })

    it('uses labels.circular for the text', async () => {
      await render(<Cycle rootProps={{ labels: { circular: '<cycle>' } }} />)

      expect(textOf(valuePart('/me'))).toBe('<cycle>')
    })
  })

  describe('root', () => {
    it.each([
      { name: 'a number', value: 42, text: '42', type: 'number' },
      { name: 'a string', value: 'text', text: '"text"', type: 'string' },
      { name: 'null', value: null, text: 'null', type: 'null' },
      { name: 'undefined', value: undefined, text: 'undefined', type: 'undefined' },
      { name: 'an empty object', value: {}, text: '{}', type: 'object' },
      { name: 'an empty array', value: [], text: '[]', type: 'array' },
    ])(
      'shows $name as one keyless leaf at level 1 with the id ""',
      async ({ value, text, type }) => {
        await render(<Basic value={value} />)

        expect(visible()).toEqual([''])
        expect(item('')).toHaveAttribute('aria-level', '1')
        expect(item('')).toHaveAttribute('aria-posinset', '1')
        expect(item('')).toHaveAttribute('aria-setsize', '1')
        expect(item('')).not.toHaveAttribute('aria-expanded')
        expect(item('')).toHaveAttribute('data-type', type)
        expect(textOf(valuePart(''))).toBe(text)
        expect(keyPart('')).toBe(null)
        expect(countPart('')).toBe(null)
        expect(nameOf(item(''))).toBe(text)
      },
    )

    it('has the primitive’s one item as the tab stop', async () => {
      const { user } = await render(<Primitive />)

      await user.tab()

      expect(item('')).toHaveFocus()
    })

    it('shows no row for the value itself: an object’s members are the top level', async () => {
      await render(<EmptyObject value={{ a: 1 }} />)

      expect(visible()).toEqual(['/a'])
      expect(item('/a')).toHaveAttribute('aria-level', '1')
    })
  })

  describe('identity and order', () => {
    it('orders the members as JavaScript does: index-like keys first, then creation order', async () => {
      await render(<Keys />)

      expect(visible()).toEqual(['/2', '/10', '/b', '/a~1b', '/m~0n'])
    })

    it('shows the keys as they are while their ids are JSON Pointers with ~0 and ~1', async () => {
      await render(<Keys />)

      expect(textOf(keyPart('/a~1b'))).toBe('a/b')
      expect(textOf(keyPart('/m~0n'))).toBe('m~n')
      expect(nameOf(item('/a~1b'))).toBe('a/b: 4')
    })

    it('gives an id to each place even when joining the keys would collide', async () => {
      await render(<Viewer value={{ 'a.b': 1, a: { b: 2 } }} />)

      expect(visible()).toEqual(['/a.b', '/a', '/a/b'])
      expect(textOf(valuePart('/a.b'))).toBe('1')
      expect(textOf(valuePart('/a/b'))).toBe('2')
    })

    it('sorts the keys with sortKeys, numbers by value', async () => {
      await render(<Sorted />)

      expect(visible()).toEqual(['/2', '/10', '/a~1b', '/b', '/m~0n'])
    })

    it('sorts the keys with a comparison function', async () => {
      await render(<Keys rootProps={{ sortKeys: descending }} />)

      expect(visible()).toEqual(['/m~0n', '/b', '/a~1b', '/2', '/10'])
    })

    it('never sorts an array', async () => {
      await render(<Viewer value={{ list: ['b', 'a', 'c'] }} rootProps={{ sortKeys: true }} />)

      expect(visible()).toEqual(['/list', '/list/0', '/list/1', '/list/2'])
      expect(textOf(valuePart('/list/0'))).toBe('"b"')
    })

    it('keeps the open containers open when the app passes a new value of the same shape', async () => {
      const onExpandedChange = vi.fn()
      const { user } = await render(
        <Controlled
          onExpandedChange={onExpandedChange}
          alternate={{ ...PERSON, address: { city: 'Paris' } }}
        />,
      )
      expect(textOf(valuePart('/address/city'))).toBe('"London"')

      await user.click(screen.getByTestId('set-value'))

      expect(item('/address')).toHaveAttribute('aria-expanded', 'true')
      expect(textOf(valuePart('/address/city'))).toBe('"Paris"')
      expect(item('/tags')).toHaveAttribute('aria-expanded', 'false')
      expect(onExpandedChange).not.toHaveBeenCalled()
    })

    it('keeps the id of a container that left the value in the list, and opens it when it returns', async () => {
      const onExpandedChange = vi.fn()
      const app = remote<{ setValue(value: unknown): void; setExpanded(ids: string[]): void }>()
      await render(<Controlled app={app} onExpandedChange={onExpandedChange} />)

      await act(async () => {
        app.current!.setValue({ name: 'Ada' })
      })
      expect(visible()).toEqual(['/name'])
      await act(async () => {
        app.current!.setValue(PERSON)
      })

      expect(item('/address')).toHaveAttribute('aria-expanded', 'true')
      expect(visible()).toContain('/address/city')
      expect(onExpandedChange).not.toHaveBeenCalled()
    })
  })

  describe('expansion', () => {
    it('opens a closed container with Right and reports its id', async () => {
      const onExpandedChange = vi.fn()
      await render(<Basic rootProps={{ defaultExpandedDepth: 0, onExpandedChange }} />)
      expect(item('/address')).toHaveAttribute('aria-expanded', 'false')
      expect(queryItem('/address/city')).toBe(null)

      await keyDown('ArrowRight', {}, item('/address'))

      expect(item('/address')).toHaveAttribute('aria-expanded', 'true')
      expect(item('/address/city')).toBeInTheDocument()
      expect(values(onExpandedChange)).toEqual([['/address']])
      expect(reasons(onExpandedChange)).toEqual(['keyboard'])
    })

    it('closes an open container with Left and reports the empty list', async () => {
      const onExpandedChange = vi.fn()
      await render(
        <Basic
          rootProps={{ defaultExpandedDepth: 0, defaultExpanded: ['/address'], onExpandedChange }}
        />,
      )
      expect(item('/address')).toHaveAttribute('aria-expanded', 'true')

      await keyDown('ArrowLeft', {}, item('/address'))

      expect(item('/address')).toHaveAttribute('aria-expanded', 'false')
      expect(queryItem('/address/city')).toBe(null)
      expect(values(onExpandedChange)).toEqual([[]])
    })

    it('moves to the first member with Right on an open container, and to the parent with Left', async () => {
      await render(<Basic />)

      await keyDown('ArrowRight', {}, item('/address'))
      expect(item('/address/city')).toHaveFocus()
      await keyDown('ArrowLeft')
      expect(item('/address')).toHaveFocus()
      expect(item('/address')).toHaveAttribute('aria-expanded', 'true')
    })

    it.each([
      { name: 'Enter', key: ENTER },
      { name: 'Space', key: SPACE },
    ])('opens and closes a container with $name', async ({ key }) => {
      const onExpandedChange = vi.fn()
      await render(<Basic rootProps={{ defaultExpandedDepth: 0, onExpandedChange }} />)

      await keyDown(key, {}, item('/tags'))
      expect(item('/tags')).toHaveAttribute('aria-expanded', 'true')
      await keyDown(key)

      expect(item('/tags')).toHaveAttribute('aria-expanded', 'false')
      expect(values(onExpandedChange)).toEqual([['/tags'], []])
    })

    it.each([
      { name: 'Enter', key: ENTER },
      { name: 'Space', key: SPACE },
    ])('does nothing on a leaf with $name', async ({ key }) => {
      const onExpandedChange = vi.fn()
      await render(<Basic rootProps={{ onExpandedChange }} />)

      await keyDown(key, {}, item('/age'))

      expect(onExpandedChange).not.toHaveBeenCalled()
      expect(item('/age')).not.toHaveAttribute('aria-expanded')
      expect(item('/age')).not.toHaveAttribute('aria-selected')
      expect(visible()).toEqual(PERSON_OPEN_IDS)
    })

    it('opens a container by pressing its toggle', async () => {
      const onExpandedChange = vi.fn()
      const { user } = await render(
        <Basic rootProps={{ defaultExpandedDepth: 0, onExpandedChange }} />,
      )

      await user.click(toggle('/address')!)

      expect(item('/address')).toHaveAttribute('aria-expanded', 'true')
      expect(reasons(onExpandedChange)).toEqual(['pointer'])
    })

    it('opens every sibling container with *', async () => {
      const onExpandedChange = vi.fn()
      await render(<Basic rootProps={{ defaultExpandedDepth: 0, onExpandedChange }} />)

      await keyDown('*', {}, item('/tags'))

      expect(item('/tags')).toHaveAttribute('aria-expanded', 'true')
      expect(item('/address')).toHaveAttribute('aria-expanded', 'true')
      expect(sorted(values(onExpandedChange).at(-1))).toEqual(['/address', '/tags'])
    })

    it('shows every container closed with defaultExpandedDepth={0}', async () => {
      await render(<Basic rootProps={{ defaultExpandedDepth: 0 }} />)

      expect(visible()).toEqual(PERSON_IDS)
      expect(item('/tags')).toHaveAttribute('aria-expanded', 'false')
      expect(item('/address')).toHaveAttribute('aria-expanded', 'false')
    })

    it('opens the containers up to defaultExpandedDepth', async () => {
      await render(<Basic value={DEEP} rootProps={{ defaultExpandedDepth: 2 }} />)

      expect(visible()).toEqual(['/a', '/a/b', '/a/b/c', '/d', '/d/e'])
      expect(item('/a')).toHaveAttribute('aria-expanded', 'true')
      expect(item('/a/b')).toHaveAttribute('aria-expanded', 'true')
      expect(item('/a/b/c')).toHaveAttribute('aria-expanded', 'false')
    })

    it('opens the top-level containers by default', async () => {
      await render(<Basic value={DEEP} />)

      expect(visible()).toEqual(['/a', '/a/b', '/d', '/d/e'])
      expect(item('/a/b')).toHaveAttribute('aria-expanded', 'false')
    })

    it('uses defaultExpanded in place of the depth when it is given', async () => {
      await render(<Basic value={DEEP} rootProps={{ defaultExpanded: ['/d'] }} />)

      expect(item('/a')).toHaveAttribute('aria-expanded', 'false')
      expect(item('/d')).toHaveAttribute('aria-expanded', 'true')
      expect(visible()).toEqual(['/a', '/d', '/d/e'])
    })

    it('opens every container when the app passes getJsonTreeViewContainerIds(value) to expanded', async () => {
      await render(
        <Basic value={DEEP} rootProps={{ expanded: getJsonTreeViewContainerIds(DEEP) }} />,
      )

      expect(visible()).toEqual(['/a', '/a/b', '/a/b/c', '/a/b/c/0', '/a/b/c/1', '/d', '/d/e'])
    })

    it('shows the list [] as every container closed', async () => {
      await render(<Basic value={DEEP} rootProps={{ expanded: [] }} />)

      expect(visible()).toEqual(['/a', '/d'])
    })

    describe('getJsonTreeViewContainerIds', () => {
      it('returns the ids of every container when no depth is given', () => {
        expect(sorted(getJsonTreeViewContainerIds(DEEP))).toEqual(['/a', '/a/b', '/a/b/c', '/d'])
      })

      it.each([
        { depth: 0, ids: [] },
        { depth: 1, ids: ['/a', '/d'] },
        { depth: 2, ids: ['/a', '/a/b', '/d'] },
      ])('returns $ids for depth $depth', ({ depth, ids }) => {
        expect(sorted(getJsonTreeViewContainerIds(DEEP, { depth }))).toEqual(ids)
      })

      it('returns no id for a primitive or an empty container', () => {
        expect(getJsonTreeViewContainerIds(42)).toEqual([])
        expect(getJsonTreeViewContainerIds({ a: {}, b: [] })).toEqual([])
      })

      it('escapes ~ and / in the ids', () => {
        expect(getJsonTreeViewContainerIds({ 'a/b': { 'c~d': [1] } }).toSorted()).toEqual([
          '/a~1b',
          '/a~1b/c~0d',
        ])
      })
    })
  })

  describe('ranges', () => {
    it('shows an array of more than 100 members as ranges: [0…99], [100…199], [200…249]', async () => {
      await render(<LongArray />)

      expect(visible()).toEqual(['/~r0-99', '/~r100-199', '/~r200-249'])
      expect(['/~r0-99', '/~r100-199', '/~r200-249'].map((id) => textOf(keyPart(id)))).toEqual([
        '[0…99]',
        '[100…199]',
        '[200…249]',
      ])
    })

    it('makes each range a closed container of type range with a Count, a name and no Value', async () => {
      await render(<LongArray />)

      for (const id of ['/~r0-99', '/~r100-199']) {
        expect(item(id)).toHaveAttribute('data-type', 'range')
        expect(item(id)).toHaveAttribute('aria-expanded', 'false')
        expect(item(id)).toHaveAttribute('aria-level', '1')
        expect(descriptionOf(item(id))).toBe('range')
        expect(valuePart(id)).toBe(null)
        expect(textOf(countPart(id))).toBe('100 items')
      }
      expect(textOf(countPart('/~r200-249'))).toBe('50 items')
      expect(item('/~r0-99')).toHaveAttribute('aria-setsize', '3')
      expect(item('/~r200-249')).toHaveAttribute('aria-posinset', '3')
      expect(nameOf(item('/~r0-99'))).toBe('[0…99] 100 items')
    })

    it('opens a range to its members 0 to 99 at level 2, with their own ids and no ~r', async () => {
      await render(<LongArray />)

      await keyDown('ArrowRight', {}, item('/~r0-99'))

      const members = visible().filter((id) => !id.includes('~r'))
      expect(members).toEqual(range(100).map((index) => `/${index}`))
      expect(visible()).toHaveLength(103)
      expect(item('/0')).toHaveAttribute('aria-level', '2')
      expect(item('/99')).toHaveAttribute('aria-posinset', '100')
      expect(item('/99')).toHaveAttribute('aria-setsize', '100')
      expect(textOf(valuePart('/42'))).toBe('42')
      expect(keyPart('/42')).toHaveAttribute('data-index', '42')
    })

    it('shows 250 members at level 1 with rangeThreshold={Infinity}', async () => {
      await render(<LongArray rootProps={{ rangeThreshold: Infinity }} />)

      expect(visible()).toEqual(range(250).map((index) => `/${index}`))
      expect(treeItems().some((element) => element.getAttribute('data-type') === 'range')).toBe(
        false,
      )
      expect(item('/249')).toHaveAttribute('aria-setsize', '250')
    })

    it('shows an array of exactly 100 members as members', async () => {
      await render(<Basic value={range(100)} />)

      expect(visible()).toHaveLength(100)
      expect(item('/99')).toHaveAttribute('aria-level', '1')
    })

    it('shows no Count for an empty object or array, at any level', async () => {
      await render(<Basic value={{ a: {}, b: [], c: { d: 1 } }} />)

      expect(countPart('/a')).toBe(null)
      expect(countPart('/b')).toBe(null)
      expect(textOf(countPart('/c'))).toBe('1 key')
      expect(nameOf(item('/a'))).toBe('a: {}')
      expect(nameOf(item('/b'))).toBe('b: []')
    })

    it('splits 50 members into five ranges of 10 with rangeThreshold={20}', async () => {
      await render(<Basic value={range(50)} rootProps={{ rangeThreshold: 20 }} />)

      expect(visible()).toEqual(range(5).map((index) => `/~r${index * 10}-${index * 10 + 9}`))
      expect(textOf(keyPart('/~r10-19'))).toBe('[10…19]')
      expect(textOf(countPart('/~r40-49'))).toBe('10 items')

      await keyDown('ArrowRight', {}, item('/~r10-19'))

      expect(visible().filter((id) => !id.includes('~r'))).toEqual(
        range(10).map((index) => `/${index + 10}`),
      )
    })

    it('shows an array of 101 members as two ranges', async () => {
      await render(<Basic value={range(101)} />)

      expect(visible()).toEqual(['/~r0-99', '/~r100-100'])
    })

    it('never ranges an object', async () => {
      const value = Object.fromEntries(range(150).map((index) => [`k${index}`, index]))
      await render(<Basic value={value} />)

      expect(visible()).toHaveLength(150)
      expect(item('/k149')).toHaveAttribute('aria-setsize', '150')
    })

    it('ranges an array inside an object and opens a range as a container of that array', async () => {
      await render(<Basic value={{ items: range(250) }} />)

      expect(visible()).toEqual(['/items', '/items/~r0-99', '/items/~r100-199', '/items/~r200-249'])
      expect(item('/items/~r0-99')).toHaveAttribute('aria-level', '2')
      expect(item('/items')).toHaveAttribute('aria-expanded', 'true')
    })

    it('nests ranges for 100 000 members, at most 100 at each level', async () => {
      await render(<HugeArray />)

      const top = visible()
      expect(top).toHaveLength(100)
      expect(top[0]).toBe('/~r0-999')
      expect(textOf(keyPart('/~r0-999'))).toBe('[0…999]')
      expect(item('/~r0-999')).toHaveAttribute('aria-setsize', '100')

      await keyDown('ArrowRight', {}, item('/~r0-999'))

      const nested = visible().slice(1, 11)
      expect(nested).toEqual(range(10).map((index) => `/~r${index * 100}-${index * 100 + 99}`))
      for (const id of nested) {
        expect(item(id)).toHaveAttribute('data-type', 'range')
        expect(item(id)).toHaveAttribute('aria-level', '2')
        expect(item(id)).toHaveAttribute('aria-setsize', '10')
      }

      await keyDown('ArrowRight', {}, item('/~r0-99'))

      expect(visible()).toHaveLength(100 + 10 + 100)
      expect(item('/0')).toHaveAttribute('aria-level', '3')
      expect(item('/99')).toHaveAttribute('aria-setsize', '100')
    })

    it('keeps ranges out of the path and the id of the members they hold', async () => {
      const onHighlightChange = vi.fn()
      await render(<LongArray rootProps={{ onHighlightChange }} />)
      await keyDown('ArrowRight', {}, item('/~r0-99'))

      await focus(item('/5'))

      expect(onHighlightChange.mock.calls.at(-1)![0]).toMatchObject({
        id: '/5',
        path: [5],
        key: 5,
        level: 2,
      })
    })

    it('gives a range a null key, its slice as value and its bounds', async () => {
      const onHighlightChange = vi.fn()
      await render(<LongArray rootProps={{ onHighlightChange }} />)

      await focus(item('/~r100-199'))

      const node = onHighlightChange.mock.calls.at(-1)![0]
      expect(node).toMatchObject({
        id: '/~r100-199',
        type: 'range',
        key: null,
        path: [],
        level: 1,
        count: 100,
        range: { start: 100, end: 199 },
      })
      expect(node.value).toEqual(range(100).map((index) => index + 100))
    })
  })

  describe('typeahead', () => {
    it('typing "ad" moves to address', async () => {
      const { user } = await render(<Basic />)

      await user.tab()
      expect(item('/name')).toHaveFocus()
      await user.keyboard('ad')

      expect(item('/address')).toHaveFocus()
    })

    it('matches the key, never the value or the count', async () => {
      const { user } = await render(<Basic />)

      await user.tab()
      await user.keyboard('lon')

      expect(item('/name')).toHaveFocus()
    })
  })

  describe('highlight', () => {
    it('reports the focused node: its id, type, key, value, path, level and count', async () => {
      const onHighlightChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onHighlightChange }} />)

      await user.tab()
      expect(onHighlightChange.mock.calls.at(-1)![0]).toMatchObject({
        id: '/name',
        type: 'string',
        key: 'name',
        value: 'Ada',
        path: ['name'],
        level: 1,
        count: null,
        range: null,
        text: '"Ada"',
      })

      await focus(item('/tags/1'))

      expect(onHighlightChange.mock.calls.at(-1)![0]).toMatchObject({
        id: '/tags/1',
        type: 'string',
        key: 1,
        value: 'logic',
        path: ['tags', 1],
        level: 2,
      })

      await focus(item('/tags'))

      expect(onHighlightChange.mock.calls.at(-1)![0]).toMatchObject({
        id: '/tags',
        type: 'array',
        value: ['math', 'logic'],
        count: 2,
      })
    })

    it('follows the arrow keys', async () => {
      const onHighlightChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onHighlightChange }} />)

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowDown}')

      expect(onHighlightChange.mock.calls.at(-1)![0].id).toBe('/tags')
      expect(item('/tags')).toHaveFocus()
    })

    it('feeds the toolbar recipe: the path of the highlighted node and its copy text', async () => {
      const { user } = await render(<Toolbar />)
      const clipboard = stubClipboard()

      await focus(item('/address/city'))
      expect(textOf(screen.getByTestId('path'))).toBe("$['address']['city']")
      await user.click(screen.getByTestId('copy-value'))
      await settle()

      expect(clipboard.writeText).toHaveBeenLastCalledWith('London')

      await user.click(screen.getByTestId('copy-path'))
      await settle()

      expect(clipboard.writeText).toHaveBeenLastCalledWith("$['address']['city']")
    })
  })

  describe('highlight after blur', () => {
    it('keeps the last node: no null is reported and the tab stop stays', async () => {
      const onHighlightChange = vi.fn()
      await render(<Basic rootProps={{ onHighlightChange }} />)
      await focus(item('/age'))
      const calls = onHighlightChange.mock.calls.length

      await act(() => item('/age').blur())

      expect(onHighlightChange.mock.calls.length).toBe(calls)
      expect(onHighlightChange.mock.calls.every((call) => call[0] !== null)).toBe(true)
      expect(onHighlightChange.mock.calls.at(-1)![0].id).toBe('/age')
      expect(item('/age')).toHaveAttribute('tabindex', '0')
    })

    it('keeps the toolbar’s path after focus moves to a button', async () => {
      const { user } = await render(<Toolbar />)
      await focus(item('/address/city'))

      await user.click(screen.getByTestId('copy-path'))

      expect(textOf(screen.getByTestId('path'))).toBe("$['address']['city']")
    })
  })

  describe('search', () => {
    useWarningClock()

    it('shows the matches with their ancestors, which open for the search only', async () => {
      const app = searchApp()
      const onExpandedChange = vi.fn()
      await render(<Search app={app} rootProps={{ defaultExpandedDepth: 0, onExpandedChange }} />)
      expect(visible()).toEqual(PERSON_IDS)

      await search(app, 'lon')

      expect(visible()).toEqual(['/address', '/address/city'])
      expect(item('/address')).toHaveAttribute('aria-expanded', 'true')
      expect(matching()).toEqual(['/address/city'])
      expect(onExpandedChange).not.toHaveBeenCalled()

      await search(app, '')

      expect(visible()).toEqual(PERSON_IDS)
      expect(item('/address')).toHaveAttribute('aria-expanded', 'false')
      expect(matching()).toEqual([])
      expect(onExpandedChange).not.toHaveBeenCalled()
    })

    it('finds a match several levels down inside closed containers', async () => {
      const app = searchApp()
      await render(
        <Search
          app={app}
          value={{ a: { b: { c: ['needle'] } }, d: 1 }}
          rootProps={{ defaultExpandedDepth: 0 }}
        />,
      )

      await search(app, 'needle')

      expect(visible()).toEqual(['/a', '/a/b', '/a/b/c', '/a/b/c/0'])
      expect(matching()).toEqual(['/a/b/c/0'])
    })

    it('ignores case', async () => {
      const app = searchApp()
      await render(<Search app={app} />)

      await search(app, 'LONDON')

      expect(matching()).toEqual(['/address/city'])
      expect(marksOf(valuePart('/address/city'))).toEqual(['London'])
    })

    it('marks the matched part of the Value with a mark element, keeping the text', async () => {
      const app = searchApp()
      await render(<Search app={app} />)

      await search(app, 'lon')

      expect(marksOf(valuePart('/address/city'))).toEqual(['Lon'])
      expect(valuePart('/address/city')!.querySelector('mark')!.tagName).toBe('MARK')
      expect(textOf(valuePart('/address/city'))).toBe('"London"')
      expect(marksOf(keyPart('/address/city'))).toEqual([])
    })

    it('marks every occurrence in the Key and the Value', async () => {
      const app = searchApp()
      await render(<Search app={app} />)

      await search(app, 'a')

      expect(marksOf(valuePart('/name'))).toEqual(['A', 'a'])
      expect(marksOf(keyPart('/name'))).toEqual(['a'])
      expect(textOf(valuePart('/name'))).toBe('"Ada"')
    })

    it('marks a Greek search match ending in final sigma', async () => {
      await render(<Search value={{ word: 'ΚΟΣΜΟΣ' }} initialQuery="κοσμος" />)
      const rows = treeItems()
      expect(rows).toHaveLength(1)
      expect(rows[0]).toHaveAttribute('data-match')
      expect(rows[0]).toHaveTextContent('word')
      expect(marksOf(rows[0]!)).toEqual(['ΚΟΣΜΟΣ'])
    })

    it('marks the correct text after a decomposed Turkish dotted I', async () => {
      await render(<Search value={{ word: 'I\u0307zmir' }} initialQuery="zmir" />)
      const rows = treeItems()
      expect(rows).toHaveLength(1)
      expect(rows[0]).toHaveAttribute('data-match')
      expect(rows[0]).toHaveTextContent('word')
      expect(marksOf(rows[0]!)).toEqual(['zmir'])
    })

    it('marks a matched Key', async () => {
      const app = searchApp()
      await render(<Search app={app} />)

      await search(app, 'cit')

      expect(marksOf(keyPart('/address/city'))).toEqual(['cit'])
      expect(textOf(keyPart('/address/city'))).toBe('city')
      expect(matching()).toEqual(['/address/city'])
    })

    it('matches a string without its quotes and a number by its text', async () => {
      const app = searchApp()
      await render(<Search app={app} />)

      await search(app, '"')
      expect(visible()).toEqual([])

      await search(app, '36')
      expect(matching()).toEqual(['/age'])
      expect(marksOf(valuePart('/age'))).toEqual(['36'])
    })

    it('searches the keys only with queryTarget="keys"', async () => {
      const app = searchApp()
      await render(<Search app={app} rootProps={{ queryTarget: 'keys' }} />)

      await search(app, 'ad')

      expect(matching()).toEqual(['/address'])
      expect(marksOf(keyPart('/address'))).toEqual(['ad'])
      expect(queryItem('/name')).toBe(null)

      await search(app, 'lon')

      expect(visible()).toEqual([])
      expect(tree()).toHaveAttribute('data-empty')
    })

    it('searches the values only with queryTarget="values"', async () => {
      const app = searchApp()
      await render(<Search app={app} rootProps={{ queryTarget: 'values' }} />)

      await search(app, 'ad')

      expect(matching()).toEqual(['/name'])
      expect(marksOf(valuePart('/name'))).toEqual(['Ad'])
      expect(marksOf(keyPart('/address'))).toEqual([])
      expect(queryItem('/address')).toBe(null)

      await search(app, 'city')

      expect(visible()).toEqual([])
    })

    it('searches keys and values by default', async () => {
      const app = searchApp()
      await render(<Search app={app} />)

      await search(app, 'ad')

      expect(matching()).toEqual(['/name', '/address'])
    })

    it('shows a range when one of its members matches', async () => {
      const app = searchApp()
      await render(<Search app={app} value={range(250)} />)

      await search(app, '123')

      expect(visible()).toEqual(['/~r100-199', '/123'])
      expect(matching()).toEqual(['/123'])
    })

    it('puts data-filtering on the Root while the query is not empty, and data-empty when nothing matches', async () => {
      const app = searchApp()
      await render(<Search app={app} />)
      expect(tree()).not.toHaveAttribute('data-filtering')
      expect(tree()).not.toHaveAttribute('data-empty')

      await search(app, 'lon')
      expect(tree()).toHaveAttribute('data-filtering')
      expect(tree()).not.toHaveAttribute('data-empty')

      await search(app, 'zzz')
      expect(tree()).toHaveAttribute('data-filtering')
      expect(tree()).toHaveAttribute('data-empty')
      expect(treeItems()).toHaveLength(0)
      expect(emptyElements()).toHaveLength(1)

      await search(app, '')
      expect(tree()).not.toHaveAttribute('data-filtering')
      expect(tree()).not.toHaveAttribute('data-empty')
    })

    it('renders the Empty element itself when a query matches nothing, with labels.noMatches', async () => {
      const app = searchApp()
      await render(<Search app={app} />)
      expect(emptyElements()).toHaveLength(0)

      await search(app, 'lon')
      expect(emptyElements()).toHaveLength(0)

      await search(app, 'zzz')
      expect(emptyElements()).toHaveLength(1)
      expect(tree().parentElement!.contains(emptyElements()[0])).toBe(true)
      expect(emptyElements()[0].getAttribute('role')).not.toBe('treeitem')

      await search(app, '')
      expect(emptyElements()).toHaveLength(0)
    })

    it('renders the Empty element with a custom labels.noMatches', async () => {
      const app = searchApp()
      await render(<Search app={app} rootProps={{ labels: { noMatches: 'Nothing here' } }} />)

      await search(app, 'zzz')

      expect(emptyElements('Nothing here')).toHaveLength(1)
      expect(emptyElements()).toHaveLength(0)
    })

    it('renders no Empty element for an empty value or without a query', async () => {
      await render(<Basic value={{}} />)

      expect(emptyElements()).toHaveLength(0)
      expect(tree()).not.toHaveAttribute('data-empty')
    })

    it('puts data-match on matches only, not on the ancestors shown with them', async () => {
      const app = searchApp()
      await render(<Search app={app} />)

      await search(app, 'london')

      expect(item('/address/city')).toHaveAttribute('data-match')
      expect(item('/address')).not.toHaveAttribute('data-match')
    })

    it('announces the match count 300 ms after the last change', async () => {
      const app = searchApp()
      await render(<Search app={app} />)

      await search(app, 'lon')
      await tick(250)
      expect(announced()).toBe('')

      await tick(350)

      expect(announced()).toBe('1 match')
    })

    it('waits another 300 ms when the query changes again before the first announcement', async () => {
      const app = searchApp()
      await render(<Search app={app} />)

      await search(app, 'l')
      await tick(200)
      await search(app, 'ad')
      await tick(200)
      expect(announced()).toBe('')

      await tick(400)

      expect(announced()).toBe('2 matches')
    })

    it('announces "No matches" for a query that matches nothing', async () => {
      const app = searchApp()
      await render(<Search app={app} />)

      await search(app, 'zzz')
      await tick(650)

      expect(announced()).toBe('No matches')
    })

    it('announces nothing for an empty query', async () => {
      const app = searchApp()
      await render(<Search app={app} />)
      await search(app, 'zzz')
      await tick(650)

      await search(app, '')
      await tick(650)

      expect(announced()).toBe('')
    })

    it('announces nothing for an empty query that never changed', async () => {
      await render(<Search />)

      await tick(650)

      expect(announced()).toBe('')
    })

    it('gives the count to onMatchCountChange', async () => {
      const app = searchApp()
      const onMatchCountChange = vi.fn()
      await render(<Search app={app} rootProps={{ onMatchCountChange }} />)

      await search(app, 'lon')
      await tick(650)

      expect(onMatchCountChange).toHaveBeenLastCalledWith(1)

      await search(app, 'ad')
      await tick(650)

      expect(onMatchCountChange).toHaveBeenLastCalledWith(2)
    })

    it('recounts the matches when queryTarget changes', async () => {
      const app = searchApp()
      const onMatchCountChange = vi.fn()
      await render(<Search app={app} rootProps={{ onMatchCountChange }} />)

      await search(app, 'ad')
      await tick(650)
      expect(onMatchCountChange).toHaveBeenCalledTimes(1)
      expect(onMatchCountChange).toHaveBeenLastCalledWith(2)

      await act(async () => {
        app.current!.setQueryTarget('keys')
      })
      expect(matching()).toEqual(['/address'])
      expect(marksOf(keyPart('/address'))).toEqual(['ad'])
      expect(marksOf(valuePart('/name'))).toEqual([])
      expect(queryItem('/name')).toBe(null)

      await tick(299)
      expect(onMatchCountChange).toHaveBeenCalledTimes(1)
      await tick(351)
      expect(onMatchCountChange).toHaveBeenCalledTimes(2)
      expect(onMatchCountChange).toHaveBeenLastCalledWith(1)
      expect(announced()).toBe('1 match')

      await act(async () => {
        app.current!.setQueryTarget('values')
      })
      expect(matching()).toEqual(['/name'])
      expect(queryItem('/address')).toBe(null)

      await tick(650)
      expect(onMatchCountChange).toHaveBeenCalledTimes(3)
      expect(onMatchCountChange).toHaveBeenLastCalledWith(1)
    })

    it('recounts after queryTarget changes even when the rows stay the same', async () => {
      const app = searchApp()
      const onMatchCountChange = vi.fn()
      await render(<Search app={app} rootProps={{ onMatchCountChange }} />)

      await search(app, 'lon')
      await tick(650)
      expect(onMatchCountChange).toHaveBeenCalledTimes(1)

      await act(async () => {
        app.current!.setQueryTarget('values')
      })
      await tick(650)

      expect(onMatchCountChange).toHaveBeenCalledTimes(2)
      expect(onMatchCountChange).toHaveBeenLastCalledWith(1)
    })

    it('reads the announcements from labels', async () => {
      const app = searchApp()
      await render(
        <Search
          app={app}
          rootProps={{ labels: { matchesOne: 'Ein Treffer', noMatches: 'Keine Treffer' } }}
        />,
      )

      await search(app, 'lon')
      await tick(650)
      expect(announced()).toBe('Ein Treffer')

      await search(app, 'zzz')
      await tick(650)
      expect(announced()).toBe('Keine Treffer')
    })

    it('starts with the query when it is given at mount', async () => {
      await render(<Search initialQuery="london" />)

      expect(visible()).toEqual(['/address', '/address/city'])
      expect(tree()).toHaveAttribute('data-filtering')
    })
  })

  describe('copy', () => {
    it.each([
      { id: '/name', text: 'Ada' },
      { id: '/age', text: '36' },
      { id: '/active', text: 'true' },
      { id: '/spouse', text: 'null' },
      { id: '/address', text: jsonOf({ city: 'London' }) },
      { id: '/tags', text: jsonOf(['math', 'logic']) },
    ])('copies the text of $id with the platform shortcut', async ({ id, text }) => {
      await render(<Basic />)
      const clipboard = stubClipboard()

      const notPrevented = await keyDown('c', COPY, item(id))
      await settle()

      expect(clipboard.writeText).toHaveBeenCalledTimes(1)
      expect(clipboard.writeText).toHaveBeenCalledWith(text)
      expect(notPrevented).toBe(false)
    })

    it('writes within the keydown and prevents its default before it leaves the tree', async () => {
      await render(<Basic />)
      const clipboard = stubClipboard()

      const seen = await copyAndRecord(item('/name'), clipboard.writeText)

      expect(seen).toEqual({ calls: 1, defaultPrevented: true })
    })

    it('copies a range’s slice as 2-space JSON', async () => {
      await render(<LongArray />)
      const clipboard = stubClipboard()

      await keyDown('c', COPY, item('/~r200-249'))
      await settle()

      expect(clipboard.writeText).toHaveBeenCalledWith(
        jsonOf(range(50).map((index) => index + 200)),
      )
    })

    it('copies a member of an opened range by its own value', async () => {
      await render(<LongArray />)
      await keyDown('ArrowRight', {}, item('/~r0-99'))
      const clipboard = stubClipboard()

      await keyDown('c', COPY, item('/7'))
      await settle()

      expect(clipboard.writeText).toHaveBeenCalledWith('7')
    })

    it('announces "Copied" once the write succeeded', async () => {
      await render(<Basic />)
      stubClipboard()
      expect(announced()).toBe('')

      await keyDown('c', COPY, item('/name'))
      await settle()

      await waitFor(() => {
        expect(announced()).toBe('Copied')
      })
    })

    it('announces labels.copied', async () => {
      await render(<Basic rootProps={{ labels: { copied: 'Kopiert' } }} />)
      stubClipboard()

      await keyDown('c', COPY, item('/name'))
      await settle()

      await waitFor(() => {
        expect(announced()).toBe('Kopiert')
      })
    })

    it('does nothing while text is selected inside the tree, and leaves the keydown alone', async () => {
      await render(<Basic />)
      const clipboard = stubClipboard()
      await focus(item('/name'))
      selectText(content('/name'))

      const notPrevented = await keyDown('c', COPY)
      await settle()

      expect(clipboard.writeText).not.toHaveBeenCalled()
      expect(clipboard.write).not.toHaveBeenCalled()
      expect(notPrevented).toBe(true)
      expect(announced()).toBe('')
      clearSelection()
    })

    it('copies the focused item when the selection is outside the tree', async () => {
      await render(<Basic />)
      const clipboard = stubClipboard()
      await focus(item('/name'))
      selectText(outside())

      const notPrevented = await keyDown('c', COPY)
      await settle()

      expect(clipboard.writeText).toHaveBeenCalledWith('Ada')
      expect(notPrevented).toBe(false)
      clearSelection()
    })

    it('copies when the selection is collapsed', async () => {
      await render(<Basic />)
      const clipboard = stubClipboard()
      await focus(item('/name'))
      selectText(content('/name'))
      window.getSelection()!.collapseToStart()

      await keyDown('c', COPY)
      await settle()

      expect(clipboard.writeText).toHaveBeenCalledWith('Ada')
      clearSelection()
    })

    it('does nothing for another key with the modifier', async () => {
      await render(<Basic />)
      const clipboard = stubClipboard()

      const notPrevented = await keyDown('x', { ...COPY, code: 'KeyX' }, item('/name'))
      await settle()

      expect(clipboard.writeText).not.toHaveBeenCalled()
      expect(notPrevented).toBe(true)
    })

    it('does nothing for the letter without the modifier', async () => {
      const { user } = await render(<Basic />)
      const clipboard = stubClipboard()
      await user.tab()

      await user.keyboard('c')
      await settle()

      expect(clipboard.writeText).not.toHaveBeenCalled()
    })

    it('does nothing with copyable={false}, and leaves the keydown alone', async () => {
      await render(<Basic rootProps={{ copyable: false }} />)
      const clipboard = stubClipboard()

      const notPrevented = await keyDown('c', COPY, item('/name'))
      await settle()

      expect(clipboard.writeText).not.toHaveBeenCalled()
      expect(notPrevented).toBe(true)
      expect(announced()).toBe('')
    })

    it('writes what getCopyText returns in place of the default text', async () => {
      const getCopyText = vi.fn((node: any) => `copy:${node.id}`)
      await render(<Basic rootProps={{ getCopyText }} />)
      const clipboard = stubClipboard()

      await keyDown('c', COPY, item('/address'))
      await settle()

      expect(clipboard.writeText).toHaveBeenCalledTimes(1)
      expect(clipboard.writeText).toHaveBeenCalledWith('copy:/address')
      expect(getCopyText.mock.calls.at(-1)![0]).toMatchObject({ id: '/address', type: 'object' })
    })

    it('gives onItemCopy the node, the text and a null failure after the write', async () => {
      const onItemCopy = vi.fn()
      await render(<Basic rootProps={{ onItemCopy }} />)
      stubClipboard()

      await keyDown('c', COPY, item('/age'))
      await settle()

      expect(onItemCopy).toHaveBeenCalledTimes(1)
      const details = onItemCopy.mock.calls[0][0]
      expect(details.node).toMatchObject({ id: '/age', type: 'number', value: 36, path: ['age'] })
      expect(details.text).toBe('36')
      expect(details.failure).toBe(null)
    })

    it('calls onItemCopy only after a pending write settled', async () => {
      const onItemCopy = vi.fn()
      await render(<Basic rootProps={{ onItemCopy }} />)
      const clipboard = stubClipboard({ outcome: 'pending' })

      await keyDown('c', COPY, item('/age'))
      await settle()
      expect(clipboard.writeText).toHaveBeenCalledTimes(1)
      expect(onItemCopy).not.toHaveBeenCalled()
      expect(announced()).toBe('')

      await clipboard.settle()

      expect(onItemCopy).toHaveBeenCalledTimes(1)
    })

    it('reports a denied permission as failure "not-allowed" and announces "Copy failed"', async () => {
      const onItemCopy = vi.fn()
      await render(<Basic rootProps={{ onItemCopy }} />)
      stubClipboard({ outcome: { reject: new DOMException('Denied.', 'NotAllowedError') } })

      await keyDown('c', COPY, item('/name'))
      await settle()

      expect(onItemCopy).toHaveBeenCalledTimes(1)
      expect(onItemCopy.mock.calls[0][0]).toMatchObject({ text: 'Ada', failure: 'not-allowed' })
      await waitFor(() => {
        expect(announced()).toBe('Copy failed')
      })
    })

    it('reports a missing clipboard as failure "unsupported" and announces "Copy failed"', async () => {
      const onItemCopy = vi.fn()
      await render(<Basic rootProps={{ onItemCopy }} />)
      removeClipboard()

      await keyDown('c', COPY, item('/name'))
      await settle()

      expect(onItemCopy.mock.calls[0][0]).toMatchObject({ text: 'Ada', failure: 'unsupported' })
      await waitFor(() => {
        expect(announced()).toBe('Copy failed')
      })
    })

    it('announces labels.copyFailed', async () => {
      await render(<Basic rootProps={{ labels: { copyFailed: 'Fehler' } }} />)
      removeClipboard()

      await keyDown('c', COPY, item('/name'))
      await settle()

      await waitFor(() => {
        expect(announced()).toBe('Fehler')
      })
    })

    it('changes no open state and no focus', async () => {
      const onExpandedChange = vi.fn()
      await render(<Basic rootProps={{ onExpandedChange }} />)
      stubClipboard()

      await keyDown('c', COPY, item('/tags'))
      await settle()

      expect(onExpandedChange).not.toHaveBeenCalled()
      expect(item('/tags')).toHaveFocus()
      expect(item('/tags')).toHaveAttribute('aria-expanded', 'true')
    })
  })

  describe('copy text writer', () => {
    it('writes a string raw, with no quotes and its escapes resolved', () => {
      const text = 'a "b"\nc'

      expect(getJsonTreeViewCopyText(nodeOf(text, 'string', { text: JSON.stringify(text) }))).toBe(
        text,
      )
    })

    it.each([
      { type: 'number', value: 36, text: '36' },
      { type: 'number', value: Number.NaN, text: 'NaN' },
      { type: 'boolean', value: true, text: 'true' },
      { type: 'null', value: null, text: 'null' },
      { type: 'undefined', value: undefined, text: 'undefined' },
      { type: 'bigint', value: BIG_NUMBER, text: String(BIG_NUMBER) },
      { type: 'date', value: new Date(Date.UTC(2026, 10, 13, 10, 30)), text: A_DATE_TEXT },
      { type: 'circular', value: {}, text: '[Circular]' },
    ])('writes the text of a $type: $text', ({ type, value, text }) => {
      expect(getJsonTreeViewCopyText(nodeOf(value, type, { text }))).toBe(text)
    })

    it('writes bigints as digits, dates as ISO text, non-finite numbers as null, and no undefined member', () => {
      const value: Record<string, unknown> = {
        big: BIG_NUMBER,
        date: new Date(Date.UTC(2026, 10, 13, 10, 30)),
        nan: Number.NaN,
        infinity: Infinity,
        missing: undefined,
        callback: () => 1,
        token: Symbol('s'),
        list: [undefined, () => 1, 1],
        loop: undefined,
      }
      value.loop = value

      const text = getJsonTreeViewCopyText(nodeOf(value, 'object', { count: 6 }))

      expect(text).toBe(`{
  "big": ${BIG_NUMBER},
  "date": "${A_DATE_TEXT}",
  "nan": null,
  "infinity": null,
  "list": [
    null,
    null,
    1
  ],
  "loop": "[Circular]"
}`)
    })

    it('writes a shared object in full both times and only an ancestor as [Circular]', () => {
      const shared = { n: 1 }
      const loop: Record<string, unknown> = { name: 'loop' }
      loop.self = loop

      const text = getJsonTreeViewCopyText(nodeOf({ first: shared, second: shared, loop }))

      expect(JSON.parse(text)).toEqual({
        first: { n: 1 },
        second: { n: 1 },
        loop: { name: 'loop', self: '[Circular]' },
      })
    })

    it('writes the array of its slice for a range', () => {
      const slice = [100, 101, 102]

      expect(
        getJsonTreeViewCopyText(nodeOf(slice, 'range', { range: { start: 100, end: 102 } })),
      ).toBe(jsonOf(slice))
    })

    it('uses 2 spaces of indent', () => {
      expect(getJsonTreeViewCopyText(nodeOf({ a: [1] }))).toBe('{\n  "a": [\n    1\n  ]\n}')
    })

    it('never throws for a value JSON.stringify cannot write', () => {
      const value: Record<string, unknown> = { big: BIG_NUMBER }
      value.self = value

      expect(() => getJsonTreeViewCopyText(nodeOf(value))).not.toThrow()
      expect(() => getJsonTreeViewCopyText(nodeOf(BIG_NUMBER, 'bigint'))).not.toThrow()
    })
  })

  describe('path', () => {
    it.each([
      { name: 'the value itself', path: [], expected: '$' },
      {
        name: 'a name and an index',
        path: ['data', 'items', 0],
        expected: "$['data']['items'][0]",
      },
      { name: 'a name that looks like an index', path: ['0'], expected: "$['0']" },
      { name: 'a name with a quote', path: ["it's"], expected: "$['it\\'s']" },
      { name: 'a name with a backslash', path: ['a\\b'], expected: "$['a\\\\b']" },
      { name: 'a name with a newline', path: ['a\nb'], expected: "$['a\\nb']" },
      {
        name: 'a name with a slash and a tilde',
        path: ['a/b', 'm~n'],
        expected: "$['a/b']['m~n']",
      },
    ])('formats $name as a normalized path', ({ path, expected }) => {
      expect(formatJsonTreeViewPath(path)).toBe(expected)
    })
  })

  describe('direction', () => {
    it('swaps Left and Right in RTL: Left opens, Right closes', async () => {
      await render(<Rtl value={{ tags: ['x'] }} rootProps={{ defaultExpandedDepth: 0 }} />)
      expect(item('/tags')).toHaveAttribute('aria-expanded', 'false')

      await keyDown('ArrowLeft', {}, item('/tags'))
      expect(item('/tags')).toHaveAttribute('aria-expanded', 'true')
      await keyDown('ArrowLeft')
      expect(item('/tags/0')).toHaveFocus()
      await keyDown('ArrowRight')
      expect(item('/tags')).toHaveFocus()
      await keyDown('ArrowRight')

      expect(item('/tags')).toHaveAttribute('aria-expanded', 'false')
    })

    it('keeps a key in an Arabic script in a bdi', async () => {
      await render(<Rtl value={{ [ARABIC_KEY]: 'Ada' }} />)

      expect(keyPart(`/${ARABIC_KEY}`)!.tagName).toBe('BDI')
      expect(textOf(keyPart(`/${ARABIC_KEY}`))).toBe(ARABIC_KEY)
      expect(valuePart(`/${ARABIC_KEY}`)!.tagName).toBe('BDI')
    })
  })

  describe('warnings', () => {
    useWarningClock()

    it.skipIf(!isJSDOM)('warns once for a Root without a children function', async () => {
      await expect(async () => {
        await render(<JsonTreeView.Root value={PERSON} aria-label="Person" />)
        await flushWarnings()
      }).toWarnDev(NO_CHILDREN)

      await expect(async () => {
        await tick(1000)
      }).not.toWarnDev()
    })

    it.skipIf(!isJSDOM)('warns for an Item without a node', async () => {
      await expect(async () => {
        await render(
          <JsonTreeView.Root value={PERSON} aria-label="Person">
            {() => (
              <JsonTreeView.Item>
                <JsonTreeView.ItemContent>row</JsonTreeView.ItemContent>
              </JsonTreeView.Item>
            )}
          </JsonTreeView.Root>,
        )
        await flushWarnings()
      }).toWarnDev(NO_NODE)
    })

    it.skipIf(!isJSDOM)(
      'warns once per Root for functions and symbols, naming the first path',
      async () => {
        const value = { first: () => 1, second: Symbol('s'), third: () => 2 }

        await expect(async () => {
          await render(<Viewer value={value} />)
          await flushWarnings()
        }).toWarnDev(FUNCTION_LEFT_OUT)

        await expect(async () => {
          await tick(1000)
        }).not.toWarnDev()
      },
    )

    describe.skipIf(!isJSDOM)('objects that are not JSON', () => {
      it.each([
        { name: 'a Map', make: () => new Map([['k', 1]]), kind: 'Map', text: '{}' },
        { name: 'a Set', make: () => new Set([1]), kind: 'Set', text: '{}' },
        { name: 'a typed array', make: () => new Uint8Array(2), kind: '', text: null },
        { name: 'a DOM node', make: () => document.createElement('div'), kind: '', text: null },
      ])('warns for $name, which shows without its entries', async ({ make, kind, text }) => {
        const warning = kind ? new RegExp(`received a ${kind} at`) : PLAIN_OBJECT
        await expect(async () => {
          await render(<Viewer value={{ held: make() }} />)
          await flushWarnings()
        }).toWarnDev([warning])

        expect(item('/held')).toHaveAttribute('data-type', 'object')
        if (text !== null) {
          expect(textOf(valuePart('/held'))).toBe(text)
        }
      })

      it('names Object.fromEntries for a Map and Array.from for a Set', async () => {
        await expect(async () => {
          await render(<Viewer value={{ held: new Map() }} />)
          await flushWarnings()
        }).toWarnDev(/Object\.fromEntries/)
        await expect(async () => {
          await render(<Viewer value={{ held: new Set() }} suffix="-2" />)
          await flushWarnings()
        }).toWarnDev(/Array\.from/)
      })
    })

    it.skipIf(!isJSDOM)('warns for a tree without an accessible name', async () => {
      await expect(async () => {
        await render(<Viewer label={null} />)
        await flushWarnings()
      }).toWarnDev('Tree')
    })

    it.skipIf(!isJSDOM)(
      'warns nothing for the value, types, cycles, keys, ranges and a primitive',
      async () => {
        await expect(async () => {
          await render(<Basic />)
          await render(<Types />)
          await render(<Cycle />)
          await render(<Keys />)
          await render(<LongArray />)
          await render(<Primitive />)
          await flushWarnings()
        }).not.toWarnDev()
      },
    )
  })

  describe('several roots', () => {
    it('gives each Root its own status, descriptions and ids', async () => {
      await render(<Two />)

      expect(status()).not.toBe(status('-2'))
      expect(descriptions()).not.toBe(descriptions('-2'))
      const ids = Array.from(document.querySelectorAll('[id]')).map((element) => element.id)
      expect(new Set(ids).size).toBe(ids.length)
    })

    it('points each Item at the descriptions of its own Root', async () => {
      await render(<Two />)

      for (const suffix of ['', '-2']) {
        for (const element of treeItems(suffix)) {
          const target = document.getElementById(element.getAttribute('aria-describedby')!)
          expect(descriptions(suffix).contains(target)).toBe(true)
          expect(descriptions(suffix === '' ? '-2' : '').contains(target)).toBe(false)
        }
      }
    })

    it('opens and copies in one Root without touching the other', async () => {
      const onItemCopy = vi.fn()
      await render(<Two first={{ defaultExpandedDepth: 0 }} second={{ onItemCopy }} />)
      const clipboard = stubClipboard()

      await keyDown('ArrowRight', {}, item('/tags'))
      await keyDown('c', COPY, item('/name', '-2'))
      await settle()

      expect(item('/tags')).toHaveAttribute('aria-expanded', 'true')
      expect(item('/address')).toHaveAttribute('aria-expanded', 'false')
      expect(item('/tags', '-2')).toHaveAttribute('aria-expanded', 'true')
      expect(clipboard.writeText).toHaveBeenCalledTimes(1)
      expect(onItemCopy).toHaveBeenCalledTimes(1)
      await waitFor(() => {
        expect(announced('-2')).toBe('Copied')
      })
      expect(announced()).toBe('')
    })
  })

  describe('unmount', () => {
    describe('with fake timers', () => {
      useWarningClock()

      it('fires nothing after unmount in the middle of a search announcement', async () => {
        const app = remote<{ setQuery(query: string): void }>()
        const onMatchCountChange = vi.fn()
        const { unmount } = await render(<Search app={app} rootProps={{ onMatchCountChange }} />)
        await act(async () => {
          app.current!.setQuery('lon')
        })
        const region = status()
        const calls = onMatchCountChange.mock.calls.length
        unmount()

        await expect(async () => {
          await expect(async () => {
            await tick(1000)
          }).not.toErrorDev()
        }).not.toWarnDev()

        expect(onMatchCountChange.mock.calls.length).toBe(calls)
        expect(region.textContent).toBe('')
      })
    })

    it('leaves the other Root working after one is removed', async () => {
      const { rerender } = await render(<Two />)
      const clipboard = stubClipboard()

      await rerender(
        <div>
          <Viewer label="Second" suffix="-2" />
        </div>,
      )
      await keyDown('c', COPY, item('/name', '-2'))
      await settle()

      expect(screen.queryByTestId('root')).toBe(null)
      expect(clipboard.writeText).toHaveBeenCalledWith('Ada')
    })

    it('copies nothing after unmount', async () => {
      const { unmount } = await render(<Basic />)
      const clipboard = stubClipboard()
      await focus(item('/name'))
      unmount()

      fireEvent.keyDown(document.body, { key: 'c', ...COPY })
      await settle()

      expect(clipboard.writeText).not.toHaveBeenCalled()
    })

    it('works when remounted', async () => {
      const first = await render(<Basic />)
      first.unmount()
      await render(<Basic />)
      const clipboard = stubClipboard()

      await keyDown('c', COPY, item('/name'))
      await settle()

      expect(clipboard.writeText).toHaveBeenCalledWith('Ada')
    })
  })

  describe('server and hydration', () => {
    it('renders the tree, the names, the descriptions and the empty status from the value', async () => {
      const { container } = await renderToString(<Server />)

      const serverTree = container.querySelector('[role="tree"]') as HTMLElement
      expect(serverTree).toHaveAttribute('aria-label', 'Person')
      expect(serverTree).toHaveAttribute('aria-keyshortcuts', 'Control+C Meta+C')
      const rows = snapshot(container).rows
      expect(rows).toHaveLength(PERSON_OPEN_IDS.length)
      expect(rows[1]).toBe('1|2|6||number|age: 36|number')
      expect(rows[2]).toBe('1|3|6|true|array|tags: […] 2 items|array')
      expect(rows[8]).toBe('1|6|6||null|spouse: null|null')
      expect(container.querySelector('[role="status"]')!.textContent).toBe('')
      const hidden = serverTree.parentElement!.querySelector('[hidden]') as HTMLElement
      expect(hidden.querySelectorAll('span')).toHaveLength(11)
    })

    it('renders what the client’s first render renders', async () => {
      const server = await renderToString(<Server />)
      const serverSnapshot = snapshot(server.container)
      const client = await render(<Server />)

      expect(snapshot(client.container)).toEqual(serverSnapshot)
    })

    it('renders ranges on the server', async () => {
      const { container } = await renderToString(<LongArray />)

      expect(snapshot(container).rows).toEqual([
        '1|1|3|false|range|[0…99] 100 items|range',
        '1|2|3|false|range|[100…199] 100 items|range',
        '1|3|3|false|range|[200…249] 50 items|range',
      ])
    })

    it('hydrates without a mismatch and then works', async () => {
      const { hydrate } = await renderToString(<Server />)

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()
      await settle()
      await keyDown('ArrowLeft', {}, item('/tags'))

      expect(item('/tags')).toHaveAttribute('aria-expanded', 'false')
      expect(screen.getByRole('tree', { name: 'Person' })).toBe(tree())
      // The harness removes the server container outside act, and Chromium blurs a removed focused element.
      await act(() => (document.activeElement as HTMLElement | null)?.blur())
    })
  })
})

describe.skipIf(!ported || isJSDOM)('<JsonTreeView /> in a layout', () => {
  const { render } = createRenderer()
  useFixtureStyles()

  describe('virtualized', () => {
    it('renders a flat tree: no group, and level, position and size on every row', async () => {
      await render(<Virtual value={PERSON} />)

      expect(screen.queryAllByRole('group')).toHaveLength(0)
      expect(visible()).toEqual(PERSON_OPEN_IDS)
      for (const element of treeItems()) {
        expect(element).toHaveAttribute('aria-level')
        expect(element).toHaveAttribute('aria-posinset')
        expect(element).toHaveAttribute('aria-setsize')
      }
      expect(item('/tags/1')).toHaveAttribute('aria-level', '2')
      expect(item('/tags/1')).toHaveAttribute('aria-posinset', '2')
      expect(item('/tags/1')).toHaveAttribute('aria-setsize', '2')
      expect(item('/spouse')).toHaveAttribute('aria-posinset', '6')
      expect(item('/spouse')).toHaveAttribute('aria-setsize', '6')
    })

    it('gives the rows the same names and descriptions as the nested shape', async () => {
      const nested = await render(<Basic />)
      const expected = readRows()
      nested.unmount()

      await render(<Virtual value={PERSON} />)

      expect(readRows()).toEqual(expected)
    })

    it('renders the rows in the window only', async () => {
      await render(<Virtual rows={600} rootProps={{ rangeThreshold: Infinity }} />)

      expect(visible().length).toBeGreaterThan(0)
      expect(visible().length).toBeLessThan(600)
      expect(item('/0')).toHaveAttribute('aria-setsize', '600')
    })

    it('scrolls the last row into view with End', async () => {
      const { user } = await render(<Virtual rows={60} rootProps={{ defaultExpandedDepth: 0 }} />)
      await user.tab()
      expect(item('/0')).toHaveFocus()
      expect(queryItem('/59')).toBe(null)

      await user.keyboard('{End}')

      await waitFor(() => {
        expect(item('/59')).toHaveFocus()
      })
      expect(tree().scrollTop).toBeGreaterThan(0)
      const box = tree().getBoundingClientRect()
      const row = item('/59').getBoundingClientRect()
      expect(row.bottom).toBeLessThanOrEqual(box.bottom + 1)
      expect(row.top).toBeGreaterThanOrEqual(box.top - 1)
    })

    it('reports the row End moves to with onItemHighlighted while it is not mounted', async () => {
      const onItemHighlighted = vi.fn()
      const { user } = await render(
        <Virtual rows={60} rootProps={{ defaultExpandedDepth: 0, onItemHighlighted }} />,
      )
      await user.tab()
      expect(queryItem('/59')).toBe(null)
      expect(onItemHighlighted).not.toHaveBeenCalled()

      await user.keyboard('{End}')

      expect(onItemHighlighted).toHaveBeenCalledTimes(1)
      expect(onItemHighlighted.mock.calls[0][0]).toBe('/59')
      expect(onItemHighlighted.mock.calls[0][1]).toMatchObject({ index: 59 })
    })

    it('copies from a virtualized row', async () => {
      await render(<Virtual value={PERSON} />)
      const clipboard = stubClipboard()

      await keyDown('c', COPY, item('/address'))
      await settle()

      expect(clipboard.writeText).toHaveBeenCalledWith(jsonOf({ city: 'London' }))
    })
  })
})
