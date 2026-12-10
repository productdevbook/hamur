import { For } from 'solid-js'
import { ScrollArea } from '@hamur/ui-solid/scroll-area'
import { play } from '../play'

const paragraphs = [
  'Vernacular architecture is building done outside any academic tradition, and without professional guidance.',
  'It is not a particular movement or style, but a broad category of building types, methods of construction and places, both historical and extant.',
  'It usually serves immediate, local needs, is constrained by the materials of its region and reflects local traditions and practices.',
  'More recently it has been examined by designers and the building industry in an effort to be more energy conscious.',
]

export default function ScrollAreaExample() {
  return (
    <ScrollArea.Root class="scroll-area" {...play('Root')}>
      <ScrollArea.Viewport class="scroll-viewport" {...play('Viewport')}>
        <ScrollArea.Content class="scroll-content" {...play('Content')}>
          <For each={paragraphs}>{(text) => <p>{text}</p>}</For>
        </ScrollArea.Content>
      </ScrollArea.Viewport>
      <ScrollArea.Scrollbar class="scrollbar" {...play('Scrollbar')}>
        <ScrollArea.Thumb class="scroll-thumb" {...play('Thumb')} />
      </ScrollArea.Scrollbar>
    </ScrollArea.Root>
  )
}
