import { Splitter } from '@hamur/ui-react/splitter'

export default function SplitterNestedExample() {
  return (
    <Splitter.Root className="splitter splitter-tall">
      <Splitter.Panel
        value="explorer"
        aria-label="Explorer"
        defaultSize={30}
        minSize={20}
        className="splitter-panel"
      >
        <div className="splitter-pane">
          <p className="splitter-pane-title">Explorer</p>
          <p className="muted">src</p>
        </div>
      </Splitter.Panel>
      <Splitter.Separator className="splitter-separator" />
      <Splitter.Panel value="workspace" minSize={40} className="splitter-panel">
        <Splitter.Root className="splitter-inner" orientation="vertical">
          <Splitter.Panel
            value="editor"
            aria-label="Editor"
            defaultSize={65}
            minSize={25}
            className="splitter-panel"
          >
            <div className="splitter-pane">
              <p className="splitter-pane-title">Editor</p>
              <p className="muted">A Root inside a Panel</p>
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
            </div>
          </Splitter.Panel>
        </Splitter.Root>
      </Splitter.Panel>
    </Splitter.Root>
  )
}
