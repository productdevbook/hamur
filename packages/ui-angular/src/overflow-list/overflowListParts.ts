import {
  ElementRef,
  afterEveryRender,
  computed,
  effect,
  inject,
  numberAttribute,
  untracked,
} from '@angular/core'
import type { OverflowListHiddenItem } from '@hamur/ui-core'
import { getOverflowListPrehydrationScript } from '@hamur/ui-dom'
import { getOverflowListHiddenItems, overflowListPrimitive } from '@hamur/ui-dom/overflow-list'
import type { OverflowListApi, OverflowListView } from '@hamur/ui-dom/overflow-list'
import { injectCSP } from '../internals/csp'
import { appendNodes } from '../internals/dom'
import { injectModel } from '../internals/instanceModel'
import { createPrehydrationScript } from '../internals/prehydration'
import { injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { injectSsrState } from '../internals/ssr'

interface Owner {
  [member: string]: any
}
export const toOrientation = (value: 'horizontal' | 'vertical' | undefined) => value ?? 'horizontal'
export const toCollapseFrom = (value: 'start' | 'end' | undefined) => value ?? 'end'
export const toOptionalNumber = (value: unknown) =>
  value == null ? undefined : numberAttribute(value)
export const toPriority = (value: unknown) => (value === undefined ? 0 : numberAttribute(value))

const sameHiddenItems = (
  a: readonly OverflowListHiddenItem[],
  b: readonly OverflowListHiddenItem[],
) =>
  a.length === b.length &&
  a.every((entry, index) => entry.index === b[index]!.index && entry.value === b[index]!.value)

const scripts = new WeakMap<HTMLElement, () => void>()

/**
 * The Root's side the primitive leaves to the renderer: the layout is checked after every render,
 * the callback is the `onHiddenItemsChange` input, and the prehydration script is the last child.
 */
export function injectOverflowListRoot(owner: Owner): PartHooks {
  const root = injectRoot(overflowListPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const ssr = injectSsrState()
  const csp = injectCSP()
  const api = () => instanceOf(root).api as unknown as OverflowListApi

  if (!ssr.server) {
    afterEveryRender({ read: () => api().afterRender() })
  }

  scripts.set(host, () => {
    if (!untracked(owner.renderBeforeHydration)) return
    if (ssr.server) {
      const script = getOverflowListPrehydrationScript({
        collapseFrom: untracked(owner.collapseFrom),
        maxVisibleItems: untracked(owner.maxVisibleItems),
      })
      appendNodes(host, createPrehydrationScript(host.ownerDocument, script, untracked(csp).nonce))
      return
    }
    // The render that hydrates keeps the server's script.
    const script = ssr.takeServerScript(host)
    if (script) appendNodes(host, script)
  })

  return {
    root,
    late: true,
    options: () => ({ onHiddenItemsChange: owner.onHiddenItemsChange() }),
  }
}

/** The script is the Root's last child: it reads its parent's children. */
export const appendOverflowListScript = (host: HTMLElement) => scripts.get(host)!()

/** The hidden Items in DOM order, for `@for`. */
export function injectHiddenItems() {
  const model = injectModel(injectRoot(overflowListPrimitive), (state, options) =>
    getOverflowListHiddenItems(state as OverflowListView, options),
  )
  return computed<readonly OverflowListHiddenItem[]>(() => model().value, {
    equal: sameHiddenItems,
  })
}

/** `measure()` measures again, as `actionsRef.current.measure()` does. */
export function injectOverflowListActions() {
  const root = injectRoot(overflowListPrimitive)
  return {
    measure: () => (instanceOf(root).api as unknown as OverflowListApi).controller.measure('none'),
  }
}

/**
 * An Item renders its place from the Items rendered before it until the first layout: the parts
 * that read the count (the Indicator, `hiddenItems`) read again once an Item says where it stands.
 */
export function injectOverflowListItem(owner: Owner): PartHooks {
  const root = injectRoot(overflowListPrimitive)
  const key = {}
  const hidden = computed(() => owner.state().hidden as boolean)
  effect(() => {
    hidden()
    untracked(() => {
      if (!(instanceOf(root).state as unknown as OverflowListView).snapshot?.committed) {
        root.revision.update((count) => count + 1)
      }
    })
  })
  return { root, props: () => ({ key }) }
}
