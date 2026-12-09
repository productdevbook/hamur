import { ElementRef, afterEveryRender, effect, inject, untracked } from '@angular/core'
import { defaultItemEquality } from '@hamur/ui-core'
import { tagGroupPrimitive } from '@hamur/ui-dom/tag-group'
import type { TagGroupApi } from '@hamur/ui-dom/tag-group'
import { injectDirection } from '../internals/direction'
import { injectOptimistic } from '../internals/optimistic'
import { injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { injectSlotElement } from '../internals/slotElement'
import { injectSsrState } from '../internals/ssr'
import { injectNaming, injectTag, injectTagPart, injectTagText } from '../internals/tagParts'
import { placeAfter } from '../tree/hiddenInputs'

interface Owner {
  [member: string]: any
}

export const toItemEquality = (value: unknown) =>
  (value as typeof defaultItemEquality | undefined) ?? defaultItemEquality

/**
 * The Root's side the primitive leaves to the renderer: the direction, the callbacks that are
 * inputs, the status region as its next sibling and the order of the tags after each render. It
 * binds after the tags inside it.
 */
export function injectTagGroupRoot(owner: Owner): PartHooks {
  const root = injectRoot(tagGroupPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const direction = injectDirection()
  const optimistic = injectOptimistic(root, owner, 'value')
  const naming = injectNaming(host)
  const status = injectSlotElement(root, 'status', 'div')
  effect(() => untracked(() => placeAfter(host, status.element)))
  if (!injectSsrState().server) {
    afterEveryRender(() =>
      (instanceOf(root).api as unknown as TagGroupApi).runtime.controller.list.syncOrder(),
    )
  }
  return {
    root,
    late: true,
    options: () => ({
      ...optimistic(),
      direction: direction(),
      isItemEqualToValue: owner.isItemEqualToValue(),
      onRemove: owner.onRemove(),
      canMove: owner.canMove(),
      onItemMove: (move: unknown, details: unknown) => owner.itemMove.emit({ move, details }),
    }),
    props: naming,
  }
}

export const injectTagGroupTag = (owner: Owner): PartHooks =>
  injectTag(owner, { disabled: false, removable: true, selectable: true } as const)

export const injectTagGroupTagContent = (_owner: Owner): PartHooks =>
  injectTagPart('TagGroup', 'tagContent')

export const injectTagGroupTagText = (_owner: Owner): PartHooks => injectTagText('TagGroup')

export const injectTagGroupTagRemove = (_owner: Owner): PartHooks =>
  injectTagPart('TagGroup', 'tagRemove')
