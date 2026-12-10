import { Splitter } from '@hamur/ui-solid/splitter'
import { play } from './_play'

export default function SplitterExample() {
  return (
    <Splitter.Root class="splitter" {...play('Root')}>
      <Splitter.Panel
        value="files"
        aria-label="Files"
        defaultSize={35}
        minSize={20}
        class="splitter-panel"
        {...play('Panel')}
      >
        <div class="splitter-pane">
          <p class="splitter-pane-title">Files</p>
          <p class="muted">index.ts</p>
          <p class="muted">styles.css</p>
        </div>
      </Splitter.Panel>
      <Splitter.Separator class="splitter-separator" {...play('Separator')} />
      <Splitter.Panel
        value="editor"
        aria-label="Editor"
        minSize={30}
        class="splitter-panel"
        {...play('Panel')}
      >
        <div class="splitter-pane">
          <p class="splitter-pane-title">Editor</p>
          <p class="muted">Drag the line, or focus it and press the arrow keys.</p>
        </div>
      </Splitter.Panel>
    </Splitter.Root>
  )
}
