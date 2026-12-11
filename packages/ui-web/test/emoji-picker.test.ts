import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { emojiFixture } from '../../ui-core/test/emoji-picker-fixture'
import '../src/emoji-picker/index'

const tick = () => new Promise((resolve) => setTimeout(resolve, 30))

afterEach(() => {
  document.body.innerHTML = ''
})

async function mount(attributes = '') {
  const container = document.createElement('div')
  container.innerHTML = `
    <form>
      <hamur-emoji-picker ${attributes}>
        <hamur-emoji-picker-search><input></hamur-emoji-picker-search>
        <hamur-emoji-picker-viewport>
          <hamur-emoji-picker-list></hamur-emoji-picker-list>
        </hamur-emoji-picker-viewport>
        <hamur-emoji-picker-skin-tone>
          <hamur-emoji-picker-skin-tone-item value="none"><button></button></hamur-emoji-picker-skin-tone-item>
          <hamur-emoji-picker-skin-tone-item value="dark"><button></button></hamur-emoji-picker-skin-tone-item>
        </hamur-emoji-picker-skin-tone>
      </hamur-emoji-picker>
    </form>`
  document.body.append(container)
  const picker = container.querySelector('hamur-emoji-picker') as HTMLElement & Record<string, any>
  picker.data = emojiFixture
  picker.emojiVersion = 15
  picker.virtualized = false
  picker.columns = 5
  await tick()
  return { container, picker }
}

const cells = (container: Element) => [...container.querySelectorAll<HTMLElement>('[role="gridcell"]')]

describe('EmojiPicker', () => {
  it('renders the groups, rows and emoji of its data with one-based indices', async () => {
    const { container } = await mount()
    const list = container.querySelector('hamur-emoji-picker-list')!
    expect(list).toHaveAttribute('role', 'grid')
    expect(list).toHaveAttribute('aria-colcount', '5')
    expect(container.querySelectorAll('[role="rowgroup"]')).toHaveLength(5)
    const first = cells(container)[0]!
    expect(first).toHaveAttribute('aria-label', 'grinning face')
    expect(first).toHaveAttribute('aria-colindex', '1')
    expect(first.textContent).toBe('😀')
    expect(container.querySelector('hamur-emoji-picker-status')).not.toBeNull()
  })

  it('filters by the search and announces the count', async () => {
    const { container } = await mount()
    const input = container.querySelector('hamur-emoji-picker-search input') as HTMLInputElement
    await userEvent.click(input)
    await userEvent.keyboard('pizza')
    await tick()
    expect(cells(container)).toHaveLength(1)
    expect(container.querySelector('hamur-emoji-picker-status')!.textContent).toBe('1 emoji found')
  })

  it('selects an emoji with a click, fires emojiselect and submits the value with the form', async () => {
    const { container, picker } = await mount('selectable name="reaction"')
    const events: any[] = []
    picker.addEventListener('emojiselect', (event) => events.push((event as CustomEvent).detail.emoji))
    const pizza = cells(container).find((cell) => cell.getAttribute('aria-label') === 'pizza')!
    await userEvent.click(pizza)
    await tick()
    expect(events[0]).toMatchObject({ emoji: '🍕', name: 'pizza' })
    expect(pizza).toHaveAttribute('aria-selected', 'true')
    expect([...new FormData(container.querySelector('form')!).entries()]).toEqual([
      ['reaction', '🍕'],
    ])
  })

  it('applies the skin tone to the emoji that have variants', async () => {
    const { container } = await mount()
    const items = container.querySelectorAll<HTMLElement>('hamur-emoji-picker-skin-tone-item button')
    expect(items[0]).toHaveAttribute('aria-checked', 'true')
    await userEvent.click(items[1]!)
    await tick()
    expect(items[1]).toHaveAttribute('aria-checked', 'true')
    const wave = cells(container).find((cell) => cell.getAttribute('aria-label') === 'waving hand')!
    expect(wave.textContent).toBe('👋🏿')
  })

  it('moves into the grid with Down from the search', async () => {
    const { container } = await mount()
    const input = container.querySelector('hamur-emoji-picker-search input') as HTMLInputElement
    await userEvent.click(input)
    await userEvent.keyboard('{ArrowDown}')
    await tick()
    expect(document.activeElement).toBe(cells(container)[0])
  })
})
