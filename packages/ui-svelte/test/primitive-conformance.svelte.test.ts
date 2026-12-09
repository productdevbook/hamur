import { definePrimitiveRendererSuite } from '@hamur/ui-behavior-tests/primitive'
import { createSvelteHarness } from './primitive/harness'

definePrimitiveRendererSuite('Svelte', createSvelteHarness)
