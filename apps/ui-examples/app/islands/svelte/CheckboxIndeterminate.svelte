<script lang="ts">
  import { Checkbox } from '@hamur/ui-svelte/checkbox'
  import { play } from './_play'

  const files = ['report.pdf', 'budget.xlsx', 'notes.txt']
  let selected = $state(['budget.xlsx'])
  const all = $derived(selected.length === files.length)
  const mixed = $derived(selected.length > 0 && !all)

  function toggle(file: string, next: boolean) {
    selected = next ? [...selected, file] : selected.filter((name) => name !== file)
  }
</script>

<div class="stack">
  <div class="checkbox-tree">
    <label class="row">
      <Checkbox.Root aria-label="Select all"
        class="checkbox"
        checked={all}
        indeterminate={mixed}
        {...play('Root', { onCheckedChange: (next: boolean) => (selected = next ? [...files] : []) })}
      >
        <Checkbox.Indicator class="checkbox-indicator" {...play('Indicator')}>
          <span class="checkbox-check">✓</span>
          <span class="checkbox-dash">–</span>
        </Checkbox.Indicator>
      </Checkbox.Root>
      Select all
    </label>
    {#each files as file (file)}
      <label class="row nested">
        <Checkbox.Root aria-label={file}
          class="checkbox"
          checked={selected.includes(file)}
          {...play('Root', { onCheckedChange: (next: boolean) => toggle(file, next) })}
        >
          <Checkbox.Indicator class="checkbox-indicator" {...play('Indicator')}>✓</Checkbox.Indicator>
        </Checkbox.Root>
        {file}
      </label>
    {/each}
  </div>
  <p class="muted">{selected.length} of {files.length} selected</p>
</div>
