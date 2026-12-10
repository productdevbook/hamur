import * as React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AnchoredPositionParams } from '@hamur/ui-dom/popups/anchoredPosition'
import { NavigationMenu } from '../src/navigation-menu'

// Upstream's NavigationMenuPositioner test spies on `useAnchorPositioning`, which the primitive has
// not; this reads the options the dom positioner (`AnchoredPosition`) places the positioner with.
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

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

let root: Root | undefined
let container: HTMLElement | undefined

afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  root = undefined
  positioned.length = 0
})

describe('NavigationMenu.Positioner places the dom positioner with', () => {
  it('the layout viewport', async () => {
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    await act(async () =>
      root!.render(
        <NavigationMenu.Root value="test">
          <NavigationMenu.Portal>
            <NavigationMenu.Positioner data-testid="positioner" />
          </NavigationMenu.Portal>
        </NavigationMenu.Root>,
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
