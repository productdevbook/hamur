import { describe, expect, it } from 'vitest'
import { Menu } from '../../src/menu'
import { act, defineComponent, Fragment, h, isJSDOM, render, screen, waitFor } from './helpers'

// Slimmed (BN-355) to the titles only this translation covers: the neutral run skips both
// (`packages/ui-svelte/test/neutral/divergences.ts`); the rest of upstream's file runs there.
describe('<Menu.LinkItem />', () => {
  describe('rendering links', () => {
    // React: `react-router` (`MemoryRouter`, `Routes`, `Link`, `useLocation`). Svelte: a minimal
    // in-memory router with the same observable behavior. `Link` is an anchor whose click handler
    // runs the handlers it was given (the Base UI ones arrive through `render` props) and then
    // navigates without a page load, like react-router's `Link`.
    const createApp = (label1: string, label2: string) =>
      defineComponent(() => {
        let pathname = $state('/')

        const link = (to: string) => (props: any) =>
          h('a', {
            ...props,
            href: to,
            onclick: (event: MouseEvent) => {
              props.onclick?.(event)
              if (!event.defaultPrevented) {
                event.preventDefault()
                pathname = to
              }
            },
          })

        return () =>
          h(Fragment, null, [
            pathname === '/' ? h('div', null, 'page one') : h('div', null, 'page two'),
            h('div', { 'data-testid': 'location' }, pathname),
            h(Menu.Root, { open: true }, () =>
              h(Menu.Portal, null, () =>
                h(Menu.Positioner, null, () =>
                  h(Menu.Popup, null, () => [
                    h(Menu.LinkItem, { render: link('/') }, () => label1),
                    h(Menu.LinkItem, { render: link('/two') }, () => label2),
                  ]),
                ),
              ),
            ),
          ])
      })

    const RouterApp = createApp('link 1', 'link 2')
    const TypeaheadApp = createApp('Item One', 'Item Two')

    it.skipIf(isJSDOM)('react-router <Link> activates with Enter and Space', async () => {
      const { user } = await render(() => h(RouterApp))

      const [link1, link2] = screen.getAllByRole('menuitem')

      const locationDisplay = screen.getByTestId('location')

      expect(screen.getByText(/page one/i)).not.toBe(null)

      expect(locationDisplay).toHaveTextContent('/')

      await act(async () => {
        link2.focus()
      })

      await waitFor(() => {
        expect(link2).toHaveFocus()
      })

      await user.keyboard('[Enter]')

      expect(locationDisplay).toHaveTextContent('/two')

      expect(screen.getByText(/page two/i)).not.toBe(null)

      await act(async () => {
        link1.focus()
      })

      await waitFor(() => {
        expect(link1).toHaveFocus()
      })

      await user.keyboard('[Enter]')

      expect(screen.getByText(/page one/i)).not.toBe(null)

      expect(locationDisplay).toHaveTextContent('/')

      await act(async () => {
        link2.focus()
      })

      await waitFor(() => {
        expect(link2).toHaveFocus()
      })

      await user.keyboard('[Space]')

      expect(locationDisplay).toHaveTextContent('/two')

      expect(screen.getByText(/page two/i)).not.toBe(null)

      await act(async () => {
        link1.focus()
      })

      await waitFor(() => {
        expect(link1).toHaveFocus()
      })

      await user.keyboard('[Space]')

      expect(screen.getByText(/page one/i)).not.toBe(null)

      expect(locationDisplay).toHaveTextContent('/')
    })

    it.skipIf(isJSDOM)(
      'does not navigate when Space is pressed during an active typeahead session',
      async () => {
        const { user } = await render(() => h(TypeaheadApp))

        const [link1, link2] = screen.getAllByRole('menuitem')
        const locationDisplay = screen.getByTestId('location')

        await act(async () => {
          link1.focus()
        })

        await waitFor(() => {
          expect(link1).toHaveFocus()
        })

        await user.keyboard('Item T')

        await waitFor(() => {
          expect(link2).toHaveFocus()
        })

        expect(locationDisplay).toHaveTextContent('/')

        await user.keyboard('[Space]')
        expect(locationDisplay).toHaveTextContent('/')
      },
    )
  })
})
