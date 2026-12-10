/**
 * Translation of `uses the layout viewport` of `NavigationMenuPositioner.test.tsx`. Upstream spies
 * on the React hook `useAnchorPositioning`, which the primitive has not; this reads the options the
 * dom positioner (`AnchoredPosition`) places the positioner with. The assertion is upstream's.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import type { AnchoredPositionParams } from '@hamur/ui-dom/popups/anchoredPosition'
import { NavigationMenu } from '../../src/navigation-menu'
import { render } from './helpers'

const positioned = vi.hoisted(() => [] as (() => AnchoredPositionParams)[])
vi.mock('@hamur/ui-dom/popups/anchoredPosition', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@hamur/ui-dom/popups/anchoredPosition')>()
  class SpiedAnchoredPosition extends actual.AnchoredPosition {
    constructor(...args: ConstructorParameters<typeof actual.AnchoredPosition>) {
      super(...args)
      positioned.push(args[0])
    }
  }
  return { ...actual, AnchoredPosition: SpiedAnchoredPosition }
})

describe('<NavigationMenu.Positioner />', () => {
  afterEach(() => {
    positioned.length = 0
  })

  it('uses the layout viewport', async () => {
    await render(() =>
      h(NavigationMenu.Root, { value: 'test' }, () =>
        h(NavigationMenu.Portal, null, () =>
          h(NavigationMenu.Positioner, { 'data-testid': 'positioner' }),
        ),
      ),
    )

    const element = document.querySelector('[data-testid="positioner"]')
    const params = positioned
      .map((getParams) => getParams())
      .filter((candidate) => candidate.floating === element)
    expect(params.length).toBeGreaterThan(0)
    expect(params[params.length - 1].props.shift).toEqual({ rootBoundary: 'layoutViewport' })
  })
})
