import { setContext, untrack } from 'svelte'
import { createAttachmentKey } from 'svelte/attachments'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { getClipboardTriggerText } from '@hamur/ui-dom'
import { timerPrimitive } from '@hamur/ui-dom/timer'
import type { TimerApi } from '@hamur/ui-dom/timer'
import { useLabelled } from '../clipboard/labelled'
import { attachRootAfterParts } from '../internals/lateRoot.svelte'
import {
  detachedInstance,
  provideInstance,
  useInstance,
  useSelect,
} from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }

export const partPropsKey = Symbol('TimerPart')

/** The Root's own parts are inside a Root: `outside` is the option of a part rendered without one. */
export const useTimerRootOptions = (_uid: string) => () => ({ outside: false })

/** After every commit of the Root, the clock follows the run, the timing and the format. */
export function useTimerRoot(
  instance: AnyInstance,
  _uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  attachRootAfterParts(instance)
  const value = useSelect(instance, (state) => state.value)
  $effect.pre(() => {
    void options()
    void value.value
    untrack(() => (instance.api as unknown as TimerApi).sync())
  })
  return restProps
}

let outside: AnyInstance | undefined

/** A part outside a Root renders on an instance of its own: no time, no state, and it warns. */
function useOutside() {
  if (useInstance('timer')) return
  if (!outside) {
    outside = detachedInstance(timerPrimitive) as AnyInstance
    outside.update({ outside: true } as never)
  }
  provideInstance(outside)
}

export function useTimerLabel(slotProps: () => Props, rest: () => Props): Hooked {
  useOutside()
  return { slot: slotProps, rest }
}

/** The author's `aria-label` and `aria-labelledby` name the Value. */
export function useTimerValue(slotProps: () => Props, rest: () => Props): Hooked {
  useOutside()
  return useLabelled(slotProps, rest)
}

/** The content of a part reads the part's own props (`unit`) from this context. */
export function useTimerText(slotProps: () => Props, rest: () => Props): Hooked {
  useOutside()
  setContext(partPropsKey, slotProps)
  return { slot: slotProps, rest }
}

/** A Trigger's visible text, read from its element, names it: the browser reads it once mounted. */
export function useTimerTrigger(slotProps: () => Props, rest: () => Props): Hooked {
  useOutside()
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
