import { BROWSER } from 'esm-env'
import { flushSync, getContext, setContext } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { getMentionInputRootState, mentionInputKind } from '@hamur/ui-dom/mention-input'
import { useRootLink, useRootOptions } from '../combobox/comboboxParts.svelte'
import { requireRoot } from '../internals/options.svelte'
import { useSelect } from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>

const inputRefKey = Symbol('MentionInputInputRef')

/**
 * A Mention Input is a combobox with no selection: its field is the Root's own text, and its parts
 * are the Combobox's. The text is written at once, except in a form's `reset` event: the browser
 * resets the field after it, so the write waits for the next update. A server never commits, so
 * the runtime's effects stay held, as in a render that is not finished.
 */
export function useMentionInputRootOptions(options: () => Props, uid: string) {
  const supplied = useRootOptions(options, uid)
  return () => {
    const own = supplied()
    return {
      ...own,
      renderer: {
        ...own.renderer,
        ...(BROWSER ? {} : { rendering: () => true }),
        flushSync: (fn: () => void) =>
          globalThis.window?.event?.type === 'reset' ? fn() : flushSync(fn),
      },
    }
  }
}

export function useMentionInputRoot(instance: AnyInstance, _uid: string, options: () => Props) {
  setContext(inputRefKey, () => options().inputRef)
  return useRootLink(mentionInputKind, instance, options)
}

/** The Root's `inputRef`, which the text field takes. */
export const useMentionInputInputRef = () =>
  getContext<() => unknown>(inputRefKey) ?? (() => undefined)

/** The Root state every part's `class`, `style` and `render` functions receive under their own. */
export function useMentionInputRootState(): { readonly value: Props } {
  let last: Props | undefined
  const state = useSelect(requireRoot('combobox'), (current, options) => {
    const next = getMentionInputRootState(current, options) as Props
    const same =
      last !== undefined && Object.keys(next).every((key) => Object.is(next[key], last![key]))
    return same ? last! : (last = next)
  })
  return {
    get value() {
      return state.value
    },
  }
}
