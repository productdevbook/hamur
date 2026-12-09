import { createPartContext } from '../internals/context'

export interface NavigationMenuChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  preventUnmountOnClose(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

export type NavigationMenuActivationDirection = 'left' | 'right' | 'up' | 'down' | null

export interface NavigationMenuItemContextValue {
  readonly value: any
}

const itemContext = createPartContext<NavigationMenuItemContextValue>(
  'Base UI: NavigationMenuItem parts must be used within a <NavigationMenu.Item>.',
)
export const NavigationMenuItemContext = itemContext.Context
export const useNavigationMenuItemContext = itemContext.use
