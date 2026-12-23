import { ElementRef, effect, inject, untracked } from '@angular/core'
import {
  promptInputInputPrimitive,
  promptInputKeyHint,
  promptInputPrimitive,
} from '@hamur/ui-dom/prompt-input'
import { joinIds } from '@hamur/ui-dom/primitive/attributes'
import { createBaseUiId } from '../internals/ids'
import { COMPLETION_ROOT } from '../internals/completionRoot'
import { injectCompletionKeyHint } from '../inline-completion/inlineCompletionParts'
import { injectModel } from '../internals/instanceModel'
import { useObservedAttribute } from '../internals/labelableHooks'
import { dropAuthoredAttributes } from '../internals/ownAttributes'
import { injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { injectSlotElement } from '../internals/slotElement'
import { injectTextareaAutosize } from '../textarea-autosize/textareaAutosizeParts'
import { placeAfter } from '../tree/hiddenInputs'

interface Owner {
  [member: string]: any
}

/**
 * `onSubmit` and `onStop` are function inputs, not outputs: a form's own `submit` event has the
 * first name, and whether the app gave `onStop` decides whether a controlled reply can be stopped,
 * which an always-subscribed output cannot say. The status region is the Root's last child.
 */
export function injectPromptInputRoot(owner: Owner): PartHooks {
  const root = injectRoot(promptInputPrimitive, true)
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
      onSubmit: owner['onSubmit'](),
      onStop: owner['onStop'](),
    }),
  }
}

/** The type follows what a press does; the author's `aria-labelledby` names it in place of the label. */
export function injectPromptInputSubmit(_owner: Owner): PartHooks {
  dropAuthoredAttributes('type')
  const labelledBy = useObservedAttribute(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
    'aria-labelledby',
  )
  return { props: () => ({ 'aria-labelledby': labelledBy() ?? undefined }) }
}

/**
 * Textarea Autosize's hooks, linked to the Root, and described by the key description, rendered
 * as its next sibling while there is one.
 */
export function injectPromptInputInput(owner: Owner): PartHooks {
  const prompt = injectRoot(promptInputPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const base = injectTextareaAutosize(owner, promptInputInputPrimitive)
  const hintId = createBaseUiId()
  const hint = injectSlotElement(prompt, 'keyHint', 'span')
  hint.element.id = hintId
  const text = injectModel(prompt, promptInputKeyHint)
  const completion = inject(COMPLETION_ROOT, { optional: true })
  const completionHint = completion
    ? injectCompletionKeyHint(completion, host, () =>
        hint.element.parentNode ? hint.element : host,
      )
    : undefined
  effect(() => {
    const next = text().value
    const present = hint.present()
    untracked(() => {
      if (hint.element.textContent !== next) hint.element.textContent = next
      if (!present) hint.element.remove()
      else placeAfter(host, hint.element)
    })
  })
  return {
    ...base,
    options: () => ({
      ...base.options?.(),
      root: instanceOf(prompt),
      completion: completion ? instanceOf(completion) : undefined,
    }),
    attrs: (own) => {
      let described = own['aria-describedby'] as string | undefined
      const completionId = completionHint?.()
      if (completionId) described = joinIds(completionId, described)
      return {
        ...base.attrs?.(own),
        'aria-describedby': text().value ? joinIds(hintId, described) : described,
      }
    },
  }
}
