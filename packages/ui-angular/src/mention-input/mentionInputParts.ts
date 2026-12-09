import {
  DestroyRef,
  ElementRef,
  InjectionToken,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core'
import type { Provider } from '@angular/core'
import {
  getMentionInputRootState,
  getMentionInputValue,
  mentionInputKind,
  mentionInputPrimitive,
} from '@hamur/ui-dom/mention-input'
import type { MentionInputView } from '@hamur/ui-dom/mention-input'
import { injectKindRoot } from '../combobox/comboboxParts'
import { createBaseUiId } from '../internals/ids'
import { injectModel } from '../internals/instanceModel'
import { injectLabelable } from '../internals/labelable'
import { MergedRefs } from '../internals/mergedRefs'
import { injectRoot } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import type { RefInput } from '../internals/refs'
import { injectSlotElement } from '../internals/slotElement'
import { placeAfter } from '../tree/hiddenInputs'

export { provideComboboxRoot } from '../combobox/comboboxParts'

interface Owner {
  [member: string]: any
}

type Props = Record<string, any>

/** What the Root shares with its Input: the ref the Root's `inputRef` input gives the field. */
interface MentionInputRootContextValue {
  inputRef: () => RefInput<HTMLTextAreaElement | HTMLInputElement>
}

const MENTION_INPUT_ROOT = new InjectionToken<MentionInputRootContextValue>('BaseUiMentionInput')

export const provideMentionInputRoot: Provider = {
  provide: MENTION_INPUT_ROOT,
  useFactory: () => ({}) as MentionInputRootContextValue,
}

/**
 * The Combobox's root over the Mention Input's kind, with the status region after its content
 * and the item and query callbacks as the template gave them. The hidden input keeps its type:
 * the field itself carries the name.
 */
export function injectMentionInputRoot(owner: Owner): PartHooks {
  const root = injectRoot(mentionInputPrimitive)
  const host = inject<ElementRef<Node>>(ElementRef).nativeElement
  inject(MENTION_INPUT_ROOT).inputRef = () => owner.inputRef()
  const status = injectSlotElement(root, 'status', 'div')
  effect(() => untracked(() => placeAfter(host as HTMLElement, status.element)))
  return injectKindRoot(
    owner,
    mentionInputKind,
    () => ({
      itemToStringLabel: owner.itemToStringValue(),
      itemToStringValue: owner.itemToStringValue(),
      itemToInsertText: owner.itemToInsertText(),
      onQueryChange: (query: unknown, details: unknown) =>
        owner.queryChange.emit({ query, details }),
    }),
    () => undefined,
    true,
  )
}

/** The Root's state: the text, the query it is in, and what the Root's options say. */
export function injectMentionInputRootState(_owner: Owner) {
  const root = injectRoot(mentionInputPrimitive)
  const state = injectModel(root, (view: MentionInputView, options: Props) =>
    getMentionInputRootState(view, options),
  )
  return computed(() => state().value)
}

/**
 * The text field shows the text the Root holds: a textarea's first value is also its text, as
 * React renders it (the server's DOM serializes the text, not the `value` property), and its
 * `value` property follows it.
 */
export function injectMentionInputInput(owner: Owner): PartHooks {
  const context = inject(MENTION_INPUT_ROOT, { optional: true })
  if (!context) {
    throw new Error(
      'Base UI: MentionInput.Input is rendered outside MentionInput.Root. ' +
        'Its text, query and popup come from the Root, so it cannot render. ' +
        'Place MentionInput.Input inside MentionInput.Root.',
    )
  }
  const root = injectRoot(mentionInputPrimitive)
  const host = inject<ElementRef<HTMLTextAreaElement | HTMLInputElement>>(ElementRef).nativeElement
  const labelable = injectLabelable()
  const generated = createBaseUiId()
  const id = computed(() => owner.id() ?? (root.options!() as Props).id ?? generated)
  const multiline = host.tagName !== 'INPUT'
  const text = injectModel(root, (view: MentionInputView, options: Props) =>
    getMentionInputValue(view, options),
  )
  if (multiline) {
    effect(() => {
      const first = untracked(text).value
      untracked(() => {
        if (host.textContent !== first) host.textContent = first
      })
    })
  }
  effect(() => {
    const next = text().value
    untracked(() => {
      if (host.value !== next) host.value = next
    })
  })
  const mergedRef = new MergedRefs<HTMLTextAreaElement | HTMLInputElement>()
  effect(() => {
    const attach = mergedRef.resolve([context.inputRef()])
    untracked(() => attach(host))
  })
  inject(DestroyRef).onDestroy(() => mergedRef.resolve([untracked(context.inputRef)])(null))
  return {
    props: () => ({ fieldLabelId: labelable.labelId(), multiline }),
    attrs: () => ({ id: id(), ...(multiline && { value: undefined }) }),
  }
}

/** The Positioner aligns to the start of the trigger's character, as React's Positioner does. */
export function injectMentionInputPositioner(_owner: Owner): PartHooks {
  return { defaults: { align: 'start' } }
}
