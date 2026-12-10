import { ElementRef, effect, inject, untracked } from '@angular/core'
import { emojiPickerPrimitive } from '@hamur/ui-dom/emoji-picker'
import { injectDirection } from '../internals/direction'
import { newKey } from '../internals/ids'
import { injectOptimistic } from '../internals/optimistic'
import { injectRoot } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { injectSlotElement } from '../internals/slotElement'
import { injectNaming } from '../internals/tagParts'
import { placeAfter } from '../tree/hiddenInputs'

interface Owner {
  [member: string]: any
}

/**
 * The Root's side the primitive leaves to the renderer: the direction, the callbacks that are
 * inputs or outputs and the status region as its next sibling.
 */
export function injectEmojiPickerRoot(owner: Owner): PartHooks {
  const root = injectRoot(emojiPickerPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const direction = injectDirection()
  const value = injectOptimistic(root, owner, 'value')
  const search = injectOptimistic(root, owner, 'search', 'value')
  const skinTone = injectOptimistic(root, owner, 'skinTone', 'value')
  const status = injectSlotElement(root, 'status', 'div')
  effect(() => untracked(() => placeAfter(host, status.element)))
  return {
    root,
    late: true,
    options: () => ({
      ...value(),
      ...search(),
      ...skinTone(),
      direction: direction(),
      filter: owner.filter(),
      onEmojiSelect: (emoji: unknown, details: unknown) =>
        owner.emojiSelect.emit({ emoji, details }),
    }),
  }
}

/** A part the author names with `aria-label` or `aria-labelledby`. */
export function injectEmojiPickerNamed(_owner?: object): PartHooks {
  const root = injectRoot(emojiPickerPrimitive)
  const naming = injectNaming(inject<ElementRef<HTMLElement>>(ElementRef).nativeElement)
  return { root, props: naming }
}

/** A part with its own key, named by the author. */
export function injectEmojiPickerKeyed(_owner?: object): PartHooks {
  const root = injectRoot(emojiPickerPrimitive)
  const key = newKey()
  const naming = injectNaming(inject<ElementRef<HTMLElement>>(ElementRef).nativeElement)
  return { root, props: (authored) => ({ ...naming(authored), key }) }
}

export function injectEmojiPickerGroup(owner: Owner): PartHooks {
  const root = injectRoot(emojiPickerPrimitive)
  const key = newKey()
  return { root, props: () => ({ key, group: owner.group() }) }
}

export function injectEmojiPickerRow(owner: Owner): PartHooks {
  const root = injectRoot(emojiPickerPrimitive)
  const key = newKey()
  return { root, props: () => ({ key, row: owner.row() }) }
}

export function injectEmojiPickerItem(owner: Owner): PartHooks {
  const root = injectRoot(emojiPickerPrimitive)
  const key = newKey()
  return { root, props: () => ({ key, cell: owner.cell() }) }
}
