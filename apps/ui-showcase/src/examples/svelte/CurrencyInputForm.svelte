<script lang="ts">
  import { CurrencyInput } from '@hamur/ui-svelte/currency-input'
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'
  import { play } from '../play'

  let submitted = $state('')
  function onFormSubmit(_values: unknown, details: { event: Event }) {
    const form = details.event.target as HTMLFormElement
    submitted = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
  }
</script>

<Form class="stack" {onFormSubmit}>
  <Field.Root name="amount" class="field">
    <Field.Label>Amount</Field.Label>
    <CurrencyInput.Root
      class="currency-input"
      currency="USD"
      locale="en-US"
      min="0"
      max="5000"
      defaultValue="250"
      required
      {...play('Root')}
    >
      <CurrencyInput.Input
        class="input currency-input-input"
        autoComplete="transaction-amount"
        {...play('Input')}
      />
    </CurrencyInput.Root>
    <Field.Description class="muted">Up to $5,000.00.</Field.Description>
    <Field.Error class="error" match="valueMissing">Enter an amount.</Field.Error>
    <Field.Error class="error" match="rangeOverflow">Enter at most $5,000.00.</Field.Error>
  </Field.Root>
  <div class="row">
    <button class="button" type="submit">Send</button>
    <button class="button" type="reset" onclick={() => (submitted = '')}>Reset</button>
  </div>
  {#if submitted}
    <pre class="output">{submitted}</pre>
  {/if}
</Form>
