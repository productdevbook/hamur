import { ElementRef, effect, inject, untracked } from '@angular/core'
import type { Provider } from '@angular/core'
import {
  inlineCompletionInputPrimitive,
  inlineCompletionKeyHint,
  inlineCompletionPrimitive,
} from '@hamur/ui-dom/inline-completion'
import { joinIds } from '@hamur/ui-dom/primitive/attributes'
import { COMPLETION_ROOT } from '../internals/completionRoot'
import { createBaseUiId } from '../internals/ids'
import { injectModel } from '../internals/instanceModel'
import { useObservedAttribute } from '../internals/labelableHooks'
import { injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { injectSlotElement } from '../internals/slotElement'
import { injectOwnRows, injectTextareaAutosize } from '../textarea-autosize/textareaAutosizeParts'
import { placeAfter } from '../tree/hiddenInputs'

interface Owner {
  [member: string]: any
}

export const provideCompletionRoot: Provider = {
  provide: COMPLETION_ROOT,
  useFactory: () => inject(tokenOf(inlineCompletionPrimitive)),
}

/** The status region is the Root's last child. */
export function injectInlineCompletionRoot(owner: Owner): PartHooks {
  const root = injectRoot(inlineCompletionPrimitive, true)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const status = injectSlotElement(root, 'status', 'span')
  effect(() => {
    const present = status.present()
    untracked(() => {
      if (!present) status.element.remove()
      else if (host.lastChild !== status.element) host.appendChild(status.element)
    })
  })
  return {
    root,
    options: () => ({
      onAccept: owner['onAccept'](),
      onDismiss: owner['onDismiss'](),
    }),
  }
}

/** The author's `aria-labelledby` names it in place of the label. */
export function injectInlineCompletionAccept(_owner: Owner): PartHooks {
  const labelledBy = useObservedAttribute(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
    'aria-labelledby',
  )
  return { props: () => ({ 'aria-labelledby': labelledBy() ?? undefined }) }
}

/** The key description after `host`, and its id while there is one. */
export function injectCompletionKeyHint(completion: Root, host: HTMLElement, after?: () => Node) {
  const id = createBaseUiId()
  const hint = injectSlotElement(completion, 'keyHint', 'span')
  hint.element.id = id
  const text = injectModel(completion, inlineCompletionKeyHint)
  effect(() => {
    const next = text().value
    const present = hint.present()
    untracked(() => {
      if (hint.element.textContent !== next) hint.element.textContent = next
      if (!present) hint.element.remove()
      else placeAfter(host, hint.element, after?.())
    })
  })
  return () => (text().value ? id : undefined)
}

const rowsOf = new WeakMap<object, () => string | null>()

export function injectInlineCompletionInput(owner: Owner): PartHooks {
  const completion = injectRoot(inlineCompletionPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const multiline = host.tagName !== 'INPUT'
  const base: PartHooks = multiline
    ? injectTextareaAutosize(owner, inlineCompletionInputPrimitive)
    : {}
  rowsOf.set(owner, multiline ? injectOwnRows(owner) : () => null)
  const hint = injectCompletionKeyHint(completion, host)
  return {
    ...base,
    options: () => ({ ...base.options?.(), root: instanceOf(completion), multiline }),
    attrs: (own) => {
      const described = own['aria-describedby'] as string | undefined
      const id = hint()
      return {
        ...base.attrs?.(own),
        'aria-describedby': id ? joinIds(id, described) : described,
      }
    },
  }
}

export const injectInlineCompletionRows = (owner: object) => rowsOf.get(owner)!
