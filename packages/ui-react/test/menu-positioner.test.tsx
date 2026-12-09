import * as React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AnchoredPositionParams } from '@hamur/ui-dom/popups/anchoredPosition'
import { ContextMenu } from '../src/context-menu'
import { Menu } from '../src/menu'
import { Menubar } from '../src/menubar/Menubar'

// Upstream's MenuPositioner tests spy on `useAnchorPositioning`, which the primitive has not; these
// read the options the dom positioner (`AnchoredPosition`) places each Menu.Positioner with.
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

async function render(element: React.ReactElement) {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => root!.render(element))
}

afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  root = undefined
  positioned.length = 0
})

function paramsOf(testId: string) {
  const element = document.querySelector(`[data-testid="${testId}"]`)
  const params = positioned
    .map((getParams) => getParams())
    .filter((candidate) => candidate.floating === element)
  expect(params.length).toBeGreaterThan(0)
  return params[params.length - 1]
}

function SubmenuApp(props: { collisionAvoidance?: Menu.Positioner.Props['collisionAvoidance'] }) {
  return (
    <Menu.Root open>
      <Menu.Trigger>Actions</Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup>
            <Menu.SubmenuRoot open>
              <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
              <Menu.Portal>
                <Menu.Positioner data-testid="submenu-positioner" {...props}>
                  <Menu.Popup />
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.SubmenuRoot>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

describe('Menu.Positioner places the dom positioner with', () => {
  describe('collision avoidance', () => {
    it('the dropdown default for a context menu', async () => {
      await render(
        <ContextMenu.Root open>
          <ContextMenu.Trigger>Area</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner data-testid="positioner">
              <ContextMenu.Popup />
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>,
      )

      expect(paramsOf('positioner').collisionAvoidance).toEqual({ fallbackAxisSide: 'none' })
    })

    it('the dropdown default for a menubar menu', async () => {
      await render(
        <Menubar>
          <Menu.Root open>
            <Menu.Trigger>File</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner data-testid="positioner">
                <Menu.Popup />
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menubar>,
      )

      expect(paramsOf('positioner').collisionAvoidance).toEqual({ fallbackAxisSide: 'none' })
    })

    it('the popup default for a submenu', async () => {
      await render(<SubmenuApp />)

      expect(paramsOf('submenu-positioner').collisionAvoidance).toEqual({
        fallbackAxisSide: 'end',
      })
    })

    it('the collisionAvoidance prop over the default', async () => {
      const collisionAvoidance = { side: 'none', align: 'none' } as const
      await render(<SubmenuApp collisionAvoidance={collisionAvoidance} />)

      expect(paramsOf('submenu-positioner').collisionAvoidance).toBe(collisionAvoidance)
    })
  })

  describe('the viewport a context menu shifts within', () => {
    it('the layout viewport for a root context menu', async () => {
      await render(
        <ContextMenu.Root open>
          <ContextMenu.Portal>
            <ContextMenu.Positioner data-testid="positioner">
              <ContextMenu.Popup>Popup</ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>,
      )

      expect(paramsOf('positioner').props.shift).toEqual({
        crossAxis: true,
        rootBoundary: 'layoutViewport',
      })
    })

    it('no cross-axis shift when side collision avoidance is flip', async () => {
      await render(
        <ContextMenu.Root open>
          <ContextMenu.Portal>
            <ContextMenu.Positioner data-testid="positioner" collisionAvoidance={{ side: 'flip' }}>
              <ContextMenu.Popup>Popup</ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>,
      )

      expect(paramsOf('positioner').props.shift).toEqual({
        crossAxis: false,
        rootBoundary: 'layoutViewport',
      })
    })

    it('the explicit placement and offsets of a context menu', async () => {
      await render(
        <ContextMenu.Root open>
          <ContextMenu.Portal>
            <ContextMenu.Positioner
              data-testid="positioner"
              side="right"
              align="center"
              sideOffset={11}
              alignOffset={13}
            >
              <ContextMenu.Popup>Popup</ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>,
      )

      expect(paramsOf('positioner').props).toMatchObject({
        side: 'right',
        align: 'center',
        sideOffset: 11,
        alignOffset: 13,
      })
    })

    it('the visual viewport for a context menu submenu', async () => {
      await render(
        <ContextMenu.Root open>
          <ContextMenu.SubmenuRoot defaultOpen>
            <ContextMenu.Portal>
              <ContextMenu.Positioner data-testid="positioner">
                <ContextMenu.Popup>Popup</ContextMenu.Popup>
              </ContextMenu.Positioner>
            </ContextMenu.Portal>
          </ContextMenu.SubmenuRoot>
        </ContextMenu.Root>,
      )

      expect(paramsOf('positioner').props.shift).toBe(undefined)
    })
  })

  describe('lazy flipping', () => {
    it('the flipped placement locked for a filter menu', async () => {
      await render(
        <Menu.FilterProvider>
          <Menu.Root open>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner data-testid="positioner">
                <Menu.Popup>
                  <Menu.Input aria-label="Filter" />
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>,
      )

      expect(paramsOf('positioner').lazyFlip).toBe('placement')
    })

    it('no lock for a plain menu', async () => {
      await render(
        <Menu.Root open>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner data-testid="positioner">
              <Menu.Popup />
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>,
      )

      expect(paramsOf('positioner').lazyFlip).toBe(false)
    })
  })
})
