<script lang="ts">
  import type { Snippet } from 'svelte'
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'
  import { TransferList } from '@hamur/ui-svelte/transfer-list'

  const toppings = ['Cheese', 'Mushrooms', 'Olives', 'Onions', 'Peppers', 'Tomatoes']
  let submitted = $state('')
  function onFormSubmit(_values: unknown, details: { event: Event }) {
    const form = details.event.target as HTMLFormElement
    submitted = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
  }
</script>

{#snippet block({ children, ...props }: { children?: Snippet; [key: string]: unknown })}
  <div {...props}>{@render children?.()}</div>
{/snippet}

{#snippet topping(item: string)}
  <TransferList.Item class="transfer-list-item" value={item}>
    <TransferList.ItemIndicator class="transfer-list-item-indicator">✓</TransferList.ItemIndicator>
    <TransferList.ItemText class="transfer-list-item-text">{item}</TransferList.ItemText>
  </TransferList.Item>
{/snippet}

<Form class="stack" {onFormSubmit}>
  <Field.Root name="toppings" class="field">
    <Field.Label class="transfer-list-heading" nativeLabel={false} render={block}>
      Toppings
    </Field.Label>
    <TransferList.Root class="transfer-list" items={toppings} defaultValue={['Cheese']} required>
      <TransferList.Source class="transfer-list-side">
        <TransferList.Label class="transfer-list-label">Available</TransferList.Label>
        <TransferList.List class="transfer-list-list" children={topping} />
        <TransferList.Empty class="transfer-list-empty">No topping left</TransferList.Empty>
      </TransferList.Source>
      <div class="transfer-list-actions">
        <TransferList.Action class="button" action="moveToTarget">Add</TransferList.Action>
        <TransferList.Action class="button" action="moveToSource">Remove</TransferList.Action>
      </div>
      <TransferList.Target class="transfer-list-side">
        <TransferList.Label class="transfer-list-label">On the pizza</TransferList.Label>
        <TransferList.List class="transfer-list-list" children={topping} />
        <TransferList.Empty class="transfer-list-empty">Choose one topping or more</TransferList.Empty>
      </TransferList.Target>
    </TransferList.Root>
    <Field.Error class="error" />
  </Field.Root>
  <div class="row">
    <button class="button" type="submit">Order</button>
    <button class="button" type="reset" onclick={() => (submitted = '')}>Reset</button>
  </div>
  {#if submitted}
    <pre class="output">{submitted}</pre>
  {/if}
</Form>
