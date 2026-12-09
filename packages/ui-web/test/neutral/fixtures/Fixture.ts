import { defineParts } from '../../../src/internals/primitive'
import { TAGS, primitive } from '../../primitive/conformance'

/** The conformance primitive's parts as elements, standing in for a component until the waves land. */
export const Fixture = defineParts(primitive, TAGS, { prefix: 'neutral' })
