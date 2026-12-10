<script lang="ts">
  import type { Snippet } from 'svelte'
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'
  import { SortableList } from '@hamur/ui-svelte/sortable-list'

  const criteria = ['Speed', 'Price', 'Quality', 'Support']
  let submitted = $state('')
  function onFormSubmit(_values: unknown, details: { event: Event }) {
    const form = details.event.target as HTMLFormElement
    submitted = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
  }
</script>

{#snippet block({ children, ...props }: { children?: Snippet; [key: string]: unknown })}
  <div {...props}>{@render children?.()}</div>
{/snippet}

{#snippet row(item: string)}
  <SortableList.Item class="sortable-list-item" value={item}>
    <SortableList.Handle class="sortable-list-handle">
      <svg
        class="sortable-list-icon"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" />
      </svg>
    </SortableList.Handle>
    <span class="sortable-list-text">{item}</span>
  </SortableList.Item>
{/snippet}

<Form class="stack" {onFormSubmit}>
  <Field.Root name="priorities" class="field">
    <Field.Label class="sortable-list-heading" nativeLabel={false} render={block}>
      Rank what matters most
    </Field.Label>
    <SortableList.Root class="sortable-list" defaultValue={criteria}>
      <SortableList.List class="sortable-list-list" children={row} />
    </SortableList.Root>
  </Field.Root>
  <div class="row">
    <button class="button" type="submit">Save</button>
    <button class="button" type="reset" onclick={() => (submitted = '')}>Reset</button>
  </div>
  {#if submitted}
    <pre class="output">{submitted}</pre>
  {/if}
</Form>
