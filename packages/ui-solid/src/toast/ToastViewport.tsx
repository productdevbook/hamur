import { createComponent, createEffect, For } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { usePart, useSelect } from '../internals/primitive'
import type { PartProps } from '../internals/primitive-popup'
import { useToastProviderContext } from './context'
import type { ToastObject } from './types'

export interface ToastViewportState {
  /** Whether toasts are expanded in the viewport. */
  expanded: boolean
}

export interface ToastViewportProps extends PartProps<ToastViewportState> {
  [attribute: string]: any
}

const highPriorityOf = (state: { toasts: ToastObject<any>[] }) =>
  state.toasts.filter((toast) => toast.priority === 'high')

const viewportOf = (state: { viewport: Element | null }) => state.viewport
const countOf = (state: { toasts: unknown[] }) => state.toasts.length

const guard = (instance: AnyInstance, key: string) => usePart(instance, 'guard', { key }, 'span')

// Reads the high priority toasts out again while the viewport does not hold focus.
function Announcer(props: { instance: AnyInstance }) {
  const toasts = useSelect(props.instance, highPriorityOf)
  return usePart(
    props.instance,
    'announcer',
    {
      get children() {
        return createComponent(For, {
          get each() {
            return toasts()
          },
          keyed: (toast: ToastObject<any>) => toast.id,
          children: (toast: () => ToastObject<any>) => (
            <div role="alert" aria-atomic="true">
              <div>{toast().title}</div>
              <div>{toast().description}</div>
            </div>
          ),
        })
      },
    },
    'div',
  )
}

/**
 * A container viewport for toasts.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export function ToastViewport(props: ToastViewportProps): JSX.Element {
  const instance = useToastProviderContext()
  const viewport = useSelect(instance, viewportOf)
  const count = useSelect(instance, countOf)
  const start = guard(instance, 'start') as unknown as () => Element | undefined
  const end = guard(instance, 'end') as unknown as () => Element | undefined
  const parts = [
    guard(instance, 'before'),
    usePart(instance, 'viewport', props as never, 'div'),
    createComponent(Announcer, { instance }),
  ]
  // The guards are made as DOM, as the trigger guards of Popover are: guards in the JSX on both
  // sides of the toasts make Solid's list reconciliation move the toasts, and a browser without
  // `moveBefore` drops the focus of a moved element (the toast that F6 just focused). The effect
  // comes last: the server makes no effect, so one made earlier would shift the hydration ids of
  // the parts after it.
  createEffect(
    () => [viewport(), start(), end(), count()] as const,
    ([element, first, last]) => {
      if (!element) return undefined
      if (first) element.prepend(first)
      if (last) element.append(last)
      return () => {
        first?.remove()
        last?.remove()
      }
    },
  )
  return parts as unknown as JSX.Element
}
