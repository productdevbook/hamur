import { presencePrimitive, presenceTags } from '@hamur/ui-dom/presence'
import { defineParts } from '../internals/primitive'
import type { Elements } from '../internals/primitive'

/**
 * Shows its content while `present`, plays its enter animation, and keeps it through its exit
 * animation once `present` is removed: `<hamur-presence>`.
 */
export const Presence: Elements<typeof presencePrimitive, typeof presenceTags>['Root'] =
  defineParts(presencePrimitive, presenceTags, { rootSlot: 'presence' }).Root
