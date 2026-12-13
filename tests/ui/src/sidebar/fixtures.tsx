import * as React from 'react'
import { vi } from 'vitest'
import { Sidebar } from '@base-ui/react/sidebar'
import { act, screen } from '@mui/internal-test-utils'

/**
 * Shared by the Sidebar suites. Upstream has no Sidebar: the decision at the end of
 * `docs/design/log/sidebar-research.md` is the spec.
 *
 * `Shell` renders the hero: a Trigger outside the Panel; a Panel with a Header, a Content with a
 * Nav of two Groups (the first with a GroupTrigger and a GroupAction, its items Home (active, with
 * a MenuBadge and a MenuAction) and Inbox; the second with Settings, whose SubmenuTrigger shows a
 * Submenu with Profile and Billing), a Footer and a Close; a ResizeHandle; and a button after the
 * Root. `drawerQuery` is `null` unless the test gives one; `stubDrawer` makes every query match
 * while `matches` is set.
 */
export interface ShellProps {
  rootProps?: Record<string, any>
  groupProps?: Record<string, any>
  itemProps?: Record<string, any>
  submenuItemProps?: Record<string, any>
  close?: boolean
  profileActive?: boolean
}

export function Shell(props: ShellProps) {
  const {
    rootProps = {},
    groupProps = {},
    itemProps = {},
    submenuItemProps = {},
    close = true,
    profileActive = false,
  } = props
  return (
    <div>
      <Sidebar.Root data-testid="root" drawerQuery={null} {...rootProps}>
        <Sidebar.Trigger data-testid="trigger" />
        <Sidebar.Panel data-testid="panel">
          <Sidebar.Header data-testid="header">Acme</Sidebar.Header>
          <Sidebar.Content data-testid="content">
            <Sidebar.Nav data-testid="nav" aria-label="Main">
              <Sidebar.Group data-testid="group" {...groupProps}>
                <Sidebar.GroupLabel data-testid="group-label">Platform</Sidebar.GroupLabel>
                <Sidebar.GroupTrigger data-testid="group-trigger">Toggle</Sidebar.GroupTrigger>
                <Sidebar.GroupAction data-testid="group-action">Add</Sidebar.GroupAction>
                <Sidebar.GroupContent data-testid="group-content">
                  <Sidebar.Menu data-testid="menu">
                    <Sidebar.MenuItem data-testid="item-home" {...itemProps}>
                      <Sidebar.MenuButton data-testid="home" href="#home" active>
                        <Sidebar.MenuLabel>Home</Sidebar.MenuLabel>
                      </Sidebar.MenuButton>
                      <Sidebar.MenuBadge data-testid="badge">3</Sidebar.MenuBadge>
                      <Sidebar.MenuAction data-testid="home-action">More</Sidebar.MenuAction>
                    </Sidebar.MenuItem>
                    <Sidebar.MenuItem data-testid="item-inbox">
                      <Sidebar.MenuButton data-testid="inbox" href="#inbox">
                        <Sidebar.MenuLabel>Inbox</Sidebar.MenuLabel>
                      </Sidebar.MenuButton>
                    </Sidebar.MenuItem>
                  </Sidebar.Menu>
                </Sidebar.GroupContent>
              </Sidebar.Group>
              <Sidebar.Group>
                <Sidebar.GroupLabel>Account</Sidebar.GroupLabel>
                <Sidebar.GroupContent>
                  <Sidebar.Menu>
                    <Sidebar.MenuItem data-testid="item-settings" {...submenuItemProps}>
                      <Sidebar.SubmenuTrigger data-testid="settings">
                        <Sidebar.MenuLabel>Settings</Sidebar.MenuLabel>
                      </Sidebar.SubmenuTrigger>
                      <Sidebar.Submenu data-testid="submenu">
                        <Sidebar.Menu data-testid="submenu-menu">
                          <Sidebar.MenuItem>
                            <Sidebar.MenuButton
                              data-testid="profile"
                              href="#profile"
                              active={profileActive}
                            >
                              <Sidebar.MenuLabel>Profile</Sidebar.MenuLabel>
                            </Sidebar.MenuButton>
                          </Sidebar.MenuItem>
                          <Sidebar.MenuItem>
                            <Sidebar.MenuButton data-testid="billing" href="#billing">
                              <Sidebar.MenuLabel>Billing</Sidebar.MenuLabel>
                            </Sidebar.MenuButton>
                          </Sidebar.MenuItem>
                        </Sidebar.Menu>
                      </Sidebar.Submenu>
                    </Sidebar.MenuItem>
                  </Sidebar.Menu>
                </Sidebar.GroupContent>
              </Sidebar.Group>
            </Sidebar.Nav>
          </Sidebar.Content>
          <Sidebar.Footer data-testid="footer">Account</Sidebar.Footer>
          {close && <Sidebar.Close data-testid="close" />}
        </Sidebar.Panel>
        <Sidebar.ResizeHandle data-testid="handle" />
      </Sidebar.Root>
      <button type="button">after</button>
    </div>
  )
}

export const byId = (id: string) => screen.getByTestId(id)

export async function focus(element: HTMLElement) {
  await act(async () => {
    element.focus()
  })
}

/** Makes every media query match while `matches` is set; returns the setter, which notifies. */
export function stubDrawer(initial: boolean) {
  const listeners = new Set<() => void>()
  let matches = initial
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return matches
    },
    media: query,
    onchange: null,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    addListener: (listener: () => void) => listeners.add(listener),
    removeListener: (listener: () => void) => listeners.delete(listener),
    dispatchEvent: () => false,
  }))
  return async (next: boolean) => {
    matches = next
    await act(async () => {
      for (const listener of Array.from(listeners)) listener()
    })
  }
}

/** The reasons of a change callback's calls. */
export const reasons = (fn: { mock: { calls: any[][] } }) =>
  fn.mock.calls.map((call) => call[1].reason)
