import { isVNode, provide } from 'vue'
import type { VNode } from 'vue'
import type {
  FieldRootState,
  ChangeEventDetails,
  InlineCompletionAcceptEventDetails,
  InlineCompletionDismissEventDetails,
  InlineCompletionLabels,
  InlineCompletionRequest,
  InlineCompletionSuggestionAction,
  InlineCompletionUnit,
  TextareaAutosizeActions,
} from '@hamur/ui-core'
import type { ChangeDetailsOf, PrimitiveOptions } from '@hamur/ui-core/primitive/index'
import {
  inlineCompletionInputPrimitive,
  inlineCompletionInputTags,
  inlineCompletionPrimitive,
  inlineCompletionTags,
} from '@hamur/ui-dom/inline-completion'
import type { InlineCompletionActions } from '@hamur/ui-dom/inline-completion'
import { COMPLETION_ROOT, useCompletionKeyHint } from '../completion-root'
import { createParts, injectInstance, usePart } from '../primitive'
import type { RootCapability } from '../primitive'
import { namedButtonLife, withoutAttrs } from '../primitive-form'
import { textareaAutosize } from '../textarea-autosize/capability'

export type {
  InlineCompletionActions,
  InlineCompletionLabels,
  InlineCompletionRequest,
  InlineCompletionSuggestionAction,
  InlineCompletionUnit,
  TextareaAutosizeActions,
}

export interface InlineCompletionRootState {
  /** Whether a suggestion is shown. */
  suggestion: boolean
  /** Whether `suggestionAction` runs. */
  pending: boolean
  /** Whether suggestions are off. */
  disabled: boolean
}

export interface InlineCompletionInputState extends FieldRootState {
  /** Whether a suggestion is shown. */
  suggestion: boolean
}

export interface InlineCompletionGhostState {
  /** Whether a suggestion is shown. */
  suggestion: boolean
}

export type InlineCompletionAcceptState = InlineCompletionGhostState

export type InlineCompletionRootSuggestionChangeEventDetails = ChangeDetailsOf<
  PrimitiveOptions<typeof inlineCompletionPrimitive>['suggestion']
>
export type InlineCompletionRootAcceptEventDetails = InlineCompletionAcceptEventDetails
export type InlineCompletionRootDismissEventDetails = InlineCompletionDismissEventDetails
export type InlineCompletionRootActions = InlineCompletionActions
export type InlineCompletionInputChangeEventDetails = ChangeEventDetails

const OUTSIDE =
  'Base UI: InlineCompletionRootContext is missing. InlineCompletion parts must be placed within <InlineCompletion.Root>.'

/** The Root renders the status region as its last child. */
const inlineCompletionRoot: RootCapability = {
  props: {},
  setup(instance) {
    provide(COMPLETION_ROOT, instance)
    const status = usePart(instance, 'status', 'span')
    return {
      attrs: (rest) => rest,
      after: () => [],
      end: () => [status({}, {}) as VNode],
    }
  },
}

const isMultiline = (render: unknown) => !(isVNode(render) && render.type === 'input')

/** Textarea Autosize's, linked to the Root, and followed by the key description it is described by. */
const inlineCompletionInput: RootCapability = {
  ...textareaAutosize,
  outside: OUTSIDE,
  before(props, attrs, changes) {
    const root = injectInstance(inlineCompletionPrimitive)
    if (!root) throw new Error(OUTSIDE)
    const own = textareaAutosize.before!(props, attrs, changes)
    return () => ({ ...own(), root, multiline: isMultiline(props.render) })
  },
  setup(instance, props, attrs, expose, sync) {
    const hint = useCompletionKeyHint(injectInstance(inlineCompletionPrimitive)!)
    const control = textareaAutosize.setup(instance, props, attrs, expose, sync)
    return {
      ...control,
      // An `<input>` takes its text as `value`, not as content.
      wrap: (children) => (isMultiline(props.render) ? control.wrap!(children) : children!),
      attrs: (rest) =>
        control.attrs(
          withoutAttrs(rest, [], {
            get 'aria-describedby'() {
              const own = rest['aria-describedby'] as string | undefined
              return [hint.id(), own].filter(Boolean).join(' ') || undefined
            },
          }),
        ),
      after: () => [...control.after(), hint.render()],
    }
  },
}

const rootParts = createParts(
  inlineCompletionPrimitive,
  inlineCompletionTags,
  inlineCompletionRoot,
  {
    // The component writes the Ghost's content.
    ghost: () => ({ children: () => undefined as never }),
    accept: namedButtonLife(),
  },
)
const inputParts = createParts(
  inlineCompletionInputPrimitive,
  inlineCompletionInputTags,
  inlineCompletionInput,
)

/**
 * Offers a continuation of the text in the field inside it: an `InlineCompletion.Input` or a
 * `PromptInput.Input`. Renders a `<div>` element.
 */
export const InlineCompletionRoot = rootParts.Root

/**
 * The text field: a textarea that grows with its text and the suggestion, and works with Field.
 * Render an `<input>` in its place for a single line. Renders a `<textarea>` element.
 */
export const InlineCompletionInput = inputParts.Root

/** The suggestion, drawn after the caret. Give it a color. Renders a `<div>` element. */
export const InlineCompletionGhost = rootParts.Ghost

/** Accepts the whole suggestion, for a touch screen. Renders a `<button>` element. */
export const InlineCompletionAccept = rootParts.Accept

export const InlineCompletion = {
  Root: InlineCompletionRoot,
  Input: InlineCompletionInput,
  Ghost: InlineCompletionGhost,
  Accept: InlineCompletionAccept,
}
