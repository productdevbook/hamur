import { createMemo, merge, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { toastPart, useToastScope } from './context'
import { isRenderableContent, useResolvedChildren } from './utils'

export interface ToastActionState {
  /** The type of the toast. */
  type: string | undefined
}

export interface ToastActionProps extends PartProps<ToastActionState> {
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
  [attribute: string]: any
}

/**
 * Performs an action when clicked.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export function ToastAction(props: ToastActionProps): JSX.Element {
  const scope = useToastScope()
  const action = () => scope.toast.actionProps
  const children = useResolvedChildren(() => props.children as JSX.Element)
  // The toast's `actionProps` are Solid props of the button. Their handlers and `class` join the
  // author's; the rest win, as upstream merges them over the part's props.
  const merged: Record<string, unknown> = {}
  for (const key of untrack(() => Object.keys(action() ?? {}))) {
    if (key === 'children') continue
    Object.defineProperty(merged, key, {
      enumerable: true,
      get() {
        const own = action()?.[key]
        const author = props[key]
        if (typeof own === 'function' && typeof author === 'function' && key.startsWith('on')) {
          return (event: Event) => {
            own(event)
            author(event)
          }
        }
        return key === 'class' && typeof own === 'string' && typeof author === 'string'
          ? `${author} ${own}`
          : own
      },
    })
  }
  const content = () => action()?.children
  // A `render` function is assumed to render content: its children cannot be read.
  const shown = createMemo(
    () => isRenderableContent(content()) || children.present() || props.render != null,
  )
  return createMemo(() =>
    shown()
      ? untrack(() =>
          toastPart(
            scope,
            'action',
            merge(props, merged, {
              get children() {
                return isRenderableContent(content()) ? content() : children.value()
              },
            }),
            'button',
            true,
          ),
        )
      : undefined,
  ) as unknown as JSX.Element
}
