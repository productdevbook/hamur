<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'
  import { TreeSelect } from '@hamur/ui-svelte/tree-select'
  import { play } from './_play'

  const labels: Record<string, string> = {
    americas: 'Americas',
    canada: 'Canada',
    mexico: 'Mexico',
    emea: 'EMEA',
    ireland: 'Ireland',
    kenya: 'Kenya',
    apac: 'APAC',
    australia: 'Australia',
    singapore: 'Singapore',
  }
  const children: Record<string, string[]> = {
    americas: ['canada', 'mexico'],
    emea: ['ireland', 'kenya'],
    apac: ['australia', 'singapore'],
  }
  const roots = ['americas', 'emea', 'apac']

  let submitted = $state('')
  function onFormSubmit(_values: unknown, details: { event: Event }) {
    const form = details.event.target as HTMLFormElement
    // A multiple tree select submits one entry per value: regions=canada&regions=mexico.
    submitted = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
  }
</script>

{#snippet nodes(values: string[])}
  {#each values as value (value)}
    <TreeSelect.Item {value} class="tree-item" {...play('Item')}>
      <TreeSelect.ItemContent class="tree-row" {...play('ItemContent')}>
        <TreeSelect.ItemToggle keepMounted class="tree-toggle" {...play('ItemToggle')}>
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M6 4l4 4-4 4" /></svg>
        </TreeSelect.ItemToggle>
        <TreeSelect.ItemIndicator keepMounted class="tree-check" {...play('ItemIndicator')}>
          <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
            <path class="tree-check-mark" d="M3 8.5l3 3 7-7" />
            <path class="tree-check-dash" d="M4 8h8" />
          </svg>
        </TreeSelect.ItemIndicator>
        <TreeSelect.ItemText class="tree-text" {...play('ItemText')}>{labels[value]}</TreeSelect.ItemText>
      </TreeSelect.ItemContent>
      {#if children[value]}
        <TreeSelect.Group class="tree-group" {...play('Group')}>
          {@render nodes(children[value])}
        </TreeSelect.Group>
      {/if}
    </TreeSelect.Item>
  {/each}
{/snippet}

<Form class="stack" {onFormSubmit}>
  <Field.Root name="regions" class="field">
    <Field.Label class="select-label">Regions</Field.Label>
    <TreeSelect.Root
      multiple
      cascade
      cascadeValue="leaves"
      required
      items={roots}
      getItemChildren={(value: string) => children[value]}
      itemToStringLabel={(value: string) => labels[value]}
      defaultExpanded={roots}
      {...play('Root')}
    >
      <div class="tree-select-row">
        <TreeSelect.Trigger class="select" {...play('Trigger')}>
          <TreeSelect.Value class="select-value" placeholder="Choose regions" {...play('Value')} />
          <TreeSelect.Icon class="select-icon" {...play('Icon')} />
        </TreeSelect.Trigger>
        <TreeSelect.Clear class="tree-select-clear" aria-label="Clear regions" {...play('Clear')}>
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
        </TreeSelect.Clear>
      </div>
      <TreeSelect.Portal {...play('Portal')}>
        <TreeSelect.Positioner class="select-positioner" sideOffset={6} {...play('Positioner')}>
          <TreeSelect.Popup class="select-popup tree-select-popup" {...play('Popup')}>
            <TreeSelect.Tree class="tree tree-select-tree" aria-label="Regions" {...play('Tree')}>
              {@render nodes(roots)}
            </TreeSelect.Tree>
          </TreeSelect.Popup>
        </TreeSelect.Positioner>
      </TreeSelect.Portal>
    </TreeSelect.Root>
    <Field.Error class="error" />
  </Field.Root>
  <button class="button" type="submit">Save</button>
  {#if submitted}
    <pre class="output">{submitted}</pre>
  {/if}
</Form>
