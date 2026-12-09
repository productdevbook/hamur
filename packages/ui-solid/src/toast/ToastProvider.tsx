import { createComponent, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { isServer } from '@solidjs/web'
import { toastPrimitive } from '@hamur/ui-dom/toast'
import type { ToastRuntime } from '@hamur/ui-dom/toast'
import { createParts } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { useIsHydrating } from '../internals/hydration'
import { watchPre } from '../internals/popups/effects'
import type { ToastManager } from './createToastManager'

export interface ToastProviderProps {
  children?: JSX.Element
  /**
   * The default amount of time (in ms) before a toast is auto dismissed.
   * A value of `0` will prevent the toast from being dismissed automatically.
   * @default 5000
   */
  timeout?: number | undefined
  /**
   * The maximum number of toasts that can be displayed at once.
   * When the limit is exceeded, the oldest toasts are marked as `limited` (via the
   * `data-limited` attribute) rather than removed, so they can be hidden or animated out.
   * @default 3
   */
  limit?: number | undefined
  /** A global manager for toasts to use outside of a component. */
  toastManager?: ToastManager | undefined
}

// A removal at the end of an exit first renders what is pending: the exit's `data-ending-style`.
const renderer = {
  flushSync(fn: () => void) {
    flush()
    fn()
    flush()
  },
}

// In the root's body, before its children: their effects add toasts under the committed `limit`.
// The manager's toasts join the list once the page is hydrated (the server rendered none). The
// server makes the same owners as the client, or the hydration ids of what follows shift.
const commit: RootCapability = (instance, options, props) => {
  const hydrating = useIsHydrating()
  watchPre(
    () => [options.timeout, options.limit, options.toastManager, hydrating()] as const,
    ([timeout, limit, toastManager, server]) => {
      if (isServer) return
      ;(instance.api as unknown as ToastRuntime).commit({
        timeout,
        limit,
        toastManager: server ? undefined : toastManager,
      })
    },
    { immediate: true },
  )
  return { props }
}

const Root = createParts(toastPrimitive, {}, commit, () => () => ({ renderer })).Root

/**
 * Provides a context for creating and managing toasts.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export function ToastProvider(props: ToastProviderProps): JSX.Element {
  return createComponent(Root, props as never)
}
