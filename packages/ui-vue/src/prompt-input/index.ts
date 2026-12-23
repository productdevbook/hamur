import { createTextVNode, inject } from 'vue'
import type { VNode } from 'vue'
import type {
  ChangeEventDetails,
  FieldRootState,
  PromptInputLabels,
  PromptInputMessage,
  PromptInputStatus,
  PromptInputStopReason,
  PromptInputSubmitAction,
  PromptInputSubmitFunction,
  PromptInputSubmitMode,
  PromptInputSubmitReason,
  TextareaAutosizeActions,
} from '@hamur/ui-core'
import {
  promptInputInputPrimitive,
  promptInputInputTags,
  promptInputKeyHint,
  promptInputPrimitive,
  promptInputTags,
} from '@hamur/ui-dom/prompt-input'
import type { PromptInputActions } from '@hamur/ui-dom/prompt-input'
import { COMPLETION_ROOT, useCompletionKeyHint } from '../completion-root'
import { useBaseUiId } from '../internals'
import { createParts, injectInstance, useOption, usePart } from '../primitive'
import type { RootCapability, RootProps, WithProps } from '../primitive'
import { namedButtonLife, withoutAttrs } from '../primitive-form'
import { textareaAutosize } from '../textarea-autosize/capability'

export type {
  PromptInputActions,
  PromptInputLabels,
  PromptInputMessage,
  PromptInputStatus,
  PromptInputSubmitAction,
  PromptInputSubmitFunction,
  PromptInputSubmitMode,
  TextareaAutosizeActions,
}

export interface PromptInputRootState {
  /** The state of the reply. */
  status: PromptInputStatus
  /** Whether the reply is pending or streaming. */
  busy: boolean
  /** Whether the message has no text but whitespace and no files. */
  empty: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether a `submitAction` run is pending. */
  pending: boolean
}

export interface PromptInputInputState extends FieldRootState {
  /** Whether the reply is pending or streaming. */
  busy: boolean
  /** Whether the message has no text but whitespace and no files. */
  empty: boolean
}

export interface PromptInputSubmitState {
  /** What a press does: `send`, or `stop` while the reply is pending or streaming. */
  action: PromptInputSubmitFunction
  /** Whether the reply is pending or streaming. */
  busy: boolean
  /** Whether a press does nothing: nothing to send, or nothing to stop. */
  disabled: boolean
}

export type PromptInputRootSubmitEventReason = PromptInputSubmitReason
export type PromptInputRootSubmitEventDetails = ChangeEventDetails<PromptInputSubmitReason>
export type PromptInputRootStopEventReason = PromptInputStopReason
export type PromptInputRootStopEventDetails = ChangeEventDetails<PromptInputStopReason>
export type PromptInputInputChangeEventDetails = ChangeEventDetails

const OUTSIDE =
  'Base UI: PromptInputRootContext is missing. PromptInput parts must be placed within <PromptInput.Root>.'

/** The Root renders the status region as its last child. */
const promptInputRoot: RootCapability = {
  props: {},
  setup(instance) {
    const status = usePart(instance, 'status', 'span')
    return {
      attrs: (rest) => rest,
      after: () => [],
      end: () => [status({}, {}) as VNode],
    }
  },
}

/** Textarea Autosize's, linked to the Root, and followed by the key description it is described by. */
const promptInputInput: RootCapability = {
  ...textareaAutosize,
  outside: OUTSIDE,
  before(props, attrs, changes) {
    const root = injectInstance(promptInputPrimitive)
    if (!root) throw new Error(OUTSIDE)
    const completion = inject(COMPLETION_ROOT, undefined)
    const own = textareaAutosize.before!(props, attrs, changes)
    return () => ({ ...own(), root, completion })
  },
  setup(instance, props, attrs, expose, sync) {
    const root = injectInstance(promptInputPrimitive)!
    const hintId = useBaseUiId()
    const hint = useOption(root, promptInputKeyHint)
    const keyHint = usePart(root, 'keyHint', 'span')
    const completion = inject(COMPLETION_ROOT, undefined)
    const completionHint = completion ? useCompletionKeyHint(completion) : undefined
    const control = textareaAutosize.setup(instance, props, attrs, expose, sync)
    return {
      ...control,
      attrs: (rest) =>
        control.attrs(
          withoutAttrs(rest, [], {
            get 'aria-describedby'() {
              const own = rest['aria-describedby'] as string | undefined
              const ids = [hint.value && hintId.value, completionHint?.id(), own]
              return ids.filter(Boolean).join(' ') || undefined
            },
          }),
        ),
      after: () => [
        ...control.after(),
        keyHint({}, { id: hintId.value }, () => [createTextVNode(hint.value)]) as VNode,
        ...(completionHint ? [completionHint.render()] : []),
      ],
    }
  },
}

const rootParts = createParts(promptInputPrimitive, promptInputTags, promptInputRoot, {
  submit: namedButtonLife('type'),
})
const inputParts = createParts(promptInputInputPrimitive, promptInputInputTags, promptInputInput)

/**
 * Groups the parts of the prompt input and sends the message: the text of the Input and the
 * files of a File Upload placed inside it. Renders a `<form>` element.
 */
export const PromptInputRoot = rootParts.Root as WithProps<
  typeof rootParts.Root,
  Pick<RootProps<typeof promptInputPrimitive>, 'onSubmit'>
>

/**
 * The text field of the message: a textarea that grows with its text between `minRows` and
 * `maxRows`, works with Field, and is described by the keys that send, rendered as its next
 * sibling. Renders a `<textarea>` element.
 */
export const PromptInputInput = inputParts.Root

/**
 * The button that sends the message, and stops the reply while it is pending or streaming.
 * Renders a `<button>` element.
 */
export const PromptInputSubmit = rootParts.Submit

export const PromptInput = {
  Root: PromptInputRoot,
  Input: PromptInputInput,
  Submit: PromptInputSubmit,
}
