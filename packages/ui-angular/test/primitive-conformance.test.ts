import { definePrimitiveRendererSuite } from '@hamur/ui-behavior-tests/primitive'
import { createAngularHarness } from './primitive/harness'

definePrimitiveRendererSuite('Angular', createAngularHarness)
