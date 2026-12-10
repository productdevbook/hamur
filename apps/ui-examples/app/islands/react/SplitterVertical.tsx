import { Splitter } from '@hamur/ui-react/splitter'

export default function SplitterVerticalExample() {
  return (
    <Splitter.Root className="splitter splitter-tall" orientation="vertical">
      <Splitter.Panel
        value="editor"
        aria-label="Editor"
        defaultSize={60}
        minSize={25}
        className="splitter-panel"
      >
        <div className="splitter-pane">
          <p className="splitter-pane-title">Editor</p>
          <p className="muted">The line moves with ArrowUp and ArrowDown.</p>
        </div>
      </Splitter.Panel>
      <Splitter.Separator className="splitter-separator" />
      <Splitter.Panel
        value="terminal"
        aria-label="Terminal"
        minSize={20}
        className="splitter-panel"
      >
        <div className="splitter-pane">
          <p className="splitter-pane-title">Terminal</p>
          <p className="muted">$ bun test</p>
        </div>
      </Splitter.Panel>
    </Splitter.Root>
  )
}
