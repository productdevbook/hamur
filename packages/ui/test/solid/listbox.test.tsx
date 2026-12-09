import { afterEach, describe, expect, it } from 'vitest'
import {
  Listbox,
  ListboxEmpty,
  ListboxGroup,
  ListboxGroupLabel,
  ListboxItem,
  ListboxItemIndicator,
  ListboxItemText,
  ListboxSeparator,
} from '../../solid/listbox.tsx'
import * as styles from '../../styles/listbox.ts'
import { cn } from '../../styles/utils.ts'
import { slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

function Example({ multiple = false, empty = false }) {
  return (
    <Listbox
      aria-label="Fruit"
      class="mt-7"
      multiple={multiple}
      defaultValue={multiple ? ['apple'] : 'apple'}
    >
      {empty ? (
        <ListboxEmpty>No fruit</ListboxEmpty>
      ) : (
        <>
          <ListboxGroup>
            <ListboxGroupLabel>Fruit</ListboxGroupLabel>
            <ListboxItem value="apple">
              <ListboxItemText>Apple</ListboxItemText>
              <ListboxItemIndicator keepMounted />
            </ListboxItem>
            <ListboxItem value="banana">
              <ListboxItemText>Banana</ListboxItemText>
              <ListboxItemIndicator keepMounted />
            </ListboxItem>
          </ListboxGroup>
          <ListboxSeparator />
          <ListboxGroup>
            <ListboxGroupLabel>Vegetables</ListboxGroupLabel>
            <ListboxItem value="carrot">
              <ListboxItemText>Carrot</ListboxItemText>
            </ListboxItem>
          </ListboxGroup>
        </>
      )}
    </Listbox>
  )
}

const all = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]

describe('Listbox', () => {
  it('renders every part with its classes and roles', async () => {
    await render(() => <Example />)
    expect(slot('listbox')!.getAttribute('role')).toBe('listbox')
    expect(slot('listbox')!.getAttribute('class')).toBe(cn(styles.listboxClassName, 'mt-7'))
    const [group] = all('listbox-group')
    expect(group.getAttribute('role')).toBe('group')
    expect(group.getAttribute('class')).toBe(styles.listboxGroupClassName)
    expect(slot('listbox-group-label')!.getAttribute('class')).toBe(
      styles.listboxGroupLabelClassName,
    )
    expect(slot('listbox-separator')!.getAttribute('role')).toBe('presentation')
    expect(slot('listbox-separator')!.getAttribute('class')).toBe(styles.listboxSeparatorClassName)
    const [apple] = all('listbox-item')
    expect(apple.getAttribute('role')).toBe('option')
    expect(apple.getAttribute('class')).toBe(styles.listboxItemClassName)
    expect(all('listbox-item-text')[0].getAttribute('class')).toBe(styles.listboxItemTextClassName)
  })

  it('shows the empty message while there are no items', async () => {
    await render(() => <Example empty />)
    expect(slot('listbox')!.hasAttribute('data-empty')).toBe(true)
    expect(slot('listbox-empty')!.getAttribute('class')).toBe(styles.listboxEmptyClassName)
    expect(slot('listbox-empty')!.textContent).toBe('No fruit')
  })

  it('draws the check in the indicator, a box in a multiple listbox', async () => {
    await render(() => <Example multiple />)
    const [apple, banana] = all('listbox-item-indicator')
    expect(apple.getAttribute('class')).toBe(styles.listboxItemIndicatorClassName)
    const check = apple.querySelector('svg')!
    expect(check.getAttribute('class')).toBe(styles.listboxItemIndicatorCheckClassName)
    expect(check.getAttribute('aria-hidden')).toBe('true')
    expect(check.querySelector('path')!.getAttribute('d')).toBe('M20 6 9 17l-5-5')
    expect(apple.hasAttribute('data-selected')).toBe(true)
    expect(banana.hasAttribute('data-selected')).toBe(false)
    expect(slot('listbox')!.hasAttribute('data-multiple')).toBe(true)
    await interact(() => all('listbox-item')[1].click())
    expect(banana.hasAttribute('data-selected')).toBe(true)
    expect(all('listbox-item')[1].getAttribute('aria-selected')).toBe('true')
    expect(apple.hasAttribute('data-selected')).toBe(true)
  })
})
