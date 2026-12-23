import { BROWSER } from 'esm-env'
import { flushSync } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { getTokenFieldRootState, tokenFieldKind } from '@hamur/ui-dom/token-field'
import { useRootLink, useRootOptions } from '../combobox/comboboxParts.svelte'
import { requireRoot } from '../internals/options.svelte'
import { useSelect } from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>

/**
 * A Token Field is a combobox with no selection: its field is an editing host of its own, and its
 * parts are the Combobox's. A change is written at once. A server never commits, so the runtime's
 * effects stay held, as in a render that is not finished.
 */
export function useTokenFieldRootOptions(options: () => Props, uid: string) {
  const supplied = useRootOptions(options, uid)
  return () => {
    const own = supplied()
    return {
      ...own,
      renderer: {
        ...own.renderer,
        ...(BROWSER ? {} : { rendering: () => true }),
        flushSync: (fn: () => void) => flushSync(fn),
      },
    }
  }
}

export function useTokenFieldRoot(instance: AnyInstance, _uid: string, options: () => Props) {
  return useRootLink(tokenFieldKind, instance, options)
}

/** The Root state every part's `class`, `style` and `render` functions receive under their own. */
export function useTokenFieldRootState(): { readonly value: Props } {
  let last: Props | undefined
  const state = useSelect(requireRoot('combobox'), (current, options) => {
    const next = getTokenFieldRootState(current, options) as Props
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
