import type { Signal } from '@angular/core'
import type { ToastManagerEvent } from '@hamur/ui-core'
import type { AnchorPositioningProps } from '../internals/positionerProps'

export interface ToastManagerPositionerProps extends AnchorPositioningProps {
  anchor?: Element | null | undefined
}

export interface ToastObject<Data extends object = any> {
  id: string
  ref?: { current: HTMLElement | null | undefined } | undefined
  title?: string | undefined
  type?: string | undefined
  description?: string | undefined
  timeout?: number | undefined
  priority?: 'low' | 'high' | undefined
  transitionStatus?: 'starting' | 'ending' | undefined
  updateKey?: number | undefined
  limited?: boolean | undefined
  height?: number | undefined
  onClose?: (() => void) | undefined
  onRemove?: (() => void) | undefined
  /** Props of `Toast.Action`; `children` is its text. */
  actionProps?: (Record<string, any> & { children?: string | undefined }) | undefined
  positionerProps?: ToastManagerPositionerProps | undefined
  data?: Data | undefined
}

export interface ToastManagerAddOptions<Data extends object = any> extends Omit<
  ToastObject<Data>,
  'id' | 'height' | 'ref' | 'limited' | 'updateKey'
> {
  id?: string | undefined
}

export interface ToastManagerUpdateOptions<Data extends object = any> extends Partial<
  Omit<ToastObject<Data>, 'id' | 'ref' | 'height' | 'transitionStatus' | 'limited' | 'updateKey'>
> {}

export interface ToastManagerPromiseOptions<Value, Data extends object = any> {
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

export type StoredToast<Data extends object = any> = ToastObject<Data> & { updateKey: number }

/** A toast manager that lives outside components. Pass it to `Toast.Provider` as `toastManager`. */
export interface ToastManager<Data extends object = any> {
  ' subscribe': (listener: (data: ToastManagerEvent) => void) => () => void
  add: <T extends Data = Data>(options: ToastManagerAddOptions<T>) => string
  close: (id?: string) => void
  update: <T extends Data = Data>(
    id: string,
    updates:
      | ToastManagerUpdateOptions<T>
      | ((prevToast: ToastObject<T>) => ToastManagerUpdateOptions<T>),
  ) => void
  promise: <Value, T extends Data = Data>(
    promiseValue: Promise<Value>,
    options: ToastManagerPromiseOptions<Value, T>,
  ) => Promise<Value>
}

export interface ToastManagerHandle<Data extends object = any> {
  readonly toasts: Signal<ToastObject<Data>[]>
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

export interface ToastTypeState {
  type: string | undefined
}
