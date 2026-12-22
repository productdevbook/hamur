import { Splitter } from '@hamur/ui-solid/splitter'

export default function SplitterPixelExample() {
  return (
    <Splitter.Root class="splitter splitter-resizable" step="10px" largeStep="50px">
      <Splitter.Panel
        value="sidebar"
        aria-label="Sidebar"
        defaultSize="140px"
        minSize="100px"
        maxSize="200px"
        resizeBehavior="preserve-pixel-size"
        class="splitter-panel"
      >
        <div class="splitter-pane">
          <p class="splitter-pane-title">Sidebar</p>
          <p class="muted">100 to 200 px</p>
        </div>
      </Splitter.Panel>
      <Splitter.Separator class="splitter-separator" />
      <Splitter.Panel value="main" aria-label="Main" minSize="120px" class="splitter-panel">
        <div class="splitter-pane">
          <p class="splitter-pane-title">Main</p>
          <p class="muted">Resize the box from its corner: the sidebar keeps its width.</p>
        </div>
      </Splitter.Panel>
    </Splitter.Root>
  )
}
