import { definePrimitiveRendererSuite } from '@hamur/ui-behavior-tests/primitive'
import { SKIPPED, createWebHarness } from './primitive/harness'

definePrimitiveRendererSuite('Web', createWebHarness, SKIPPED)
