/**
 * Memory (#271): a closed ContextMenu popup must not stay reachable from the root that stays
 * mounted. The popup was the first part to ask for the menu's `HoverIntent` (a context menu's
 * trigger has no hover interaction), and the intent kept the function the popup passed it, whose
 * scope held the popup's elements, for as long as the root lived.
 *
 * Collection is observed with `WeakRef` and a forced V8 collection, so this file runs in jsdom
 * (Node) only.
 */
import { Component } from '@angular/core'
import { setFlagsFromString } from 'node:v8'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import { ContextMenu } from '../src/context-menu'
import { Menu } from '../src/menu'
import { fireEvent, isJSDOM, render, waitFor } from './helpers'

let collectGarbage: () => void = () => {}
if (isJSDOM) {
  setFlagsFromString('--expose-gc')
  collectGarbage = runInNewContext('gc') as () => void
}

/**
 * jsdom's selector engine caches what its last queries saw, and it keeps the last focus, key and
 * pointer event: give it ones of the test's own, so only the component can keep the popup.
 */
let queries = 0
function resetJsdomCaches() {
  const placeholder = document.createElement('input')
  document.body.append(placeholder)
  placeholder.focus()
  placeholder.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
  placeholder.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
  placeholder.matches(':focus-visible')
  placeholder.remove()
  queries += 1
  for (const selector of [`[data-no-match="${queries}"]`, '[role="menu"]', '[data-testid]']) {
    document.querySelector(selector)
    document.querySelectorAll(selector)
  }
}

/** Collects until the target is gone or a few rounds have passed; WeakRefs clear between tasks. */
async function isCollected(ref: WeakRef<object>) {
  resetJsdomCaches()
  for (let i = 0; i < 10 && ref.deref() !== undefined; i += 1) {
    await new Promise((resolve) => {
      setTimeout(resolve, 0)
    })
    collectGarbage()
  }
  return ref.deref() === undefined
}

// Found without the selector engine, whose caches would keep what a query returned.
const byTestId = (id: string) =>
  (Array.from(document.body.getElementsByTagName('*')) as HTMLElement[]).find(
    (element) => element.dataset.testid === id,
  ) ?? null

const POPUP = `
  <ng-template hamurMenuPortal>
    <div hamurMenuPositioner>
      <div hamurMenuPopup data-testid="popup">
        @for (item of items; track item) {
          <div hamurMenuItem>{{ item }}</div>
        }
      </div>
    </div>
  </ng-template>
`

@Component({
  selector: 'context-menu-leak',
  imports: [ContextMenu],
  template: `
    <ng-container hamurContextMenuRoot>
      <div hamurContextMenuTrigger data-testid="trigger">Right click here</div>
      ${POPUP}
    </ng-container>
  `,
})
class ContextMenuHost {
  readonly items = ['Copy', 'Paste']
}

@Component({
  selector: 'menu-leak',
  imports: [Menu],
  template: `
    <ng-container hamurMenuRoot>
      <button hamurMenuTrigger data-testid="trigger">Open</button>
      ${POPUP}
    </ng-container>
  `,
})
class MenuHost {
  readonly items = ['Copy', 'Paste']
}

async function openAndClose(open: (trigger: HTMLElement) => unknown) {
  await open(byTestId('trigger')!)
  await waitFor(() => expect(byTestId('popup')).not.toBe(null))
  const popup = new WeakRef(byTestId('popup')!)
  await fireEvent.keyDown(byTestId('popup')!, { key: 'Escape' })
  await waitFor(() => expect(byTestId('popup')).toBe(null))
  return popup
}

describe.skipIf(!isJSDOM)('closed popups are released while the root stays mounted', () => {
  it.each([
    {
      name: 'ContextMenu',
      host: ContextMenuHost,
      open: (trigger: HTMLElement) =>
        fireEvent(trigger, new MouseEvent('contextmenu', { bubbles: true, cancelable: true })),
    },
    {
      name: 'Menu',
      host: MenuHost,
      open: (trigger: HTMLElement) => fireEvent.click(trigger),
    },
  ])('$name releases the popup of the first open', async ({ host, open }) => {
    await render(host)
    const first = await openAndClose(open)
    // The root may hold the last closed popup until the next open; the first must go after it.
    await openAndClose(open)
    await openAndClose(open)
    expect(await isCollected(first)).toBe(true)
  })
})
