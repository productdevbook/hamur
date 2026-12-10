import { definePrimitiveRendererSuite } from '@hamur/ui-behavior-tests/primitive'
import { createReactHarness } from './primitiveHarness'

definePrimitiveRendererSuite('React', createReactHarness)
