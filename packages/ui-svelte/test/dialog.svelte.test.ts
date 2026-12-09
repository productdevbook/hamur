import { mount, tick, unmount } from 'svelte'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Component } from 'svelte'
import DialogDetachedFixture from './fixtures/DialogDetachedFixture.svelte'
import DialogFixture from './fixtures/DialogFixture.svelte'
import DialogNestedFixture from './fixtures/DialogNestedFixture.svelte'

const cleanups: (() => void)[] = []
afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup())
})

async function render<Props extends Record<string, any>>(
  component: Component<Props>,
  props: Props = {} as Props,
) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(component, { target: container, props })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await settle()
  return { container }
}

const settle = async () => {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 0))
}

/** Polls until `condition` holds. */
async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

describe('Svelte Dialog', () => {
  it('opens, labels the popup, and closes returning focus to the trigger', async () => {
    const onOpenChange = vi.fn()
    await render(DialogFixture, { rootProps: { onOpenChange } })
    const trigger = byId('trigger')!
    expect(byId('popup')).toBe(null)

    trigger.focus()
    trigger.click()
    await until(() => byId('popup') != null)
    const popup = byId('popup')!
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(popup.getAttribute('role')).toBe('dialog')
    expect(popup.getAttribute('aria-labelledby')).toBe(document.querySelector('h2')!.id)
    expect(popup.getAttribute('aria-describedby')).toBe(document.querySelector('p')!.id)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    await until(() => document.activeElement === byId('close'))
    expect(document.activeElement).toBe(byId('close'))

    byId('close')!.click()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
    await until(() => document.activeElement === trigger)
    expect(document.activeElement).toBe(trigger)
  })

  it('portals the popup into document.body, outside the component DOM', async () => {
    const { container } = await render(DialogFixture, { rootProps: { defaultOpen: true } })
    await until(() => byId('popup') != null)
    const popup = byId('popup')!
    expect(container.contains(popup)).toBe(false)
    expect(popup.closest('[data-base-ui-portal]')!.parentElement).toBe(document.body)
  })

  it('removes the portal node when it unmounts', async () => {
    await render(DialogFixture, { rootProps: { defaultOpen: true } })
    await until(() => byId('popup') != null)
    expect(document.querySelectorAll('[data-base-ui-portal]').length).toBe(1)
    cleanups.splice(0).forEach((cleanup) => cleanup())
    expect(document.querySelectorAll('[data-base-ui-portal]').length).toBe(0)
  })

  it('closes on Escape', async () => {
    await render(DialogFixture, { rootProps: { defaultOpen: true } })
    await until(() => byId('popup') != null)
    await settle()
    byId('popup')!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    )
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('does not close when the change is canceled', async () => {
    const onOpenChange = vi.fn((_open: boolean, details: { cancel(): void }) => details.cancel())
    await render(DialogFixture, { rootProps: { defaultOpen: true, onOpenChange } })
    await until(() => byId('popup') != null)
    byId('popup')!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    )
    await settle()
    expect(onOpenChange).toHaveBeenCalled()
    expect(byId('popup')).not.toBe(null)
  })

  it('follows a controlled open prop', async () => {
    const props = $state({ rootProps: { open: false } as Record<string, any> })
    await render(DialogFixture, props)
    byId('trigger')!.click()
    await settle()
    expect(byId('popup')).toBe(null)
    props.rootProps = { open: true }
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBe(null)
    props.rootProps = { open: false }
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('renders a backdrop and an inert internal backdrop for a modal dialog', async () => {
    await render(DialogFixture, { rootProps: { defaultOpen: true } })
    await until(() => byId('popup') != null)
    expect(byId('backdrop')).not.toBe(null)
    expect(byId('backdrop')!.getAttribute('role')).toBe('presentation')
    expect(
      document.querySelector('[data-base-ui-portal] > [role="presentation"][style*="inset"]'),
    ).not.toBe(null)
  })

  it('does not render the internal backdrop when it is not modal', async () => {
    await render(DialogFixture, { rootProps: { defaultOpen: true, modal: false } })
    await until(() => byId('popup') != null)
    expect(
      document.querySelector('[data-base-ui-portal] > [role="presentation"][style*="inset"]'),
    ).toBe(null)
  })

  it('keeps the portal mounted with keepMounted', async () => {
    await render(DialogFixture, { portalProps: { keepMounted: true } })
    expect(byId('popup')).not.toBe(null)
    expect(byId('popup')!.hasAttribute('hidden')).toBe(true)
    byId('trigger')!.click()
    await until(() => !byId('popup')!.hasAttribute('hidden'))
    expect(byId('popup')!.hasAttribute('hidden')).toBe(false)
  })

  it('opens from a detached trigger with its payload', async () => {
    let handle: any
    await render(DialogDetachedFixture, { exposeHandle: (value: any) => (handle = value) })
    byId('detached')!.click()
    await until(() => byId('popup') != null)
    expect(byId('popup')!.textContent).toBe('one')
    handle.close()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('reports nested dialogs on the parent popup', async () => {
    await render(DialogNestedFixture)
    await until(() => byId('outer') != null)
    expect(byId('outer')!.hasAttribute('data-nested-dialog-open')).toBe(false)
    byId('inner-trigger')!.click()
    await until(() => byId('inner') != null)
    await until(() => byId('outer')!.hasAttribute('data-nested-dialog-open'))
    expect(byId('outer')!.hasAttribute('data-nested-dialog-open')).toBe(true)
    expect(byId('outer')!.style.getPropertyValue('--nested-dialogs')).toBe('1')
    byId('inner-close')!.click()
    await until(() => byId('inner') == null)
    await until(() => !byId('outer')!.hasAttribute('data-nested-dialog-open'))
    expect(byId('outer')!.hasAttribute('data-nested-dialog-open')).toBe(false)
  })

  it('spreads render props onto the popup element', async () => {
    await render(DialogFixture, { rootProps: { defaultOpen: true } })
    await until(() => byId('popup') != null)
    expect(byId('popup')!.tagName).toBe('DIV')
  })

  it('closes on an outside press of a non-modal dialog and ignores presses inside', async () => {
    const onOpenChange = vi.fn()
    await render(DialogFixture, { rootProps: { defaultOpen: true, modal: false, onOpenChange } })
    await until(() => byId('popup') != null)
    await settle()
    const user = userEvent.setup()
    await user.click(byId('popup')!)
    await settle()
    expect(onOpenChange).not.toHaveBeenCalled()
    await user.click(document.body)
    await until(() => byId('popup') == null)
    expect(onOpenChange.mock.calls[0][0]).toBe(false)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('outside-press')
  })

  it('does not close on an outside press with disablePointerDismissal', async () => {
    const onOpenChange = vi.fn()
    await render(DialogFixture, {
      rootProps: { defaultOpen: true, modal: false, disablePointerDismissal: true, onOpenChange },
    })
    await until(() => byId('popup') != null)
    await settle()
    await userEvent.setup().click(document.body)
    await settle()
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(byId('popup')).not.toBe(null)
  })

  it('keeps focus inside a modal dialog when tabbing', async () => {
    await render(DialogFixture, { rootProps: { defaultOpen: true } })
    await until(() => document.activeElement === byId('close'))
    const user = userEvent.setup()
    await user.tab()
    await settle()
    expect(byId('popup')!.contains(document.activeElement)).toBe(true)
    await user.tab({ shift: true })
    await settle()
    expect(byId('popup')!.contains(document.activeElement)).toBe(true)
  })
})

describe('Svelte Dialog markup parity with upstream', () => {
  it('places the outside guards and the owner after a portal into their own parent, and again on reopening', async () => {
    const target = document.createElement('div')
    document.body.append(target)
    const app = mount(DialogFixture, {
      target,
      props: { rootProps: { modal: false }, portalProps: { container: target } },
    })
    cleanups.push(() => {
      unmount(app)
      target.remove()
    })
    await settle()
    for (const round of [1, 2]) {
      byId('trigger')!.click()
      await until(() => byId('popup') != null)
      await settle()
      const portal = target.querySelector('[data-base-ui-portal]')!
      const siblings = Array.from(target.children)
      const after = siblings.slice(siblings.indexOf(portal) + 1)
      expect(
        after.map((el) => el.getAttribute('data-type') ?? el.getAttribute('aria-owns')),
      ).toEqual(['outside', portal.id, 'outside'])
      if (round === 1) {
        byId('close')!.click()
        await until(() => byId('popup') == null)
        await settle()
        expect(target.querySelector('[data-base-ui-focus-guard]')).toBe(null)
      }
    }
  })

  it('writes the internal backdrop style through the object model, without a duplicated alias', async () => {
    await render(DialogFixture, { rootProps: { defaultOpen: true, modal: true } })
    await until(() => byId('popup') != null)
    const internal = byId('popup')!
      .closest('[data-base-ui-portal]')!
      .querySelector<HTMLElement>('[role="presentation"][data-base-ui-inert]')!
    expect(internal.style.position).toBe('fixed')
    expect(
      internal.style.userSelect || internal.style.getPropertyValue('-webkit-user-select'),
    ).toBe('none')
    expect(internal.getAttribute('style')).not.toContain('inset: 0;')
  })
})
