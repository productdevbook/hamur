import { ScrollArea } from '@hamur/ui-react/scroll-area'

export default function ScrollAreaBothExample() {
  return (
    <ScrollArea.Root className="scroll-area">
      <ScrollArea.Viewport className="scroll-viewport">
        <ScrollArea.Content>
          <ul className="scroll-grid">
            {Array.from({ length: 100 }, (_, i) => (
              <li key={i}>{i + 1}</li>
            ))}
          </ul>
        </ScrollArea.Content>
      </ScrollArea.Viewport>
      <ScrollArea.Scrollbar className="scrollbar">
        <ScrollArea.Thumb className="scroll-thumb" />
      </ScrollArea.Scrollbar>
      <ScrollArea.Scrollbar className="scrollbar" orientation="horizontal">
        <ScrollArea.Thumb className="scroll-thumb" />
      </ScrollArea.Scrollbar>
      <ScrollArea.Corner />
    </ScrollArea.Root>
  )
}
