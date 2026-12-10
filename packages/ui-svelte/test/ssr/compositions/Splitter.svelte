<script lang="ts">
  import { Splitter } from '../../../src/splitter'
</script>

<!-- The Separators turn into widgets once the panels register after mount. -->
<Splitter.Root defaultValue={{ nav: 25, main: 75 }}>
  <Splitter.Panel value="nav" aria-label="Navigation" minSize="200px" collapsible>
    Nav
  </Splitter.Panel>
  <Splitter.Separator />
  <Splitter.Panel value="main" aria-label="Main">
    <Splitter.Root orientation="vertical">
      <Splitter.Panel value="editor" aria-label="Editor" defaultSize="300px">Editor</Splitter.Panel>
      <Splitter.Separator />
      <Splitter.Panel value="terminal" aria-label="Terminal">Terminal</Splitter.Panel>
    </Splitter.Root>
  </Splitter.Panel>
</Splitter.Root>
<p>after</p>
