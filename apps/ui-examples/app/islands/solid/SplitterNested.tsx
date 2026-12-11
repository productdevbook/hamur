import { Splitter } from '@hamur/ui-solid/splitter'

export default function SplitterNestedExample() {
  return (
    <Splitter.Root class="splitter splitter-tall">
      <Splitter.Panel
        value="explorer"
        aria-label="Explorer"
        defaultSize={30}
        minSize={20}
        class="splitter-panel"
      >
        <div class="splitter-pane">
          <p class="splitter-pane-title">Explorer</p>
          <p class="muted">src</p>
        </div>
      </Splitter.Panel>
      <Splitter.Separator class="splitter-separator" />
      <Splitter.Panel value="workspace" minSize={40} class="splitter-panel">
        <Splitter.Root class="splitter-inner" orientation="vertical">
          <Splitter.Panel
            value="editor"
            aria-label="Editor"
            defaultSize={65}
            minSize={25}
            class="splitter-panel"
          >
            <div class="splitter-pane">
              <p class="splitter-pane-title">Editor</p>
              <p class="muted">A Root inside a Panel</p>
            </div>
          </Splitter.Panel>
          <Splitter.Separator class="splitter-separator" />
          <Splitter.Panel
            value="terminal"
            aria-label="Terminal"
            minSize={20}
            class="splitter-panel"
          >
            <div class="splitter-pane">
              <p class="splitter-pane-title">Terminal</p>
            </div>
          </Splitter.Panel>
        </Splitter.Root>
      </Splitter.Panel>
    </Splitter.Root>
  )
}
