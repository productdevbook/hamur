import { For } from 'solid-js'
import {
  Listbox,
  ListboxGroup,
  ListboxGroupLabel,
  ListboxItem,
  ListboxItemIndicator,
  ListboxItemText,
  ListboxSeparator,
} from '@/components/ui/listbox'

interface Option {
  value: string
  label: string
  disabled?: boolean
}

const fruits: Option[] = [
  { value: 'apple', label: 'Apple' },
  { value: 'banana', label: 'Banana' },
  { value: 'blueberry', label: 'Blueberry', disabled: true },
]

const vegetables: Option[] = [
  { value: 'carrot', label: 'Carrot' },
  { value: 'spinach', label: 'Spinach' },
]

// shadcn has no Listbox; its box is the Input's and its rows are the Select's items.
export default function ListboxDemo() {
  return (
    <Listbox aria-label="Produce" defaultValue="banana" class="w-64">
      <ListboxGroup>
        <ListboxGroupLabel>Fruits</ListboxGroupLabel>
        <For each={fruits}>
          {(fruit) => (
            <ListboxItem value={fruit.value} disabled={fruit.disabled}>
              <ListboxItemText>{fruit.label}</ListboxItemText>
              <ListboxItemIndicator />
            </ListboxItem>
          )}
        </For>
      </ListboxGroup>
      <ListboxSeparator />
      <ListboxGroup>
        <ListboxGroupLabel>Vegetables</ListboxGroupLabel>
        <For each={vegetables}>
          {(vegetable) => (
            <ListboxItem value={vegetable.value} disabled={vegetable.disabled}>
              <ListboxItemText>{vegetable.label}</ListboxItemText>
              <ListboxItemIndicator />
            </ListboxItem>
          )}
        </For>
      </ListboxGroup>
    </Listbox>
  )
}
