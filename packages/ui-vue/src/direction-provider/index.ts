import { directionProviderPrimitive } from '@hamur/ui-core/direction'
import type { TextDirection } from '@hamur/ui-core/direction'
import { createProvider } from '../primitive'
import { useDirection, useDirectionContext } from '../direction'

export type { TextDirection }

export { useDirection, useDirectionContext }

/**
 * Enables RTL behavior for Base UI components below it. An inner provider replaces the direction
 * of an outer one, also when its own `direction` is not set (`ltr`).
 *
 * Documentation: [Base UI Direction Provider](https://base-ui.com/react/utils/direction-provider)
 */
export const DirectionProvider = /* @__PURE__ */ createProvider(directionProviderPrimitive)
