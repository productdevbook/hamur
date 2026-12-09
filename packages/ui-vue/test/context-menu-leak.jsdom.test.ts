/**
 * Memory (#271): a ContextMenu that opens and closes again and again must not keep the popups of
 * earlier cycles. The popup creates the store's hover intent (a context menu has no hover
 * trigger), and the intent lives as long as the store: nothing it holds may come from the popup.
 *
 * Collection is observed with `WeakRef` and a forced V8 collection, so this file runs in jsdom
 * (Node) only.
 */
import { createApp, h, nextTick } from 'vue'
import { describe, expect, it } from 'vitest'
import { setFlagsFromString } from 'node:v8'
import { runInNewContext } from 'node:vm'
import { ContextMenu } from '../src/context-menu'

setFlagsFromString('--expose-gc')
const gc = runInNewContext('gc') as () => void

async function settle() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 30))
  await nextTick()
}

let queries = 0

/**
 * jsdom's selector engine and event state keep what they last saw (the node a tree walker stopped
 * on, the last focus or key event). Those are jsdom's, so they are moved to elements of the test.
 */
function resetJsdomCaches() {
  const placeholder = document.createElement('input')
  document.body.append(placeholder)
  placeholder.focus()
  placeholder.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
  placeholder.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
  placeholder.matches(':focus-visible')
  placeholder.remove()
  queries += 1
  for (const selector of [`[data-no-match="${queries}"]`, '[data-base-ui-portal]', '[role=menu]']) {
    document.querySelector(selector)
    document.querySelectorAll(selector)
  }
}

async function collect(refs: WeakRef<object>[]) {
  resetJsdomCaches()
  for (let i = 0; i < 10 && refs.some((ref) => ref.deref() !== undefined); i++) {
    await new Promise((resolve) => setTimeout(resolve, 0))
    gc()
  }
  return refs.filter((ref) => ref.deref() !== undefined).length
}

// Found without the selector engine, whose caches would keep what a query returned.
const all = () => Array.from(document.body.getElementsByTagName('*')) as HTMLElement[]
const byRole = (role: string) => all().filter((element) => element.getAttribute('role') === role)

describe('Vue ContextMenu memory', () => {
  it('releases the popups of earlier cycles while the root stays mounted', async () => {
    const container = document.body.appendChild(document.createElement('div'))
    const app = createApp(() =>
      h(ContextMenu.Root, null, () => [
        h(ContextMenu.Trigger, { 'data-testid': 'area' }, () => 'Area'),
        h(ContextMenu.Portal, null, () =>
          h(ContextMenu.Positioner, null, () =>
            h(ContextMenu.Popup, null, () =>
              ['a', 'b', 'c'].map((item) => h(ContextMenu.Item, { key: item }, () => item)),
            ),
          ),
        ),
      ]),
    )
    app.mount(container)
    await settle()
    const area = all().find((element) => element.dataset.testid === 'area')!

    const cycles: WeakRef<HTMLElement>[][] = []
    for (let i = 0; i < 3; i++) {
      area.dispatchEvent(
        new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 5, clientY: 5 }),
      )
      await settle()
      const popup = byRole('menu')
      const items = byRole('menuitem')
      expect([popup.length, items.length]).toEqual([1, 3])
      cycles.push([...popup, ...items].map((element) => new WeakRef(element)))
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      )
      await settle()
      expect(byRole('menu')).toHaveLength(0)
    }

    // The last closed popup may stay (Menu keeps it too); the two before it must be released.
    expect(await collect([...cycles[0], ...cycles[1]])).toBe(0)

    app.unmount()
    container.remove()
  })
})
