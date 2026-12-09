import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/listbox/index'
import '../src/select/index'
import '../src/combobox/index'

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

const entries = (form: HTMLFormElement) => [...new FormData(form).entries()]

describe('Listbox', () => {
  it('reads the value of an item from its attribute and submits it with the form', async () => {
    const page = await mount(`
      <form>
        <hamur-listbox name="fruit" aria-label="Fruit" multiple>
          <hamur-listbox-item value="apple">Apple</hamur-listbox-item>
          <hamur-listbox-item value="banana">Banana</hamur-listbox-item>
        </hamur-listbox>
      </form>`)
    const items = page.querySelectorAll('hamur-listbox-item')
    await userEvent.click(items[0])
    await userEvent.click(items[1])
    await tick()
    expect(items[0]).toHaveAttribute('aria-selected', 'true')
    expect(entries(page.querySelector('form')!)).toEqual([
      ['fruit', 'apple'],
      ['fruit', 'banana'],
    ])
    expect(page.querySelector('input')).toBeNull()
  })
})

describe('Select', () => {
  it('shows the label of the selected item and submits its value under the name', async () => {
    const page = await mount(`
      <form>
        <hamur-select name="apple" default-open>
          <hamur-select-trigger><button type="button"><hamur-select-value placeholder="Pick"></hamur-select-value></button></hamur-select-trigger>
          <hamur-select-portal>
            <hamur-select-positioner>
              <hamur-select-popup>
                <hamur-select-list>
                  <hamur-select-item value="gala"><hamur-select-item-text>Gala</hamur-select-item-text></hamur-select-item>
                  <hamur-select-item value="fuji"><hamur-select-item-text>Fuji</hamur-select-item-text></hamur-select-item>
                </hamur-select-list>
              </hamur-select-popup>
            </hamur-select-positioner>
          </hamur-select-portal>
        </hamur-select>
      </form>`)
    const root = page.querySelector('hamur-select') as unknown as HTMLElement & { items: unknown }
    root.items = [
      { value: 'gala', label: 'Gala' },
      { value: 'fuji', label: 'Fuji' },
    ]
    await tick()
    expect(page.querySelector('hamur-select-value')).toHaveTextContent('Pick')
    await userEvent.click(document.querySelector('hamur-select-item[value=fuji]')!)
    await tick()
    expect(page.querySelector('hamur-select-value')).toHaveTextContent('Fuji')
    expect(entries(page.querySelector('form')!)).toEqual([['apple', 'fuji']])
  })
})

describe('Select indicators', () => {
  it('shows the indicator of the selected item alone and follows the selection', async () => {
    await mount(`
      <hamur-select default-open>
        <hamur-select-trigger><button type="button"><hamur-select-value></hamur-select-value></button></hamur-select-trigger>
        <hamur-select-portal>
          <hamur-select-positioner>
            <hamur-select-popup>
              <hamur-select-list>
                <hamur-select-item value="gala"><hamur-select-item-indicator>*</hamur-select-item-indicator>Gala</hamur-select-item>
                <hamur-select-item value="fuji"><hamur-select-item-indicator>*</hamur-select-item-indicator>Fuji</hamur-select-item>
                <hamur-select-item value="honeycrisp"><hamur-select-item-indicator>*</hamur-select-item-indicator>Honeycrisp</hamur-select-item>
              </hamur-select-list>
            </hamur-select-popup>
          </hamur-select-positioner>
        </hamur-select-portal>
      </hamur-select>`)
    await tick()
    const shown = () =>
      [...document.querySelectorAll('hamur-select-item-indicator')].map(
        (indicator) => !indicator.hasAttribute('hidden'),
      )
    expect(shown()).toEqual([false, false, false])
    await userEvent.click(document.querySelector('hamur-select-item[value=gala]')!)
    await tick()
    await tick()
    expect(shown()).toEqual([true, false, false])
    const trigger = document.querySelector('button')!
    trigger.focus()
    await userEvent.keyboard('h')
    await tick()
    await tick()
    const states = [...document.querySelectorAll('hamur-select-item-indicator')].map(
      (indicator) =>
        `${indicator.hasAttribute('hidden') ? 'H' : '-'}${indicator.hasAttribute('data-ending-style') ? 'E' : ''}`,
    )
    expect(states).toEqual(['H', 'H', '-'])
  })
})

describe('Select focus leaving the list', () => {
  it('keeps the highlighted item tabbable until the microtask after focus left the list', async () => {
    await mount(`
      <button type="button" class="outside">Outside</button>
      <hamur-select>
        <hamur-select-trigger><button type="button"><hamur-select-value></hamur-select-value></button></hamur-select-trigger>
        <hamur-select-portal>
          <hamur-select-positioner>
            <hamur-select-popup>
              <hamur-select-list>
                <hamur-select-item value="gala">Gala</hamur-select-item>
                <hamur-select-item value="fuji">Fuji</hamur-select-item>
              </hamur-select-list>
            </hamur-select-popup>
          </hamur-select-positioner>
        </hamur-select-portal>
      </hamur-select>`)
    document.querySelector<HTMLElement>('hamur-select-trigger button')!.focus()
    await userEvent.keyboard('{ArrowDown}')
    await tick()
    await tick()
    const item = document.querySelector('hamur-select-item[value=gala]')!
    expect(document.activeElement).toBe(item)
    expect(item).toHaveAttribute('tabindex', '0')
    document.querySelector<HTMLElement>('.outside')!.focus()
    const tabIndexInTheSameTask = item.getAttribute('tabindex')
    await tick()
    expect(tabIndexInTheSameTask).toBe('0')
    expect(item).toHaveAttribute('tabindex', '-1')
  })
})

describe('Select built with the DOM', () => {
  it('shows the indicator of the selected item alone when the items are made before they connect', async () => {
    const make = (tag: string, ...children: (Node | string)[]) => {
      const element = document.createElement(tag)
      element.append(...children)
      return element
    }
    const item = (value: string) => {
      const element = make(
        'hamur-select-item',
        make('hamur-select-item-indicator', '*'),
        make('hamur-select-item-text', value),
      ) as HTMLElement & { value: unknown }
      element.value = value
      return element
    }
    const root = make(
      'hamur-select',
      make('hamur-select-trigger', make('button')),
      make(
        'hamur-select-portal',
        make(
          'hamur-select-positioner',
          make(
            'hamur-select-popup',
            make('hamur-select-list', item('gala'), item('fuji'), item('pea')),
          ),
        ),
      ),
    ) as HTMLElement & { items: unknown }
    root.items = [
      { value: 'gala', label: 'gala' },
      { value: 'fuji', label: 'fuji' },
      { value: 'pea', label: 'pea' },
    ]
    document.body.append(root)
    await tick()
    const states = () =>
      [...document.querySelectorAll('hamur-select-item-indicator')].map(
        (indicator) =>
          `${indicator.hasAttribute('hidden') ? 'H' : '-'}${indicator.hasAttribute('data-ending-style') ? 'E' : ''}`,
      )
    const trigger = document.querySelector('button')!
    await userEvent.click(trigger)
    await tick()
    expect(states()).toEqual(['H', 'H', 'H'])
    await userEvent.click(document.querySelector('hamur-select-item:nth-child(2)')!)
    await tick()
    await tick()
    trigger.focus()
    await userEvent.keyboard('p')
    await tick()
    await tick()
    await userEvent.click(trigger)
    await tick()
    expect(states()).toEqual(['H', 'H', '-'])
  })
})

describe('Combobox in a popup', () => {
  it('highlights the selected item when it opens again after a selection made with the keyboard', async () => {
    const names = ['Apple', 'Banana', 'Carrot', 'Leek']
    const rows = names
      .map((name) => `<hamur-combobox-item value="${name}">${name}</hamur-combobox-item>`)
      .join('')
    await mount(`
      <hamur-combobox>
        <hamur-combobox-trigger><button type="button">open</button></hamur-combobox-trigger>
        <hamur-combobox-portal>
          <hamur-combobox-positioner>
            <hamur-combobox-popup>
              <hamur-combobox-input><input aria-label="Search" /></hamur-combobox-input>
              <hamur-combobox-list>${rows}</hamur-combobox-list>
            </hamur-combobox-popup>
          </hamur-combobox-positioner>
        </hamur-combobox-portal>
      </hamur-combobox>`)
    const root = document.querySelector('hamur-combobox') as unknown as HTMLElement & {
      items: unknown
    }
    root.items = names
    await tick()
    const trigger = document.querySelector('button')!
    trigger.focus()
    await userEvent.keyboard('{Enter}')
    await tick()
    await userEvent.keyboard('ca')
    await tick()
    await userEvent.keyboard('{ArrowDown}')
    await userEvent.keyboard('{Enter}')
    await tick()
    await tick()
    trigger.focus()
    await userEvent.keyboard('{Enter}')
    await tick()
    await tick()
    expect(document.querySelector('hamur-combobox-item[data-highlighted]')).toHaveTextContent(
      'Carrot',
    )
  })
})

describe('Combobox', () => {
  it('takes the items the filter leaves out of the list and puts them back', async () => {
    const page = await mount(`
      <hamur-combobox default-open>
        <hamur-combobox-input><input aria-label="Fruit" /></hamur-combobox-input>
        <hamur-combobox-portal>
          <hamur-combobox-positioner>
            <hamur-combobox-popup>
              <hamur-combobox-list>
                <hamur-combobox-item value="Apple">Apple</hamur-combobox-item>
                <hamur-combobox-item value="Banana">Banana</hamur-combobox-item>
                <hamur-combobox-item value="Cherry">Cherry</hamur-combobox-item>
              </hamur-combobox-list>
            </hamur-combobox-popup>
          </hamur-combobox-positioner>
        </hamur-combobox-portal>
      </hamur-combobox>`)
    const root = page.querySelector('hamur-combobox') as unknown as HTMLElement & { items: unknown }
    root.items = ['Apple', 'Banana', 'Cherry']
    await tick()
    const shown = () =>
      [...document.querySelectorAll('hamur-combobox-item')].map((item) => item.textContent)
    expect(shown()).toEqual(['Apple', 'Banana', 'Cherry'])
    const input = page.querySelector('input')!
    await userEvent.click(input)
    await userEvent.keyboard('an')
    await tick()
    expect(shown()).toEqual(['Banana'])
    await userEvent.clear(input)
    await tick()
    expect(shown()).toEqual(['Apple', 'Banana', 'Cherry'])
  })
})
