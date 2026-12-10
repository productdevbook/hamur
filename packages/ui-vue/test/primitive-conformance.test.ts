import { definePrimitiveRendererSuite } from '@hamur/ui-behavior-tests/primitive'
import { createVueHarness } from './primitiveHarness'

definePrimitiveRendererSuite('Vue', createVueHarness)
