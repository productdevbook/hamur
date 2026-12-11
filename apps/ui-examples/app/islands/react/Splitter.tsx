import { Splitter } from '@hamur/ui-react/splitter'
import { play } from './_play'

export default function SplitterExample() {
  return (
    <Splitter.Root className="splitter" {...play('Root')}>
      <Splitter.Panel
        value="files"
        aria-label="Files"
        defaultSize={35}
        minSize={20}
        className="splitter-panel"
        {...play('Panel')}
      >
        <div className="splitter-pane">
          <p className="splitter-pane-title">Files</p>
          <p className="muted">index.ts</p>
          <p className="muted">styles.css</p>
        </div>
      </Splitter.Panel>
      <Splitter.Separator className="splitter-separator" {...play('Separator')} />
      <Splitter.Panel
        value="editor"
        aria-label="Editor"
        minSize={30}
        className="splitter-panel"
        {...play('Panel')}
      >
        <div className="splitter-pane">
          <p className="splitter-pane-title">Editor</p>
          <p className="muted">Drag the line, or focus it and press the arrow keys.</p>
        </div>
      </Splitter.Panel>
    </Splitter.Root>
  )
}
