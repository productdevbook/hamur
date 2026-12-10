import {
  createEffect,
  createMemo,
  createSignal,
  isHydrating,
  merge,
  onSettled,
  untrack,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { isServer } from '@solidjs/web'
import { RANGE_PRESENTATION_TEXT, styleToString } from '@hamur/ui-core'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { useBaseUiId } from './ids'

/**
 * Upstream's `useFormatLocale`: the server cannot know the visitor's locale, so a part formats
 * with `en-US` until hydration finishes (the server markup then matches the hydration render),
 * and with the runtime locale after. A given locale always wins. Call it in the part's body.
 */
export function useFormatLocale(
  getLocale: () => Intl.LocalesArgument | undefined,
): () => Intl.LocalesArgument | undefined {
  // A client-only render has no markup to match: it formats with the runtime locale at once.
  const matching = isServer || isHydrating()
  // `onSettled` does not run on the server, so the server keeps `en-US`.
  const [settled, setSettled] = createSignal(false)
  onSettled(() => {
    setSettled(true)
  })
  return () => getLocale() ?? (matching && !settled() ? 'en-US' : undefined)
}

/**
 * Registers the label's id with its root (upstream does it in a layout effect, so the server
 * markup has no label association) and removes it when the label unmounts or the id changes.
 */
export function useRegisteredLabelId(
  idProp: () => string | undefined,
  setLabelId: (update: (current: string | undefined) => string | undefined) => void,
): () => string {
  const id = useBaseUiId(idProp)
  const registered = createMemo(id)
  createEffect(registered, (next) => {
    setLabelId(() => next)
    return () => setLabelId((current) => (current === next ? undefined : current))
  })
  return id
}

/**
 * The root's children followed by the hidden `x` that makes NVDA read the label:
 * https://github.com/mui/base-ui/issues/4184
 */
export function withRangePresentation<P extends { children?: unknown }>(props: P): P {
  const style = styleToString(visuallyHidden as Record<string, unknown>)
  // A function child: `Element` calls it inside its own scope, so the children are created under
  // the root's context. They are created once (`untrack`), as `Element` creates a plain child once.
  const children = () => (
    <>
      {
        untrack(() => {
          const content = props.children
          return typeof content === 'function' ? (content as () => JSX.Element)() : content
        }) as JSX.Element
      }
      <span role="presentation" style={style}>
        {RANGE_PRESENTATION_TEXT}
      </span>
    </>
  )
  return merge(props, {
    get children() {
      return children
    },
  }) as P
}
