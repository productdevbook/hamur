import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/menu/index'
import '../src/menubar/index'

const tick = () => new Promise((resolve) => setTimeout(resolve, 30))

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

const menu = (name: string, items = '') => `
  <hamur-menu>
    <hamur-menu-trigger><button type="button" data-testid="${name}-trigger">${name}</button></hamur-menu-trigger>
    <hamur-menu-portal>
      <hamur-menu-positioner data-testid="${name}-menu">
        <hamur-menu-popup>${items || `<hamur-menu-item data-testid="${name}-item">Open</hamur-menu-item>`}</hamur-menu-popup>
      </hamur-menu-positioner>
    </hamur-menu-portal>
  </hamur-menu>`

describe('Menu', () => {
  it('opens from its trigger and renders the items written inside the popup', async () => {
    await mount(menu('file'))
    expect(document.querySelector('hamur-menu-item')).toBeNull()
    await userEvent.click(document.querySelector('button')!)
    await tick()
    const item = document.querySelector('hamur-menu-item')!
    expect(item).toHaveAttribute('role', 'menuitem')
    expect(item).toHaveTextContent('Open')
  })

  it('matches a renamed hidden item when the controlled query changes', async () => {
    const items = `<hamur-menu-input><input aria-label="Filter"></hamur-menu-input>
      <hamur-menu-list>
        <hamur-menu-item>Rename</hamur-menu-item>
        <hamur-menu-item>Delete</hamur-menu-item>
      </hamur-menu-list>`
    await mount(`<hamur-menu-filter-provider>${menu('file', items)}</hamur-menu-filter-provider>`)
    const provider = document.querySelector('hamur-menu-filter-provider')!
    await userEvent.click(document.querySelector('button')!)
    await tick()
    const [rename, remove] = document.querySelectorAll('hamur-menu-item')
    const label = rename.firstChild!
    provider.value = 'del'
    await tick()
    expect(rename).not.toBeVisible()
    expect(remove).toBeVisible()
    label.textContent = 'Duplicate'
    provider.value = 'dup'
    await tick()
    expect(rename).toHaveTextContent('Duplicate')
    expect(rename).toBeVisible()
    expect(remove).not.toBeVisible()
  })

  it('opens a submenu written inside the popup', async () => {
    await mount(
      menu(
        'file',
        `<hamur-menu-item>Open</hamur-menu-item>
        <hamur-menu-submenu-root>
          <hamur-menu-submenu-trigger>Share</hamur-menu-submenu-trigger>
          <hamur-menu-portal>
            <hamur-menu-positioner><hamur-menu-popup>
              <hamur-menu-item data-testid="email">Email</hamur-menu-item>
            </hamur-menu-popup></hamur-menu-positioner>
          </hamur-menu-portal>
        </hamur-menu-submenu-root>`,
      ),
    )
    await userEvent.click(document.querySelector('button')!)
    await tick()
    const trigger = document.querySelector('hamur-menu-submenu-trigger')!
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu')
    await userEvent.hover(trigger)
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(document.querySelector('[data-testid=email]')).not.toBeNull()
  })
})

describe('Menubar', () => {
  it('holds the menus written inside it and makes their triggers its items', async () => {
    await mount(`<hamur-menubar>${menu('file')}${menu('edit')}</hamur-menubar>`)
    const triggers = [...document.querySelectorAll('button')]
    expect(triggers).toHaveLength(2)
    expect(triggers.map((trigger) => trigger.getAttribute('role'))).toEqual([
      'menuitem',
      'menuitem',
    ])
    expect(triggers.map((trigger) => trigger.getAttribute('tabindex'))).toEqual(['0', '-1'])
  })
})

describe('Menu items', () => {
  it('reports a checkbox item and a radio group as events', async () => {
    await mount(
      menu(
        'file',
        `<hamur-menu-checkbox-item data-testid="grid">Grid</hamur-menu-checkbox-item>
        <hamur-menu-radio-group>
          <hamur-menu-radio-item value="a">A</hamur-menu-radio-item>
          <hamur-menu-radio-item value="b" data-testid="b">B</hamur-menu-radio-item>
        </hamur-menu-radio-group>`,
      ),
    )
    const checked: boolean[] = []
    const values: unknown[] = []
    await userEvent.click(document.querySelector('button')!)
    await tick()
    document
      .querySelector('[data-testid=grid]')!
      .addEventListener('checkedchange', (event) =>
        checked.push((event as CustomEvent).detail.value),
      )
    document
      .querySelector('hamur-menu-radio-group')!
      .addEventListener('valuechange', (event) => values.push((event as CustomEvent).detail.value))
    await tick()
    await userEvent.click(document.querySelector('[data-testid=grid]')!)
    await tick()
    expect(checked).toEqual([true])
    await userEvent.click(document.querySelector('[data-testid=b]')!)
    await tick()
    expect(values).toEqual(['b'])
    expect(document.querySelector('[data-testid=b]')).toHaveAttribute('aria-checked', 'true')
  })

  it('names a group by its label', async () => {
    await mount(
      menu(
        'file',
        `<hamur-menu-group>
          <hamur-menu-group-label>View</hamur-menu-group-label>
          <hamur-menu-item>Zoom</hamur-menu-item>
        </hamur-menu-group>`,
      ),
    )
    await userEvent.click(document.querySelector('button')!)
    await tick()
    const group = document.querySelector('hamur-menu-group')!
    const label = document.querySelector('hamur-menu-group-label')!
    expect(label.id).not.toBe('')
    expect(group).toHaveAttribute('aria-labelledby', label.id)
  })
})
