import { InjectionToken } from '@angular/core'
import type { SelectStore } from './types'

/** What a reader outside the parts sees of the root: its state, `setOpen` and the store's context. */
export interface SelectRootStore {
  readonly state: { id: string | undefined; modal: boolean; disabled: boolean; open: boolean }
  subscribe(listener: (state: SelectRootStore['state']) => void): () => void
  setOpen: SelectStore['setOpen']
  readonly context: SelectStore['context']
}

export interface SelectRootContext {
  store: SelectRootStore
  /** The selection as of the latest read. */
  readonly selection: { readonly value: any; readonly multiple: boolean }
}

export const SELECT_ROOT = new InjectionToken<SelectRootContext>('BaseUiSelectRoot')
