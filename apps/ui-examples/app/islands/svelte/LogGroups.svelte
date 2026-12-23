<script lang="ts">
  import { Collapsible } from '@hamur/ui-svelte/collapsible'
  import { Log } from '@hamur/ui-svelte/log'

  const install = Array.from({ length: 16 }, (_, index) => `Downloaded package ${index + 1} of 16`)
  let count = $state(12)
</script>

<div class="stack">
  <Log.Root class="log-box" announce="count">
    <Log.Viewport class="log-viewport log-mono" aria-label="Job output">
      <Log.Content>
        <Collapsible.Root defaultOpen>
          <Collapsible.Trigger class="log-group">Install</Collapsible.Trigger>
          <Collapsible.Panel hiddenUntilFound>
            {#each install as line (line)}
              <Log.Item class="log-line">{line}</Log.Item>
            {/each}
          </Collapsible.Panel>
        </Collapsible.Root>
        <Collapsible.Root defaultOpen>
          <Collapsible.Trigger class="log-group">Test</Collapsible.Trigger>
          <Collapsible.Panel hiddenUntilFound>
            {#each { length: count }, index (index)}
              <Log.Item class="log-line">Test {index + 1} of 40 passed</Log.Item>
            {/each}
          </Collapsible.Panel>
        </Collapsible.Root>
      </Log.Content>
    </Log.Viewport>
    <Log.JumpToEnd class="button log-jump" />
    <Log.Status />
  </Log.Root>
  <button type="button" class="button" onclick={() => (count += 1)}>Add a test line</button>
</div>
