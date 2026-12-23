import { createAttachmentKey } from 'svelte/attachments'
import { getClipboardTriggerText } from '@hamur/ui-dom/clipboard'
import { useLabelled } from '../clipboard/labelled'

type Props = Record<string | symbol, any>

/** A Trigger's visible text, read from its element, names it: the browser reads it once mounted. */
export function useCameraCaptureTrigger(slotProps: () => Props, rest: () => Props) {
  const labelled = useLabelled(slotProps, rest)
  const key = createAttachmentKey()
  let text = $state.raw('')
  const read = (node: HTMLElement) => {
    text = getClipboardTriggerText(node)
  }
  // The text of the children changes without a prop of the Trigger changing.
  const watch = (node: HTMLElement) => {
    read(node)
    const observer = new MutationObserver(() => read(node))
    observer.observe(node, { childList: true, subtree: true, characterData: true })
    return () => observer.disconnect()
  }
  return {
    slot: () => ({ ...labelled.slot(), text }),
    rest: () => ({ ...labelled.rest(), [key]: watch }),
  }
}
