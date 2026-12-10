import {
  Listbox,
  ListboxItem,
  ListboxItemIndicator,
  ListboxItemText,
} from '@hamur/ui/react/listbox'

const toppings = [
  { value: 'cheese', label: 'Cheese' },
  { value: 'mushrooms', label: 'Mushrooms' },
  { value: 'olives', label: 'Olives' },
  { value: 'onions', label: 'Onions' },
]

// shadcn has no Listbox; its box is the Input's and its rows are the Select's items.
export default function ListboxMultipleDemo() {
  return (
    <Listbox aria-label="Toppings" multiple defaultValue={['cheese', 'olives']} className="w-64">
      {toppings.map((topping) => (
        <ListboxItem key={topping.value} value={topping.value}>
          <ListboxItemText>{topping.label}</ListboxItemText>
          <ListboxItemIndicator keepMounted />
        </ListboxItem>
      ))}
    </Listbox>
  )
}
