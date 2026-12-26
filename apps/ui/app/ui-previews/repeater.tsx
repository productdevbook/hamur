import {
  Repeater,
  RepeaterAdd,
  RepeaterHandle,
  RepeaterItem,
  RepeaterList,
  RepeaterMoveButton,
  RepeaterRemove,
  RepeaterUndo,
} from '@hamur/ui/react/repeater'

const stops = [
  { id: 'a', place: 'Berlin' },
  { id: 'b', place: 'Prague' },
]
const addStop = () => ({ id: crypto.randomUUID(), place: '' })
export default function RepeaterDemo() {
  return (
    <Repeater className="max-w-80" defaultValue={stops} createItem={addStop}>
      <RepeaterList aria-label="Stops">
        {(item: (typeof stops)[number]) => (
          <RepeaterItem value={item}>
            <RepeaterHandle>⠿</RepeaterHandle>
            <input
              aria-label="Stop"
              className="h-8 min-w-0 flex-1 rounded-sm border px-2 focus-visible:ring-2 focus-visible:ring-ring"
              defaultValue={item.place}
            />
            <RepeaterMoveButton to="previous">↑</RepeaterMoveButton>
            <RepeaterMoveButton to="next">↓</RepeaterMoveButton>
            <RepeaterRemove>×</RepeaterRemove>
          </RepeaterItem>
        )}
      </RepeaterList>
      <RepeaterAdd>Add stop</RepeaterAdd>
      <RepeaterUndo>Undo</RepeaterUndo>
    </Repeater>
  )
}
