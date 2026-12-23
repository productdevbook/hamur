import { createAttachmentKey } from 'svelte/attachments'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { inlineCompletionKeyHint } from '@hamur/ui-dom/inline-completion'
import { useFormControl } from '../internals/primitive-form.svelte'
import { nameComponent, useInstance, useSelect } from '../internals/primitive.svelte'
import { textarea } from '../textarea-autosize/textareaRender.svelte'
import { useTextareaAutosizeOptions } from '../textarea-autosize/textareaAutosizeParts.svelte'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }

nameComponent('inline-completion', 'InlineCompletion')

const MISSING =
  'Base UI: InlineCompletionRootContext is missing. InlineCompletion parts must be placed within <InlineCompletion.Root>.'

export function useInlineCompletionInstance() {
  const instance = useInstance('inline-completion')
  if (!instance) throw new Error(MISSING)
  return instance
}

export const inlineCompletionKeyHintId = (uid: string) => `base-ui-${uid}-completion-hint`

/** Textarea Autosize's options, and the Root the Input is linked to. */
export function useInlineCompletionInputOptions(
  uid: string,
  authored: () => Props,
  rest: () => Props,
) {
  const root = useInlineCompletionInstance()
  const own = useTextareaAutosizeOptions(uid, authored, rest)
  return () => ({ ...own(), root })
}

/** Textarea Autosize's part, described by the key description while there is one. */
export function useInlineCompletionInput(
  instance: AnyInstance,
  uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  const hint = useSelect(useInlineCompletionInstance(), inlineCompletionKeyHint)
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
      'aria-describedby': hint.value
        ? [inlineCompletionKeyHintId(uid), own].filter(Boolean).join(' ')
        : own,
      render: restProps().render ?? textarea,
      [key]: (node: HTMLElement) => {
        control.ref(node)
        return () => control.ref(null)
      },
    }
  }
}

export function useInlineCompletionAccept(slotProps: () => Props, restProps: () => Props): Hooked {
  return {
    slot: () => ({ ...slotProps(), 'aria-labelledby': restProps()['aria-labelledby'] }),
    rest: restProps,
  }
}
