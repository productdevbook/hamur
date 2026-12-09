/**
 * Memory (BN-673): a weak table keeps an entry for each element until a full collection and is
 * not shrunk afterwards, so a part that records each item of a popup in one grows the heap on
 * every open. Each table the parts write to must drop an element's entry when its part is
 * destroyed. The tables are counted through the prototype's `set`, `add` and `delete`.
 */
import { Component } from '@angular/core'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Menu } from '../src/menu'
import { fireEvent, render, waitFor } from './helpers'

const live = new Map<object, Set<object>>()
const originals = {
  set: WeakMap.prototype.set,
  add: WeakSet.prototype.add,
  mapDelete: WeakMap.prototype.delete,
  setDelete: WeakSet.prototype.delete,
}

const track = (table: object, key: unknown) => {
  if (typeof key !== 'object' || key === null) return
  let keys = live.get(table)
  if (!keys) live.set(table, (keys = new Set()))
  keys.add(key)
}
const forget = (table: object, key: unknown) => live.get(table)?.delete(key as object)

beforeEach(() => {
  live.clear()
  WeakMap.prototype.set = function (this: WeakMap<object, unknown>, key, value) {
    track(this, key)
    return originals.set.call(this, key, value)
  }
  WeakSet.prototype.add = function (this: WeakSet<object>, key) {
    track(this, key)
    return originals.add.call(this, key)
  }
  WeakMap.prototype.delete = function (this: WeakMap<object, unknown>, key) {
    forget(this, key)
    return originals.mapDelete.call(this, key)
  }
  WeakSet.prototype.delete = function (this: WeakSet<object>, key) {
    forget(this, key)
    return originals.setDelete.call(this, key)
  }
})

afterEach(() => {
  WeakMap.prototype.set = originals.set
  WeakSet.prototype.add = originals.add
  WeakMap.prototype.delete = originals.mapDelete
  WeakSet.prototype.delete = originals.setDelete
})

const isPartNode = (key: object) =>
  key instanceof Comment || (key instanceof Element && key.getAttribute('role') === 'menuitem')

const detachedPartNodes = () => {
  let count = 0
  for (const keys of live.values()) {
    for (const key of keys) if (isPartNode(key) && !(key as Node).isConnected) count += 1
  }
  return count
}

@Component({
  selector: 'menu-weak-tables',
  imports: [Menu],
  template: `
    <ng-container hamurMenuRoot>
      <button hamurMenuTrigger data-testid="trigger">Open</button>
      <ng-template hamurMenuPortal>
        <div hamurMenuPositioner>
          <div hamurMenuPopup data-testid="popup">
            @for (item of items; track item) {
              <div hamurMenuItem>{{ item }}</div>
            }
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
class MenuHost {
  readonly items = Array.from({ length: 20 }, (_, index) => `Item ${index}`)
}

describe('weak tables of an opened and closed menu', () => {
  it('hold no entry for the items and placeholders of a closed popup', async () => {
    const view = await render(MenuHost)
    const trigger = () => view.container.querySelector<HTMLElement>('[data-testid="trigger"]')!
    const popup = () => document.querySelector('[data-testid="popup"]')
    for (let cycle = 0; cycle < 3; cycle += 1) {
      await fireEvent.click(trigger())
      await waitFor(() => expect(popup()).not.toBe(null))
      expect(document.querySelectorAll('[role="menuitem"]')).toHaveLength(20)
      await fireEvent.keyDown(popup()!, { key: 'Escape' })
      await waitFor(() => expect(popup()).toBe(null))
    }
    expect(detachedPartNodes()).toBe(0)
  })
})
