import {
  SortableList,
  SortableListHandle,
  SortableListItem,
  SortableListList,
  SortableListMoveButton,
} from '@/components/ui/sortable-list'

const fruits = ['Apples', 'Bananas', 'Cherries', 'Dates', 'Elderberries']

function renderItem(fruit: string) {
  return (
    <SortableListItem key={fruit} value={fruit}>
      <SortableListHandle />
      <span className="flex-1 text-sm">{fruit}</span>
      <SortableListMoveButton to="previous" />
      <SortableListMoveButton to="next" />
    </SortableListItem>
  )
}

export default function SortableListDemo() {
  return (
    <SortableList className="w-64" defaultValue={fruits}>
      <SortableListList aria-label="Fruits">{renderItem}</SortableListList>
    </SortableList>
  )
}
