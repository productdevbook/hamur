import type { Snippet } from 'svelte'
import type { PartProps } from '../internals/primitive.svelte'
import type { Align, AnchorPositioningProps, Side } from '../internals/positionerProps'
import type { ToastManager } from './createToastManager'

/**
 * Content of a toast's title or description: text, or a snippet that renders it. A snippet is
 * called with no arguments.
 */
export type ToastContent = string | number | Snippet<[]> | null | undefined

export interface ToastObject<Data extends object = any> {
  /** The unique identifier for the toast. */
  id: string
  /** The ref for the toast. */
  ref?: { current: HTMLElement | null | undefined } | undefined
  /** The title of the toast. */
  title?: ToastContent
  /**
   * The type of the toast. Used to conditionally style the toast, including conditionally
   * rendering elements based on the type.
   */
  type?: string | undefined
  /** The description of the toast. */
  description?: ToastContent
  /**
   * The amount of time (in ms) before the toast is auto dismissed.
   * A value of `0` will prevent the toast from being dismissed automatically.
   * @default 5000
   */
  timeout?: number | undefined
  /**
   * The priority of the toast.
   * - `low` - The toast will be announced politely.
   * - `high` - The toast will be announced urgently.
   * @default 'low'
   */
  priority?: 'low' | 'high' | undefined
  /** The transition status of the toast. */
  transitionStatus?: 'starting' | 'ending' | undefined
  /** A counter that increments whenever the toast is updated or upserted. */
  updateKey?: number | undefined
  /** Determines if the toast was limited because the toast limit was exceeded. */
  limited?: boolean | undefined
  /** The height of the toast. */
  height?: number | undefined
  /** Callback function to be called when the toast is closed. */
  onClose?: (() => void) | undefined
  /**
   * Callback function to be called when the toast is removed from the list after any animations
   * are complete when closed.
   */
  onRemove?: (() => void) | undefined
  /**
   * The props for the action button. `children` is the content of the button, as a string or a
   * snippet.
   */
  actionProps?: (Record<string, any> & { children?: ToastContent }) | undefined
  /** The props forwarded to the toast positioner element when rendering anchored toasts. */
  positionerProps?: ToastManagerPositionerProps | undefined
  /** Custom data for the toast. */
  data?: Data | undefined
}

export interface ToastManagerPositionerProps extends AnchorPositioningProps {
  /** An element to position the toast against. */
  anchor?: Element | null | undefined
}

export interface UseToastManagerReturnValue<Data extends object = any> {
  readonly toasts: ToastObject<Data>[]
  add: <T extends Data = Data>(options: ToastManagerAddOptions<T>) => string
  close: (toastId?: string) => void
  update: <T extends Data = Data>(
    toastId: string,
    options:
      | ToastManagerUpdateOptions<T>
      | ((prevToast: ToastObject<T>) => ToastManagerUpdateOptions<T>),
  ) => void
  promise: <Value, T extends Data = Data>(
    promise: Promise<Value>,
    options: ToastManagerPromiseOptions<Value, T>,
  ) => Promise<Value>
}

export interface ToastManagerAddOptions<Data extends object> extends Omit<
  ToastObject<Data>,
  'id' | 'animation' | 'height' | 'ref' | 'limited' | 'updateKey'
> {
  /**
   * The unique identifier for the toast. Adding a toast with an existing ID updates it in place
   * and refreshes its auto-dismiss timer.
   */
  id?: string | undefined
}

export interface ToastManagerUpdateOptions<Data extends object> extends Partial<
  Omit<ToastObject<Data>, 'id' | 'ref' | 'height' | 'transitionStatus' | 'limited' | 'updateKey'>
> {}

export interface ToastManagerPromiseOptions<Value, Data extends object> {
  loading: string | ToastManagerUpdateOptions<Data>
  success:
    | string
    | ToastManagerUpdateOptions<Data>
    | ((result: Value) => string | ToastManagerUpdateOptions<Data>)
  error:
    | string
    | ToastManagerUpdateOptions<Data>
    | ((error: any) => string | ToastManagerUpdateOptions<Data>)
}

export type { Align, Side }

export interface ToastProviderProps {
  children?: Snippet | undefined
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

export interface ToastViewportState {
  /** Whether toasts are expanded in the viewport. */
  expanded: boolean
}

export interface ToastViewportProps extends Omit<PartProps<ToastViewportState>, 'ref'> {
  ref?: HTMLDivElement | null | undefined
}

export type ToastRootToastObject<Data extends object = any> = ToastObject<Data>

export interface ToastRootState {
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
  /** Whether the toasts in the viewport are expanded. */
  expanded: boolean
  /** Whether the toast was limited because the toast limit was exceeded. */
  limited: boolean
  /** The type of the toast. */
  type: string | undefined
  /** Whether the toast is being swiped. */
  swiping: boolean
  /** The direction the toast is being swiped. */
  swipeDirection: 'up' | 'down' | 'left' | 'right' | undefined
}

export interface ToastRootProps extends PartProps<ToastRootState> {
  /** The toast to render. */
  toast: ToastRootToastObject<any>
  /**
   * Direction(s) in which the toast can be swiped to dismiss.
   * @default ['down', 'right']
   */
  swipeDirection?:
    | 'up'
    | 'down'
    | 'left'
    | 'right'
    | ('up' | 'down' | 'left' | 'right')[]
    | undefined
}

export interface ToastContentState {
  /** Whether the toast viewport is expanded. */
  expanded: boolean
  /** Whether the toast is behind the frontmost toast in the stack. */
  behind: boolean
}

export interface ToastContentProps extends PartProps<ToastContentState> {}

export interface ToastTitleState {
  /** The type of the toast. */
  type: string | undefined
}

export interface ToastTitleProps extends PartProps<ToastTitleState> {
  id?: string | undefined
}

export interface ToastDescriptionState {
  /** The type of the toast. */
  type: string | undefined
}

export interface ToastDescriptionProps extends PartProps<ToastDescriptionState> {
  id?: string | undefined
}

export interface ToastCloseState {
  /** The type of the toast. */
  type: string | undefined
}

export interface ToastCloseProps extends PartProps<ToastCloseState> {
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
}

export interface ToastActionState {
  /** The type of the toast. */
  type: string | undefined
}

export interface ToastActionProps extends PartProps<ToastActionState> {
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
}

export interface ToastPortalProps extends PartProps<Record<string, never>> {
  /** The element to portal into. Defaults to `document.body`. */
  container?: any
}

export interface ToastPositionerState {
  side: string
  align: string
  anchorHidden: boolean
}

export interface ToastPositionerProps
  extends PartProps<ToastPositionerState>, Omit<AnchorPositioningProps, 'anchor'> {
  /** An element to position the toast against. */
  anchor?: Element | null | undefined
  /** The toast object associated with the positioner. */
  toast: ToastObject<any>
}

export interface ToastArrowState {
  /** The side of the anchor the component is placed on. */
  side: string
  /** The alignment of the component relative to the anchor. */
  align: string
  /** Whether the arrow cannot be centered on the anchor. */
  uncentered: boolean
}

export interface ToastArrowProps extends PartProps<ToastArrowState> {}

export interface ToastGuardProps extends PartProps<Record<string, never>> {
  key: string
}

export interface ToastAnnouncerProps extends PartProps<Record<string, never>> {}
