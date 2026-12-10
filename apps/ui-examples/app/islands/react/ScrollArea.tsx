import { ScrollArea } from '@hamur/ui-react/scroll-area'
import { play } from './_play'

const paragraphs = [
  'Vernacular architecture is building done outside any academic tradition, and without professional guidance.',
  'It is not a particular movement or style, but a broad category of building types, methods of construction and places, both historical and extant.',
  'It usually serves immediate, local needs, is constrained by the materials of its region and reflects local traditions and practices.',
  'More recently it has been examined by designers and the building industry in an effort to be more energy conscious.',
]

export default function ScrollAreaExample() {
  return (
    <ScrollArea.Root className="scroll-area" {...play('Root')}>
      <ScrollArea.Viewport className="scroll-viewport" {...play('Viewport')}>
        <ScrollArea.Content className="scroll-content" {...play('Content')}>
          {paragraphs.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </ScrollArea.Content>
      </ScrollArea.Viewport>
      <ScrollArea.Scrollbar className="scrollbar" {...play('Scrollbar')}>
        <ScrollArea.Thumb className="scroll-thumb" {...play('Thumb')} />
      </ScrollArea.Scrollbar>
    </ScrollArea.Root>
  )
}
