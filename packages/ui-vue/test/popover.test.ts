import { afterEach, describe, expect, it } from 'vitest'
import { Fragment, createApp, h } from 'vue'
import { configure, screen, waitFor } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import '@testing-library/jest-dom/vitest'
import { Popover } from '../src/popover'

configure({ asyncUtilTimeout: 4000 })

const cleanups: Array<() => void> = []
afterEach(() => {
  while (cleanups.length) {
    cleanups.pop()!()
  }
})

function mount(render: (host: HTMLElement) => any) {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({ render: () => render(host) })
  app.mount(host)
  cleanups.push(() => {
    app.unmount()
    host.remove()
  })
  return host
}

describe('Vue Popover opened by hover, then clicked', () => {
  it('leaves the guards and owner that the click adds unmarked, after the portal node', async () => {
    const user = userEvent.setup()
    const host = mount((container) =>
      h(Fragment, [
        // Before the popover: React appends the guards after the portal node only when nothing
        // it rendered follows them.
        h('button', { 'data-testid': 'outside' }, 'Outside'),
        h(Popover.Root, { modal: false }, () => [
          h(
            Popover.Trigger,
            { 'data-testid': 'trigger', openOnHover: true, delay: 20 },
            () => 'Open',
          ),
          // Into the element the popover is declared in, like the portal does in the parity demo.
          h(Popover.Portal, { container }, () => [
            h(Popover.Positioner, null, () => [
              h(Popover.Popup, { 'data-testid': 'popup' }, () => 'Content'),
            ]),
          ]),
        ]),
      ]),
    )
    const trigger = screen.getByTestId('trigger')

    await user.hover(trigger)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
    // A hover-opened popup has no focus manager yet, so no guards.
    expect(host.querySelectorAll('[data-base-ui-focus-guard]')).toHaveLength(0)

    await user.click(trigger)
    await waitFor(() =>
      expect(host.querySelectorAll('[data-base-ui-focus-guard][data-type="outside"]')).toHaveLength(
        2,
      ),
    )
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'))

    // Upstream marks before the guards and owner that the click adds exist.
    const outsideGuards = host.querySelectorAll('[data-base-ui-focus-guard][data-type="outside"]')
    const owner = host.querySelector('[aria-owns]')
    expect(owner).not.toBe(null)
    for (const element of [...outsideGuards, owner!]) {
      expect(element).not.toHaveAttribute('data-base-ui-inert')
    }
    // The sibling that was already there is marked.
    expect(screen.getByTestId('outside')).toHaveAttribute('data-base-ui-inert')

    // The trigger's guard mounted after the portal node, so it follows the node and comes
    // before the outside guards.
    const portal = host.querySelector('[data-base-ui-portal]')!
    const triggerGuard = portal.nextElementSibling!
    expect(triggerGuard).toHaveAttribute('data-base-ui-focus-guard')
    expect(triggerGuard).not.toHaveAttribute('data-type')
    expect(triggerGuard.nextElementSibling).toBe(outsideGuards[0])
  })
})
