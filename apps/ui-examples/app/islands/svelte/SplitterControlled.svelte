<script lang="ts">
  import { Splitter } from '@hamur/ui-svelte/splitter'

  const layouts = [
    { code: 30, preview: 70 },
    { code: 50, preview: 50 },
    { code: 70, preview: 30 },
  ]
  let value = $state<Record<string, number>>({ code: 50, preview: 50 })
  let reason = $state('none yet')
</script>

<div class="stack splitter-example">
  <Splitter.Root
    class="splitter"
    {value}
    onValueChange={(next, details) => {
      value = next
      reason = details.reason
    }}
  >
    <Splitter.Panel value="code" aria-label="Code" minSize={20} class="splitter-panel">
      <div class="splitter-pane">
        <p class="splitter-pane-title">Code</p>
      </div>
    </Splitter.Panel>
    <Splitter.Separator class="splitter-separator" />
    <Splitter.Panel value="preview" aria-label="Preview" minSize={20} class="splitter-panel">
      <div class="splitter-pane">
        <p class="splitter-pane-title">Preview</p>
      </div>
    </Splitter.Panel>
  </Splitter.Root>
  <div class="splitter-toolbar">
    {#each layouts as layout (layout.code)}
      <button type="button" class="button" onclick={() => (value = layout)}>
        {layout.code} / {layout.preview}
      </button>
    {/each}
  </div>
  <p class="muted">
    Code {Math.round(value.code)}% · Preview {Math.round(value.preview)}% · {reason}
  </p>
</div>
