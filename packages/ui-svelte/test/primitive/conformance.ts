import type { ConformancePrimitive } from '@hamur/ui-behavior-tests/primitive'

/** The test primitive the generated parts render: the harness sets it before each tree. */
export let primitive: ConformancePrimitive

export function use(next: ConformancePrimitive) {
  primitive = next
}
