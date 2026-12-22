import { createComponent, createMemo, createUniqueId, merge, omit, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getLogPrehydrationScript } from '@hamur/ui-dom'
import { logJumpLabel } from '@hamur/ui-dom/log'
import { useCSPContext } from '../csp-provider'
import type { PartProps } from '../internals/Element'
import { useIsHydrating } from '../internals/hydration'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { logParts, useLogInstance } from './LogRoot'
import type { LogRootState } from './LogRoot'

/**
 * The scroll container, focusable and with the `log` role. Name it with `aria-label` or
 * `aria-labelledby`.
 * Renders a `<div>` element.
 */
export function LogViewport(props: LogViewportProps): JSX.Element {
  const csp = useCSPContext()
  const hydrating = useIsHydrating()
  const element = usePart(useLogInstance(), 'viewport', props as UsePartProps, 'div')

  // The server renders the script after the Viewport, which it reads as its previous sibling.
  const prehydrationScript = () =>
    hydrating() && props.renderBeforeHydration ? getLogPrehydrationScript() : undefined

  return untrack(() => (
    <>
      {element}
      {prehydrationScript() ? (
        <script nonce={csp().nonce} innerHTML={prehydrationScript()} />
      ) : null}
    </>
  ))
}

export interface LogViewportState {
  /**
   * Whether the log stays at its end.
   */
  following: boolean
  /**
   * Whether the log is scrolled to its start.
   */
  atStart: boolean
}

export interface LogViewportProps
  extends
    PartProps<LogViewportState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether to render an inline script that scrolls to the end before the page hydrates, so
   * server-rendered HTML shows the latest lines at once.
   * @default false
   */
  renderBeforeHydration?: boolean | undefined
}

export namespace LogViewport {
  export type State = LogViewportState
  export type Props = LogViewportProps
}

/**
 * The box that holds the items and grows with them.
 * Renders a `<div>` element.
 */
export function LogContent(props: LogContentProps): JSX.Element {
  return createComponent(logParts.Content, props as never)
}

export interface LogContentState {}

export interface LogContentProps
  extends
    PartProps<LogContentState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace LogContent {
  export type State = LogContentState
  export type Props = LogContentProps
}

/**
 * One line or message: what is counted and announced. Elements inside it with `data-log-ignore`
 * are left out of the announcement.
 * Renders a `<div>` element.
 */
export function LogItem(props: LogItemProps): JSX.Element {
  const part = merge(props, { partKey: createUniqueId() })
  return usePart(useLogInstance(), 'item', part as UsePartProps, 'div')
}

export interface LogItemState {
  /**
   * Whether the item is still being written.
   */
  pending: boolean
}

export interface LogItemProps
  extends
    PartProps<LogItemState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the item is still being written. It is announced once, when this turns `false`.
   * @default false
   */
  pending?: boolean | undefined
  /**
   * Whether the item is announced. Pass `false` for the reader's own message or a noisy line.
   * @default true
   */
  announce?: boolean | undefined
}

export namespace LogItem {
  export type State = LogItemState
  export type Props = LogItemProps
}

/**
 * Scrolls to the end, follows it again and moves focus to the Viewport. Rendered only while the
 * end is not followed; without children it says how many items are new.
 * Renders a `<button>` element.
 */
export function LogJumpToEnd(props: LogJumpToEndProps): JSX.Element {
  const instance = useLogInstance()
  const label = useSelect(instance, logJumpLabel)
  // Read once: a JSX children getter creates its nodes on every read.
  const children = createMemo(() => props.children)
  const part = merge(omit(props, 'children'), {
    get children() {
      return children() === undefined ? label() : children()
    },
  })
  return usePart(instance, 'jumpToEnd', part as UsePartProps, 'button')
}

export type LogJumpToEndState = LogRootState

export interface LogJumpToEndProps
  extends
    PartProps<LogJumpToEndState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether to keep the button in the DOM, `inert`, while the log follows its end.
   * @default false
   */
  keepMounted?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace LogJumpToEnd {
  export type State = LogJumpToEndState
  export type Props = LogJumpToEndProps
}

/**
 * The visually hidden live region new items are announced in. Place it last in the Root.
 * Renders a `<div>` element.
 */
export function LogStatus(props: LogStatusProps): JSX.Element {
  return createComponent(logParts.Status, props as never)
}

export interface LogStatusState {}

export interface LogStatusProps
  extends
    PartProps<LogStatusState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace LogStatus {
  export type State = LogStatusState
  export type Props = LogStatusProps
}
