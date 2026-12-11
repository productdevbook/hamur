import { ScrollArea } from '@hamur/ui-solid/scroll-area'

const cells = Array.from({ length: 100 }, (_, i) => i + 1)

export default function ScrollAreaBothExample() {
  return (
    <ScrollArea.Root class="scroll-area">
      <ScrollArea.Viewport class="scroll-viewport">
        <ScrollArea.Content>
          <ul class="scroll-grid">
            {cells.map((cell) => (
              <li>{cell}</li>
            ))}
          </ul>
        </ScrollArea.Content>
      </ScrollArea.Viewport>
      <ScrollArea.Scrollbar class="scrollbar">
        <ScrollArea.Thumb class="scroll-thumb" />
      </ScrollArea.Scrollbar>
      <ScrollArea.Scrollbar class="scrollbar" orientation="horizontal">
        <ScrollArea.Thumb class="scroll-thumb" />
      </ScrollArea.Scrollbar>
      <ScrollArea.Corner />
    </ScrollArea.Root>
  )
}
