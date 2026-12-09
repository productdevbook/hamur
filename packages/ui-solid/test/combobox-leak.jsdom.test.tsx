/**
 * Memory (#271): a closed Combobox or Autocomplete popup must not stay reachable from the root
 * that stays mounted, and nothing may stay reachable or attached after the root unmounts. Solid
 * does not call a ref with `null` when its element goes, so every element a part hands to the
 * root's store or context has to be released by the part's own cleanup; and a store signal that a
 * popup part created first must not record that part as its owner.
 *
 * Collection is observed with `WeakRef` and a forced V8 collection, so this file runs in jsdom
 * (Node) only.
 */
import { flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { setFlagsFromString } from 'node:v8'
import { runInNewContext } from 'node:vm'
import { Autocomplete } from '../src/autocomplete'
import { Combobox } from '../src/combobox'

setFlagsFromString('--expose-gc')
const gc = runInNewContext('gc') as () => void

const ITEMS = ['apple', 'banana', 'cherry']

async function settle() {
  flush()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 30))
  flush()
}

let queries = 0

/**
 * jsdom's selector engine caches what its last queries saw: the node its tree walker stopped on,
 * the context of the last query, and per selector the context and results of its last run. Those
 * are jsdom's, not the component's: a new selector, and each selector the parts run from an
 * element, run again from the document, move them off the elements under test.
 */
function resetSelectorEngine() {
  // It also keeps the last focus event, key or pointer event and `:focus-visible` match: give it
  // ones on an element of the test's own.
  const placeholder = document.createElement('input')
  document.body.append(placeholder)
  placeholder.focus()
  placeholder.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
  placeholder.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
  placeholder.matches(':focus-visible')
  placeholder.remove()
  queries += 1
  for (const selector of [`[data-no-match="${queries}"]`, '[data-base-ui-portal]', '[aria-live]']) {
    document.querySelector(selector)
    document.querySelectorAll(selector)
  }
}

/** Collects until the targets are gone or a few rounds have passed; WeakRefs clear between tasks. */
async function collect(refs: WeakRef<object>[]) {
  resetSelectorEngine()
  for (let i = 0; i < 10 && refs.some((ref) => ref.deref() !== undefined); i++) {
    await new Promise((resolve) => setTimeout(resolve, 0))
    gc()
  }
  return refs.filter((ref) => ref.deref() !== undefined).length
}

function ComboboxFixture() {
  return (
    <Combobox.Root items={ITEMS}>
      <Combobox.Input data-testid="input" />
      <Combobox.Trigger data-testid="trigger">Open</Combobox.Trigger>
      <Combobox.Portal>
        <Combobox.Positioner>
          <Combobox.Popup data-testid="popup">
            <Combobox.Empty>None</Combobox.Empty>
            <Combobox.List>
              {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}

function AutocompleteFixture() {
  return (
    <Autocomplete.Root items={ITEMS}>
      <Autocomplete.Input data-testid="input" />
      <Autocomplete.Trigger data-testid="trigger">Open</Autocomplete.Trigger>
      <Autocomplete.Portal>
        <Autocomplete.Positioner>
          <Autocomplete.Popup data-testid="popup">
            <Autocomplete.Empty>None</Autocomplete.Empty>
            <Autocomplete.List>
              {(item: string) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  )
}

// Found without the selector engine, whose caches would keep what a query returned.
const all = () => Array.from(document.body.getElementsByTagName('*')) as HTMLElement[]
const byId = (id: string) => all().find((element) => element.dataset.testid === id) ?? null

/** Opens with the trigger, highlights an item and closes with Escape. */
async function openAndClose() {
  await userEvent.click(byId('trigger')!)
  await settle()
  const popup = byId('popup')!
  const options = all().filter((element) => element.getAttribute('role') === 'option')
  const count = options.length
  await userEvent.keyboard('{ArrowDown}')
  await settle()
  const refs = [popup, ...options].map((element) => new WeakRef(element))
  options.length = 0
  await userEvent.keyboard('{Escape}')
  await settle()
  expect(byId('popup')).toBe(null)
  return { refs, count }
}

describe.each([
  { name: 'Combobox', Fixture: ComboboxFixture },
  { name: 'Autocomplete', Fixture: AutocompleteFixture },
])('Solid $name memory', ({ Fixture }) => {
  it('releases the closed popup while the root stays mounted', async () => {
    render(() => <Fixture />)
    const first = await openAndClose()
    // A second cycle: the root's store must not keep the first popup either.
    const second = await openAndClose()
    expect([first.count, second.count]).toEqual([ITEMS.length, ITEMS.length])

    expect(await collect([...first.refs, ...second.refs])).toBe(0)
  })

  it('leaves nothing reachable or attached after unmount', async () => {
    const { container, unmount } = render(() => <Fixture />)
    const { refs, count } = await openAndClose()
    expect(count).toBe(ITEMS.length)
    refs.push(new WeakRef(byId('input')!), new WeakRef(byId('trigger')!))

    unmount()
    await settle()

    // Only the testing library's emptied container is left.
    expect(container.childNodes).toHaveLength(0)
    expect(Array.from(document.body.children)).toEqual([container])
    expect(await collect(refs)).toBe(0)
  })
})
