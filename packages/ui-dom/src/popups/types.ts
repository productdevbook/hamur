/** Structural event types, satisfied by native events and by framework wrappers around them. */
export interface SyntheticEventLike {
  nativeEvent: Event
  type: string
  preventDefault(): void
  stopPropagation(): void
}

export interface SyntheticFocusEventLike {
  currentTarget: EventTarget | null
  relatedTarget: EventTarget | null
}

export type KeyboardEventLike = KeyboardEvent | (SyntheticEventLike & { key: string })

export interface RefLike<T> {
  current: T
}

export interface FloatingNodeLike {
  id: string | undefined
  parentId: string | null
  context?: { open: boolean } | undefined
}

export interface PopupEvents {
  emit<T extends string>(event: T, data?: any): void
  on(event: string, handler: (data: any) => void): void
  off(event: string, handler: (data: any) => void): void
}

export type TransitionStatus = 'starting' | 'ending' | 'idle' | undefined

export type ReferenceType = Element | { getBoundingClientRect(): DOMRect; contextElement?: Element }

/** What the store itself reads and writes of the interaction hooks' context. */
export interface PopupInteractionContext {
  readonly events: PopupEvents
  nested: boolean
  readonly triggerElements: import('./popupTriggerMap').PopupTriggerMap
  openEvent?: Event | undefined
}
