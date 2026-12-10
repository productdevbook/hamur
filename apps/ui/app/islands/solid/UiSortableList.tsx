import {
  SortableList,
  SortableListHandle,
  SortableListItem,
  SortableListList,
  SortableListMoveButton,
} from '@hamur/ui/solid/sortable-list'

const fruits = ['Apples', 'Bananas', 'Cherries', 'Dates', 'Elderberries']

function renderItem(fruit: string) {
  return (
    <SortableListItem value={fruit}>
      <SortableListHandle />
      <span class="flex-1 text-sm">{fruit}</span>
      <SortableListMoveButton to="previous" />
      <SortableListMoveButton to="next" />
    </SortableListItem>
  )
}

export default function SortableListDemo() {
  return (
    <SortableList class="w-64" defaultValue={fruits}>
      <SortableListList aria-label="Fruits">{renderItem}</SortableListList>
    </SortableList>
  )
}
