import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/popover/index'

const tick = () => new Promise((resolve) => setTimeout(resolve, 20))

afterEach(() => {
  document.body.innerHTML = ''
})

async function mount(html: string) {
  const container = document.createElement('div')
  container.innerHTML = html
  document.body.append(container)
  await tick()
  return container
}

const content = `
  <hamur-popover-positioner data-testid="positioner">
    <hamur-popover-popup>Content</hamur-popover-popup>
  </hamur-popover-positioner>`

const popover = (root = '', portal = '') =>
  `<hamur-popover id="root" ${root}>
    <hamur-popover-trigger><button type="button">Open</button></hamur-popover-trigger>
    <hamur-popover-portal ${portal}>${content}</hamur-popover-portal>
  </hamur-popover>`

const portalOf = () => document.querySelector('hamur-popover-portal')!
const popup = () => document.querySelector<HTMLElement>('hamur-popover-popup')

describe('Popover', () => {
  it('moves the portal element to the body and takes it back with its root', async () => {
    const container = await mount(popover('default-open'))
    expect(portalOf().parentElement).toBe(document.body)
    expect(popup()).toHaveTextContent('Content')

    container.querySelector('hamur-popover')!.remove()
    await tick()

    expect(portalOf()).toBe(null)
  })

  it('moves the portal element to the container its selector names', async () => {
    await mount(`<div id="box"></div>${popover('default-open', 'container="#box"')}`)
    expect(portalOf().parentElement).toBe(document.getElementById('box'))
  })

  it('puts the outside guards and the owner span where the portal was written while the popup traps no focus', async () => {
    await mount(popover())
    const root = document.getElementById('root')!
    const trigger = root.querySelector('hamur-popover-trigger')
    expect(root.lastElementChild).toBe(trigger)

    await userEvent.click(document.querySelector('button')!)
    await tick()

    const [before, owner, after] = [...root.children].slice(1)
    expect(before).toHaveAttribute('data-type', 'outside')
    expect(owner).toHaveAttribute('aria-owns', portalOf().id)
    expect(after).toHaveAttribute('data-type', 'outside')
    expect(portalOf().nextElementSibling).toBe(null)

    await userEvent.keyboard('{Escape}')
    await tick()

    expect(popup()).toBe(null)
    expect(root.lastElementChild).toBe(trigger)
  })

  it('keeps a Positioner written without the portal element in place', async () => {
    const container = await mount(`<hamur-popover default-open>${content}</hamur-popover>`)
    const positioner = container.querySelector('hamur-popover-positioner')!
    expect(positioner.parentElement).toBe(container.querySelector('hamur-popover'))
    expect(popup()).toHaveTextContent('Content')
  })

  it('opens the root a trigger outside it names with `for`', async () => {
    await mount(
      `<hamur-popover-trigger for="root"><button type="button">Elsewhere</button></hamur-popover-trigger>
      <hamur-popover id="root"><hamur-popover-portal>${content}</hamur-popover-portal></hamur-popover>`,
    )
    expect(popup()).toBe(null)

    await userEvent.click(document.querySelector('button')!)
    await tick()

    expect(popup()).toHaveTextContent('Content')
    expect(document.querySelector('button')).toHaveAttribute('aria-expanded', 'true')
  })

  it('dispatches `openchange` with the value and the reason', async () => {
    await mount(popover())
    const changes: string[] = []
    document.querySelector('hamur-popover')!.addEventListener('openchange', (event) => {
      const { value, details } = (event as CustomEvent).detail
      changes.push(`${value}:${details.reason}`)
    })

    await userEvent.click(document.querySelector('button')!)
    await tick()
    await userEvent.click(document.querySelector('button')!)
    await tick()

    expect(changes).toEqual(['true:trigger-press', 'false:trigger-press'])
  })
})
