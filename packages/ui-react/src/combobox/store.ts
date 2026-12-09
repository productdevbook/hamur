/** The root's state as `useComboboxRootContext` reads it: the runtime's store and the instance's. */
export type ComboboxStoreState = Record<string, any> & {
  open: boolean
  mounted: boolean
  inline: boolean
  inputInsidePopup: boolean
  inputOwnsFormValue: boolean
  activeIndex: number | null
  selectedIndex: number | null
}

/** The root as `useComboboxRootContext` gives it: an adapter over the instance and its runtime. */
export interface ComboboxStore {
  readonly state: ComboboxStoreState
  useState<K extends keyof ComboboxStoreState>(key: K): ComboboxStoreState[K]
  select(key: string, ...args: unknown[]): any
  subscribe(listener: (state: ComboboxStoreState) => void): () => void
  set(key: string, value: unknown): void
  setOpen(open: boolean, details: object): void
  clearPositioning(): void
  readonly context: Record<string, any>
}
