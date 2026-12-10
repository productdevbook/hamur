import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/navigation-menu/index'
import '../src/context-menu/index'

const tick = () => new Promise((resolve) => setTimeout(resolve, 60))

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

describe('NavigationMenu', () => {
  const navigation = `
    <hamur-navigation-menu>
      <hamur-navigation-menu-list>
        <hamur-navigation-menu-item value="guides">
          <hamur-navigation-menu-trigger><button type="button">Guides</button></hamur-navigation-menu-trigger>
          <hamur-navigation-menu-content data-testid="content">
            <hamur-navigation-menu-link><a href="#quick">Quick start</a></hamur-navigation-menu-link>
          </hamur-navigation-menu-content>
        </hamur-navigation-menu-item>
      </hamur-navigation-menu-list>
      <hamur-navigation-menu-portal>
        <hamur-navigation-menu-positioner>
          <hamur-navigation-menu-popup>
            <hamur-navigation-menu-viewport data-testid="viewport"></hamur-navigation-menu-viewport>
          </hamur-navigation-menu-popup>
        </hamur-navigation-menu-positioner>
      </hamur-navigation-menu-portal>
    </hamur-navigation-menu>`

  it('moves the content of the open item into the viewport and out of the document', async () => {
    const container = await mount(navigation)
    expect(document.querySelector('[data-testid=content]')).toBeNull()
    await userEvent.click(container.querySelector('button')!)
    await tick()
    const viewport = document.querySelector('[data-testid=viewport]')!
    const content = viewport.querySelector('[data-testid=content]')!
    expect(content).toHaveTextContent('Quick start')
    await userEvent.click(container.ownerDocument.body)
    await tick()
    expect(content.isConnected).toBe(false)
    expect(document.querySelector('[data-testid=content]')).toBeNull()
  })

  it('reports the open item as a valuechange event', async () => {
    const container = await mount(navigation)
    const values: unknown[] = []
    container
      .querySelector('hamur-navigation-menu')!
      .addEventListener('valuechange', (event) => values.push((event as CustomEvent).detail.value))
    await userEvent.click(container.querySelector('button')!)
    await tick()
    expect(values).toEqual(['guides'])
  })
})

describe('ContextMenu', () => {
  it('opens its menu on a context menu event', async () => {
    const container = await mount(`
      <hamur-context-menu>
        <hamur-context-menu-trigger data-testid="area">Right click</hamur-context-menu-trigger>
        <hamur-context-menu-portal>
          <hamur-context-menu-positioner>
            <hamur-context-menu-popup><hamur-context-menu-item>Back</hamur-context-menu-item></hamur-context-menu-popup>
          </hamur-context-menu-positioner>
        </hamur-context-menu-portal>
      </hamur-context-menu>`)
    expect(document.querySelector('hamur-context-menu-item')).toBeNull()
    container.querySelector('[data-testid=area]')!.dispatchEvent(
      new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: 20,
        clientY: 20,
      }),
    )
    await tick()
    expect(document.querySelector('hamur-context-menu-item')).toHaveAttribute('role', 'menuitem')
  })
})
