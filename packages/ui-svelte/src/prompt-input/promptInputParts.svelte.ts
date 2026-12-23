import { createAttachmentKey } from 'svelte/attachments'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { useFormControl } from '../internals/primitive-form.svelte'
import { promptInputKeyHint } from '@hamur/ui-dom/prompt-input'
import { inlineCompletionKeyHint } from '@hamur/ui-dom/inline-completion'
import { inlineCompletionKeyHintId } from '../inline-completion/inlineCompletionParts.svelte'
import { nameComponent, useInstance, useSelect } from '../internals/primitive.svelte'
import { textarea } from '../textarea-autosize/textareaRender.svelte'
import { useTextareaAutosizeOptions } from '../textarea-autosize/textareaAutosizeParts.svelte'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }

nameComponent('prompt-input', 'PromptInput')

const MISSING =
  'Base UI: PromptInputRootContext is missing. PromptInput parts must be placed within <PromptInput.Root>.'

/** The Root of the part, or the error a part outside a Root throws. */
export function usePromptInputInstance() {
  const instance = useInstance('prompt-input')
  if (!instance) throw new Error(MISSING)
  return instance
}

/** The id of the key description the Input renders after itself. */
export const promptInputKeyHintId = (uid: string) => `base-ui-${uid}-key-hint`

/** Textarea Autosize's options, and the Root the Input is linked to. */
export function usePromptInputInputOptions(uid: string, authored: () => Props, rest: () => Props) {
  const root = usePromptInputInstance()
  const completion = useInstance('inline-completion') ?? undefined
  const own = useTextareaAutosizeOptions(uid, authored, rest)
  return () => ({ ...own(), root, completion })
}

/** Textarea Autosize's part, described by the key description while there is one. */
export function usePromptInputInput(
  instance: AnyInstance,
  uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  const hint = useSelect(usePromptInputInstance(), promptInputKeyHint)
  const completion = useInstance('inline-completion')
  const completionHint = completion ? useSelect(completion, inlineCompletionKeyHint) : undefined
  const control = useFormControl(instance, uid, options, () => {
    const { rows: _rows, ...rest } = restProps()
    return rest
  })
  const key = createAttachmentKey()
  return () => {
    const rest: Props = control.rest()
    const own = rest['aria-describedby'] as string | undefined
    return {
      ...rest,
      'aria-describedby':
        [
          hint.value && promptInputKeyHintId(uid),
          completionHint?.value && inlineCompletionKeyHintId(uid),
          own,
        ]
          .filter(Boolean)
          .join(' ') || undefined,
      render: restProps().render ?? textarea,
      [key]: (node: HTMLElement) => {
        control.ref(node)
        return () => control.ref(null)
      },
    }
  }
}

/** The type follows what a press does: `submit` to send, `button` to stop. */
export function usePromptInputSubmit(slotProps: () => Props, restProps: () => Props): Hooked {
  return {
    slot: () => ({ ...slotProps(), 'aria-labelledby': restProps()['aria-labelledby'] }),
    rest: () => {
      const { type: _type, ...rest } = restProps()
      return rest
    },
  }
}
