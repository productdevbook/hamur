/**
 * Memory (#271) for Spotlight: a closed palette must not stay reachable from the Root that stays
 * mounted, and nothing may stay reachable or attached after the Root unmounts. The command
 * instance mounts with the Popup, so its Input, List, Items and the Popup's own refs are the
 * elements to release. Collection is observed with `WeakRef` and a forced V8 collection, so this
 * file runs in jsdom (Node) only.
 */
import { flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { setFlagsFromString } from 'node:v8'
import { runInNewContext } from 'node:vm'
import { Spotlight } from '../src/spotlight'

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

/** jsdom's selector engine caches what its last queries saw: move those caches off the elements under test. */
function resetSelectorEngine() {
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

async function collect(refs: WeakRef<object>[]) {
  resetSelectorEngine()
  for (let i = 0; i < 10 && refs.some((ref) => ref.deref() !== undefined); i++) {
    await new Promise((resolve) => setTimeout(resolve, 0))
    gc()
  }
  return refs.filter((ref) => ref.deref() !== undefined).length
}

function Fixture() {
  return (
    <Spotlight.Root items={ITEMS}>
      <Spotlight.Trigger data-testid="trigger">Open</Spotlight.Trigger>
      <Spotlight.Portal>
        <Spotlight.Popup data-testid="popup">
          <Spotlight.Title>Commands</Spotlight.Title>
          <Spotlight.Input data-testid="input" aria-label="Search" />
          <Spotlight.Empty>None</Spotlight.Empty>
          <Spotlight.Status>Results</Spotlight.Status>
          <Spotlight.List>
            {(item: string) => <Spotlight.Item value={item}>{item}</Spotlight.Item>}
          </Spotlight.List>
          <Spotlight.Close>Close</Spotlight.Close>
        </Spotlight.Popup>
      </Spotlight.Portal>
    </Spotlight.Root>
  )
}

const all = () => Array.from(document.body.getElementsByTagName('*')) as HTMLElement[]
const byId = (id: string) => all().find((element) => element.dataset.testid === id) ?? null

async function openAndClose() {
  await userEvent.click(byId('trigger')!)
  await settle()
  const popup = byId('popup')!
  const inner = all().filter((element) => popup.contains(element))
  const count = inner.filter((element) => element.getAttribute('role') === 'option').length
  await userEvent.keyboard('{ArrowDown}')
  await settle()
  const refs = [popup, ...inner].map((element) => new WeakRef(element))
  inner.length = 0
  await userEvent.keyboard('{Escape}')
  await settle()
  expect(byId('popup')).toBe(null)
  return { refs, count }
}

describe('Solid Spotlight memory', () => {
  it('releases the closed popup and its parts while the root stays mounted', async () => {
    render(() => <Fixture />)
    const first = await openAndClose()
    const second = await openAndClose()
    expect([first.count, second.count]).toEqual([ITEMS.length, ITEMS.length])
    expect(await collect([...first.refs, ...second.refs])).toBe(0)
  })

  it('leaves nothing reachable or attached after unmount', async () => {
    const { container, unmount } = render(() => <Fixture />)
    const { refs } = await openAndClose()
    refs.push(new WeakRef(byId('trigger')!))
    unmount()
    await settle()
    expect(container.childNodes).toHaveLength(0)
    expect(Array.from(document.body.children)).toEqual([container])
    expect(await collect(refs)).toBe(0)
  })
})
