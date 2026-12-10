import type { Primitive } from '@hamur/ui-core/primitive/index'

/**
 * The primitive the generated test parts render. The conformance suite makes a primitive per test
 * (it counts the evaluations of its own), so a harness sets it before it imports the generated
 * parts again.
 */
export let primitive: any
export const setPrimitive = (next: Primitive) => {
  primitive = next
}
