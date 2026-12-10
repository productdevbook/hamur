import { For } from 'solid-js'
import {
  Listbox,
  ListboxItem,
  ListboxItemIndicator,
  ListboxItemText,
} from '@/components/ui/listbox'

const toppings = [
  { value: 'cheese', label: 'Cheese' },
  { value: 'mushrooms', label: 'Mushrooms' },
  { value: 'olives', label: 'Olives' },
  { value: 'onions', label: 'Onions' },
]

// shadcn has no Listbox; its box is the Input's and its rows are the Select's items.
export default function ListboxMultipleDemo() {
  return (
    <Listbox aria-label="Toppings" multiple defaultValue={['cheese', 'olives']} class="w-64">
      <For each={toppings}>
        {(topping) => (
          <ListboxItem value={topping.value}>
            <ListboxItemText>{topping.label}</ListboxItemText>
            <ListboxItemIndicator keepMounted />
          </ListboxItem>
        )}
      </For>
    </Listbox>
  )
}
