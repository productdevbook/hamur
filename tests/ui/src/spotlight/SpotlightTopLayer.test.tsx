import { describe } from 'vitest'
import * as SpotlightModule from '@base-ui/react/spotlight'
import { createRenderer } from '#test-utils'
import { topLayerConformanceTests } from '../top-layer/topLayerConformanceTests'

// An adapter without the port gets the unported stub, which has no `Spotlight`.
const Spotlight = (SpotlightModule as Record<string, any>).Spotlight

describe.skipIf(Spotlight == null)('Spotlight', () => {
  topLayerConformanceTests({
    render: createRenderer().render,
    parts: Spotlight ?? {},
    name: 'Spotlight',
    popupChildren: Spotlight && <Spotlight.Title>Command palette</Spotlight.Title>,
  })
})
