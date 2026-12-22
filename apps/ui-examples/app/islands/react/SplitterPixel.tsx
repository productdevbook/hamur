import { Splitter } from '@hamur/ui-react/splitter'

export default function SplitterPixelExample() {
  return (
    <Splitter.Root className="splitter splitter-resizable" step="10px" largeStep="50px">
      <Splitter.Panel
        value="sidebar"
        aria-label="Sidebar"
        defaultSize="140px"
        minSize="100px"
        maxSize="200px"
        resizeBehavior="preserve-pixel-size"
        className="splitter-panel"
      >
        <div className="splitter-pane">
          <p className="splitter-pane-title">Sidebar</p>
          <p className="muted">100 to 200 px</p>
        </div>
      </Splitter.Panel>
      <Splitter.Separator className="splitter-separator" />
      <Splitter.Panel value="main" aria-label="Main" minSize="120px" className="splitter-panel">
        <div className="splitter-pane">
          <p className="splitter-pane-title">Main</p>
          <p className="muted">Resize the box from its corner: the sidebar keeps its width.</p>
        </div>
      </Splitter.Panel>
    </Splitter.Root>
  )
}
