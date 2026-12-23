import { untrack } from 'svelte'
import { createAttachmentKey } from 'svelte/attachments'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { getClipboardTriggerText } from '@hamur/ui-dom'
import { VoiceRecorderFieldLink } from '@hamur/ui-dom/voice-recorder'
import {
  useFieldContext,
  useFormContext,
  useIdScope,
  useLabelableContext,
} from '../internals/internals.svelte'
import { useView } from '../internals/primitive-form.svelte'

type Props = Record<string | symbol, any>

/** The Root is its Field's control: the link registers the recording and follows each commit. */
export function useVoiceRecorderRoot(
  instance: AnyInstance,
  uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  useIdScope(uid)
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const link = new VoiceRecorderFieldLink(instance)
  const value = useView(instance, (view) => view.state.value)
  const input = $derived({
    id: (restProps().id as string | undefined) ?? `base-ui-${uid}`,
    field,
    form,
    labelable,
    scope: undefined,
  })
  if (instance.host.env === 'server') link.write(untrack(() => input) as never)
  else {
    $effect.pre(() => link.write(input as never))
    $effect(() => {
      void [value.value, options(), labelable.labelId]
      // The label registers in the same flush: the link reads its id through a write first.
      untrack(() => (link.write(input as never), link.sync(input as never)))
    })
  }
  return restProps
}

/** A button's visible text, read from its element, names it. */
export function useVoiceRecorderButton(slotProps: () => Props, rest: () => Props) {
  const key = createAttachmentKey()
  let text = $state.raw('')
  const watch = (node: HTMLElement) => {
    const read = () => (text = getClipboardTriggerText(node))
    read()
    const observer = new MutationObserver(read)
    observer.observe(node, { childList: true, subtree: true, characterData: true })
    return () => observer.disconnect()
  }
  return {
    slot: () => ({
      ...slotProps(),
      'aria-label': rest()['aria-label'],
      'aria-labelledby': rest()['aria-labelledby'],
      text,
    }),
    rest: () => {
      const { 'aria-label': _, 'aria-labelledby': __, ...others } = rest()
      return { ...others, [key]: watch }
    },
  }
}
