import { createMemo, createUniqueId, merge, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { toastPart, useToastScope } from './context'
import { isRenderableContent, useResolvedChildren } from './utils'

export interface ToastLabelState {
  /** The type of the toast. */
  type: string | undefined
}

export interface ToastLabelProps extends PartProps<ToastLabelState> {
  id?: string | undefined
  [attribute: string]: any
}

/**
 * The title or the description of a toast: renders while it has content (its children, a
 * `render`, or the toast's own text) and labels or describes the root with its id meanwhile. A
 * part mounted again is a new element with a new id, as upstream's `useBaseUiId`.
 */
export function toastLabel(
  props: ToastLabelProps,
  slot: 'title' | 'description',
  tag: string,
): JSX.Element {
  const scope = useToastScope()
  const generated = `base-ui-${createUniqueId()}`
  const children = useResolvedChildren(() => props.children as JSX.Element)
  const own = () => scope.toast[slot]
  // A `render` function is assumed to render content: its children cannot be read.
  const shown = createMemo(
    () => children.present() || props.render != null || isRenderableContent(own()),
  )
  return createMemo(() =>
    shown()
      ? untrack(() =>
          toastPart(
            scope,
            slot,
            merge(props, {
              get id() {
                return props.id ?? generated
              },
              get children() {
                return children.present() ? children.value() : own()
              },
            }),
            tag,
            true,
          ),
        )
      : undefined,
  ) as unknown as JSX.Element
}
