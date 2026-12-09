import type { SelectRuntime } from '@hamur/ui-dom/popups/selectRuntime'

export interface SelectStoreState {
  id: string | undefined
  modal: boolean
  disabled: boolean
  open: boolean
}

/** The root as `useSelectRootContext` gives it. */
export interface SelectStore {
  readonly state: SelectStoreState
  subscribe(listener: (state: SelectStoreState) => void): () => void
  setOpen: SelectRuntime['store']['setOpen']
  readonly context: SelectRuntime['store']['context']
}
