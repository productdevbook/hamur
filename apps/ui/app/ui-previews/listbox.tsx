import {
  Listbox,
  ListboxGroup,
  ListboxGroupLabel,
  ListboxItem,
  ListboxItemIndicator,
  ListboxItemText,
  ListboxSeparator,
} from '@hamur/ui/react/listbox'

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
    <Listbox aria-label="Produce" defaultValue="banana" className="w-64">
      <ListboxGroup>
        <ListboxGroupLabel>Fruits</ListboxGroupLabel>
        {fruits.map((fruit) => (
          <ListboxItem key={fruit.value} value={fruit.value} disabled={fruit.disabled}>
            <ListboxItemText>{fruit.label}</ListboxItemText>
            <ListboxItemIndicator />
          </ListboxItem>
        ))}
      </ListboxGroup>
      <ListboxSeparator />
      <ListboxGroup>
        <ListboxGroupLabel>Vegetables</ListboxGroupLabel>
        {vegetables.map((vegetable) => (
          <ListboxItem key={vegetable.value} value={vegetable.value} disabled={vegetable.disabled}>
            <ListboxItemText>{vegetable.label}</ListboxItemText>
            <ListboxItemIndicator />
          </ListboxItem>
        ))}
      </ListboxGroup>
    </Listbox>
  )
}
