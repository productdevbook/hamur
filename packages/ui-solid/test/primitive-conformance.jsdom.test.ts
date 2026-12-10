import { afterAll } from 'vitest'
import { definePrimitiveRendererSuite } from '@hamur/ui-behavior-tests/primitive'
import { closeServer, createSolidHarness } from './primitiveHarness'

afterAll(closeServer)

definePrimitiveRendererSuite('Solid', createSolidHarness)
