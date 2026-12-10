import * as kernel from '@hamur/ui-core/primitive/index'
import { defineConformancePrimitive } from '@hamur/ui-behavior-tests/primitive'

/** The conformance suite's test primitive, the target `conformance` of `scripts/ui/gen-parts.ts`. */
export const primitive = defineConformancePrimitive(kernel)

export const TAGS = { root: 'span', item: 'span', trigger: 'button', popup: 'div' } as const
