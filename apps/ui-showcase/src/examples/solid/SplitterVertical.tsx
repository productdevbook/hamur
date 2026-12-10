import { Splitter } from '@hamur/ui-solid/splitter'

export default function SplitterVerticalExample() {
  return (
    <Splitter.Root class="splitter splitter-tall" orientation="vertical">
      <Splitter.Panel
        value="editor"
        aria-label="Editor"
        defaultSize={60}
        minSize={25}
        class="splitter-panel"
      >
        <div class="splitter-pane">
          <p class="splitter-pane-title">Editor</p>
          <p class="muted">The line moves with ArrowUp and ArrowDown.</p>
        </div>
      </Splitter.Panel>
      <Splitter.Separator class="splitter-separator" />
      <Splitter.Panel value="terminal" aria-label="Terminal" minSize={20} class="splitter-panel">
        <div class="splitter-pane">
          <p class="splitter-pane-title">Terminal</p>
          <p class="muted">$ bun test</p>
        </div>
      </Splitter.Panel>
    </Splitter.Root>
  )
}
