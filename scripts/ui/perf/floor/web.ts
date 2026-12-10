/**
 * The floor (02 · Generic renderers, BN-434): a Separator-shaped test primitive, one slot with
 * `role` and `aria-orientation`, through the web renderer (`defineParts`).
 */
import { defineParts } from '../../../../packages/ui-web/src/internals/primitive'
import { primitive, tags } from './separator'

export const Separator = defineParts(primitive, tags).Root
