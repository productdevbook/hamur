import { createComponent, createMemo, createUniqueId, merge, omit, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getMessageThreadPrehydrationScript } from '@hamur/ui-dom/message-thread-prehydration'
import {
  messageThreadDate,
  messageThreadJumpLabel,
  messageThreadUnreadLabel,
} from '@hamur/ui-dom/message-thread'
import { useCSPContext } from '../csp-provider'
import type { PartProps } from '../internals/Element'
import { useIsHydrating } from '../internals/hydration'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import {
  messageThreadParts,
  useMessageThreadDates,
  useMessageThreadInstance,
} from './MessageThreadRoot'
import type { MessageThreadRootState } from './MessageThreadRoot'

/** The part with `fallback` as its children while the author gives none. */
function withDefault(props: { children?: unknown }, fallback: () => JSX.Element) {
  // Read once: a JSX children getter creates its nodes on every read.
  const children = createMemo(() => props.children)
  return merge(omit(props, 'children'), {
    get children() {
      return children() === undefined ? fallback() : (children() as JSX.Element)
    },
  }) as UsePartProps
}

/**
 * The scroll container, focusable and with the `log` role. Name it with `aria-label` or
 * `aria-labelledby`.
 * Renders a `<div>` element.
 */
export function MessageThreadViewport(props: MessageThreadViewportProps): JSX.Element {
  const csp = useCSPContext()
  const hydrating = useIsHydrating()
  const instance = useMessageThreadInstance()
  const element = usePart(instance, 'viewport', props as UsePartProps, 'div')

  // The server renders the script after the Viewport, which it reads as its previous sibling.
  const prehydrationScript = () =>
    hydrating() && props.renderBeforeHydration
      ? getMessageThreadPrehydrationScript(
          (instance.options as { initialPosition: 'unread' | 'end' }).initialPosition,
        )
      : undefined

  return untrack(() => (
    <>
      {element}
      {prehydrationScript() ? (
        <script nonce={csp().nonce} innerHTML={prehydrationScript()} />
      ) : null}
    </>
  ))
}

export interface MessageThreadViewportState {
  /**
   * Whether the thread stays at its end.
   */
  following: boolean
  /**
   * Whether the thread is scrolled to its start.
   */
  atStart: boolean
}

export interface MessageThreadViewportProps
  extends
    PartProps<MessageThreadViewportState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether to render an inline script that scrolls to where the thread opens before the page
   * hydrates, so server-rendered HTML shows the right messages at once.
   * @default false
   */
  renderBeforeHydration?: boolean | undefined
}

export namespace MessageThreadViewport {
  export type State = MessageThreadViewportState
  export type Props = MessageThreadViewportProps
}

/**
 * The box that holds the messages and grows with them.
 * Renders a `<div>` element.
 */
export function MessageThreadContent(props: MessageThreadContentProps): JSX.Element {
  return createComponent(messageThreadParts.Content, props as never)
}

export interface MessageThreadContentState {}

export interface MessageThreadContentProps
  extends
    PartProps<MessageThreadContentState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace MessageThreadContent {
  export type State = MessageThreadContentState
  export type Props = MessageThreadContentProps
}

/**
 * The heading of a day. Without children it writes the `date` in a `<time>`. Use `render` for
 * another heading level.
 * Renders an `<h3>` element.
 */
export function MessageThreadDateSeparator(props: MessageThreadDateSeparatorProps): JSX.Element {
  const [instance, dates] = useMessageThreadDates()
  const date = () => {
    dates()
    return messageThreadDate(instance.state, instance.options, props)
  }
  const part = merge(
    withDefault(props, () => <time datetime={date().dateTime}>{date().text}</time>),
    { partKey: createUniqueId() },
  )
  return usePart(instance, 'dateSeparator', part as UsePartProps, 'h3')
}

export interface MessageThreadDateSeparatorState {}

export interface MessageThreadDateSeparatorProps
  extends
    PartProps<MessageThreadDateSeparatorState>,
    Omit<JSX.HTMLAttributes<HTMLHeadingElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * A moment of the day the messages below it were written on.
   */
  date: Date | number
  /**
   * How the date is written. With it "Today" and "Yesterday" are not used.
   */
  format?: Intl.DateTimeFormatOptions | undefined
}

export namespace MessageThreadDateSeparator {
  export type State = MessageThreadDateSeparatorState
  export type Props = MessageThreadDateSeparatorProps
}

/**
 * Marks the first unread message, before which it is placed. The thread opens at it.
 * Renders a `<div>` element.
 */
export function MessageThreadUnreadMarker(props: MessageThreadUnreadMarkerProps): JSX.Element {
  const instance = useMessageThreadInstance()
  const label = useSelect(instance, messageThreadUnreadLabel)
  return usePart(instance, 'unreadMarker', withDefault(props, label), 'div')
}

export interface MessageThreadUnreadMarkerState {}

export interface MessageThreadUnreadMarkerProps
  extends
    PartProps<MessageThreadUnreadMarkerState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace MessageThreadUnreadMarker {
  export type State = MessageThreadUnreadMarkerState
  export type Props = MessageThreadUnreadMarkerProps
}

/**
 * Scrolls to the end, follows it again and moves focus to the Viewport. Rendered only while the
 * end is not followed; without children it says how many messages are new.
 * Renders a `<button>` element.
 */
export function MessageThreadJumpToEnd(props: MessageThreadJumpToEndProps): JSX.Element {
  const instance = useMessageThreadInstance()
  const label = useSelect(instance, messageThreadJumpLabel)
  return usePart(instance, 'jumpToEnd', withDefault(props, label), 'button')
}

export type MessageThreadJumpToEndState = MessageThreadRootState

export interface MessageThreadJumpToEndProps
  extends
    PartProps<MessageThreadJumpToEndState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether to keep the button in the DOM, `inert`, while the thread follows its end.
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

export namespace MessageThreadJumpToEnd {
  export type State = MessageThreadJumpToEndState
  export type Props = MessageThreadJumpToEndProps
}

/**
 * The visually hidden live region new messages are announced in. Place it last in the Root.
 * Renders a `<div>` element.
 */
export function MessageThreadStatus(props: MessageThreadStatusProps): JSX.Element {
  return createComponent(messageThreadParts.Status, props as never)
}

export interface MessageThreadStatusState {}

export interface MessageThreadStatusProps
  extends
    PartProps<MessageThreadStatusState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace MessageThreadStatus {
  export type State = MessageThreadStatusState
  export type Props = MessageThreadStatusProps
}
