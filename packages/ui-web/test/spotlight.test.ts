import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/spotlight/index'

const ITEMS = [
  { value: 'Navigation', items: ['Go to Dashboard', 'Go to Settings'] },
  { value: 'Actions', items: ['Create project', 'Keep open'] },
]

const tick = () => new Promise((resolve) => setTimeout(resolve, 30))

afterEach(() => {
  document.body.innerHTML = ''
})

async function mount(attributes = '', statusAttributes = '') {
  const container = document.createElement('div')
  container.innerHTML = `
    <style>hamur-spotlight-popup,hamur-spotlight-list,hamur-spotlight-group,hamur-spotlight-item,hamur-spotlight-group-label{display:block}hamur-spotlight-popup{position:fixed;top:20px;left:20px;z-index:10;background:#fff}</style>
    <hamur-spotlight ${attributes}>
      <hamur-spotlight-trigger><button type="button" id="open">Open</button></hamur-spotlight-trigger>
      <hamur-spotlight-portal>
        <hamur-spotlight-popup id="popup">
          <hamur-spotlight-title>Commands</hamur-spotlight-title>
          <label>Search <hamur-spotlight-input><input /></hamur-spotlight-input></label>
          <hamur-spotlight-empty><div>No commands match.</div></hamur-spotlight-empty>
          <hamur-spotlight-list>
            <hamur-spotlight-group>
              <hamur-spotlight-group-label>Navigation</hamur-spotlight-group-label>
              <hamur-spotlight-item value="Go to Dashboard">Go to Dashboard</hamur-spotlight-item>
              <hamur-spotlight-item value="Go to Settings">Go to Settings</hamur-spotlight-item>
            </hamur-spotlight-group>
            <hamur-spotlight-group>
              <hamur-spotlight-group-label>Actions</hamur-spotlight-group-label>
              <hamur-spotlight-item value="Create project">Create project</hamur-spotlight-item>
              <hamur-spotlight-item value="Keep open" close-on-click="false">Keep open</hamur-spotlight-item>
            </hamur-spotlight-group>
          </hamur-spotlight-list>
          <hamur-spotlight-status ${statusAttributes}><div id="status">Results</div></hamur-spotlight-status>
          <hamur-spotlight-close><button type="button">Close</button></hamur-spotlight-close>
        </hamur-spotlight-popup>
      </hamur-spotlight-portal>
    </hamur-spotlight>`
  document.body.append(container)
  ;(container.querySelector('hamur-spotlight') as any).items = ITEMS
  await tick()
  return container
}

const item = (index: number) => document.querySelectorAll('hamur-spotlight-item')[index]
const input = () => document.querySelector<HTMLInputElement>('hamur-spotlight-input input')
const root = () => document.querySelector('hamur-spotlight')!

describe('Spotlight command parts', () => {
  it('renders the input as an expanded list combobox that controls the listbox, and the items as options', async () => {
    await mount()
    expect(input()).toBeNull()
    await userEvent.click(document.querySelector('#open')!)
    await tick()
    expect(input()).toHaveAttribute('role', 'combobox')
    expect(input()).toHaveAttribute('aria-expanded', 'true')
    expect(input()).toHaveAttribute(
      'aria-controls',
      document.querySelector('hamur-spotlight-list')!.id,
    )
    expect(document.querySelector('hamur-spotlight-list')).toHaveAttribute('role', 'listbox')
    expect(
      [...document.querySelectorAll('hamur-spotlight-item')].map((item) =>
        item.getAttribute('role'),
      ),
    ).toEqual(['option', 'option', 'option', 'option'])
  })

  it('highlights the first command on open, moves with the arrow keys and writes aria-selected on it only', async () => {
    await mount()
    await userEvent.click(document.querySelector('#open')!)
    await tick()
    expect(input()).toHaveFocus()
    expect(item(0)).toHaveAttribute('aria-selected', 'true')
    expect(document.querySelectorAll('[aria-selected="true"]')).toHaveLength(1)
    await userEvent.keyboard('{ArrowDown}')
    await tick()
    expect(item(1)).toHaveAttribute('aria-selected', 'true')
    expect(document.querySelectorAll('[aria-selected="true"]')).toHaveLength(1)
    expect(input()).toHaveAttribute('aria-activedescendant', item(1).id)
  })

  it('filters the commands by the query and shows the Empty only when nothing matches', async () => {
    await mount()
    await userEvent.click(document.querySelector('#open')!)
    await tick()
    expect(document.querySelector('hamur-spotlight-empty')).toBeEmptyDOMElement()
    await userEvent.keyboard('cre')
    await tick()
    expect(document.querySelectorAll('hamur-spotlight-item')).toHaveLength(1)
    expect(document.querySelector('hamur-spotlight-empty')).toBeEmptyDOMElement()
    await userEvent.keyboard('zzz')
    await tick()
    expect(document.querySelectorAll('hamur-spotlight-item')).toHaveLength(0)
    expect(document.querySelector('hamur-spotlight-empty')).toHaveTextContent('No commands match.')
  })

  it('runs the highlighted command on Enter and closes the palette with item-press', async () => {
    await mount()
    const reasons: string[] = []
    root().addEventListener('openchange', (event) => {
      reasons.push((event as CustomEvent).detail.details.reason)
    })
    await userEvent.click(document.querySelector('#open')!)
    await tick()
    await userEvent.keyboard('{ArrowDown}{Enter}')
    await tick()
    expect(reasons).toEqual(['trigger-press', 'item-press'])
    expect(input()).toBeNull()
  })

  it('keeps the palette open for an item with close-on-click false', async () => {
    await mount()
    await userEvent.click(document.querySelector('#open')!)
    await tick()
    await userEvent.click(item(3))
    await tick()
    expect(input()).not.toBeNull()
  })

  it('starts with an empty query each time it opens', async () => {
    await mount()
    await userEvent.click(document.querySelector('#open')!)
    await tick()
    await userEvent.keyboard('cre')
    await tick()
    expect(input()!.value).toBe('cre')
    await userEvent.keyboard('{Escape}')
    await tick()
    expect(input()).toBeNull()
    await userEvent.click(document.querySelector('#open')!)
    await tick()
    expect(input()!.value).toBe('')
  })

  it('renders the Status content only once the query has held for its delay', async () => {
    await mount('', 'delay="120"')
    await userEvent.click(document.querySelector('#open')!)
    await tick()
    expect(document.querySelector('hamur-spotlight-status')).toBeEmptyDOMElement()
    await userEvent.keyboard('go')
    await tick()
    expect(document.querySelector('hamur-spotlight-status')).toBeEmptyDOMElement()
    await new Promise((resolve) => setTimeout(resolve, 200))
    expect(document.querySelector('#status')).toHaveTextContent('Results')
  })

  it('labels each group with its label and renders the commands as options', async () => {
    await mount()
    await userEvent.click(document.querySelector('#open')!)
    await tick()
    const groups = [...document.querySelectorAll('hamur-spotlight-group')]
    expect(groups.map((group) => group.getAttribute('role'))).toEqual(['group', 'group'])
    for (const group of groups) {
      const label = group.querySelector('hamur-spotlight-group-label')!
      expect(group.getAttribute('aria-labelledby')).toBe(label.id)
    }
  })

  it('waits one second by default before the Status content shows', async () => {
    await mount()
    await userEvent.click(document.querySelector('#open')!)
    await tick()
    await userEvent.keyboard('go')
    await new Promise((resolve) => setTimeout(resolve, 600))
    expect(document.querySelector('hamur-spotlight-status')).toBeEmptyDOMElement()
    await new Promise((resolve) => setTimeout(resolve, 700))
    expect(document.querySelector('#status')).toHaveTextContent('Results')
  })

  it('keeps the palette open when openchange cancels the item-press close', async () => {
    await mount()
    root().addEventListener('openchange', (event) => {
      const { details } = (event as CustomEvent).detail
      if (details.reason === 'item-press') details.cancel()
    })
    await userEvent.click(document.querySelector('#open')!)
    await tick()
    await userEvent.click(item(0))
    await tick()
    expect(input()).not.toBeNull()
  })
})
