<script lang="ts">
  import type { Snippet } from 'svelte'
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'
  import { SegmentGroup } from '@hamur/ui-svelte/segment-group'

  const views = [
    { value: 'day', label: 'Day' },
    { value: 'week', label: 'Week' },
    { value: 'month', label: 'Month' },
  ]
  let submitted = $state('')
  function onFormSubmit(_values: unknown, details: { event: Event }) {
    const form = details.event.target as HTMLFormElement
    submitted = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
  }
</script>

{#snippet block({ children, ...props }: { children?: Snippet; [key: string]: unknown })}
  <div {...props}>{@render children?.()}</div>
{/snippet}

<Form class="stack" {onFormSubmit}>
  <Field.Root name="view" class="field">
    <Field.Label class="segment-group-label" nativeLabel={false} render={block}>
      Default view
    </Field.Label>
    <SegmentGroup.Root class="segment-group" defaultValue="week">
      <SegmentGroup.Indicator class="segment-group-indicator" />
      {#each views as view (view.value)}
        <SegmentGroup.Item class="segment-group-item" value={view.value}>
          {view.label}
        </SegmentGroup.Item>
      {/each}
    </SegmentGroup.Root>
  </Field.Root>
  <div class="row">
    <button class="button" type="submit">Save</button>
    <button class="button" type="reset" onclick={() => (submitted = '')}>Reset</button>
  </div>
  {#if submitted}
    <pre class="output">{submitted}</pre>
  {/if}
</Form>
