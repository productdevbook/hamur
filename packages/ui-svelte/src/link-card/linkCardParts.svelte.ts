import { eventsAfterPartsOf } from '@hamur/ui-dom/keys-after-rows'
import { linkCardPrimitive } from '@hamur/ui-dom/link-card'
import { heldProps } from '../internals/elementProps.svelte'

/** The delegated handlers that call the Root's held listeners. */
export const HELD = heldProps(eventsAfterPartsOf(linkCardPrimitive, 'root'))
