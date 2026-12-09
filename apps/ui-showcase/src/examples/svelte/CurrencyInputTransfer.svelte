<script lang="ts">
  import { CurrencyInput } from '@hamur/ui-svelte/currency-input'
  import { Field } from '@hamur/ui-svelte/field'
  import { play } from '../play'

  const currencies = ['EUR', 'JPY', 'KWD', 'TRY', 'USD']
  const currencyNames = new Intl.DisplayNames('en-US', { type: 'currency' })
  let currency = $state('USD')
  let value = $state<string | null>('1234.56')
  let change = $state('none yet')
  function onValueChange(next: string | null, details: { reason: string }) {
    value = next
    change = details.reason
  }
</script>

<div class="stack">
  <label class="field">
    Currency
    <select
      class="input currency-input-currency"
      autocomplete="transaction-currency"
      onchange={(event) => (currency = event.currentTarget.value)}
    >
      {#each currencies as code (code)}
        <option value={code} selected={code === currency}>{currencyNames.of(code)}</option>
      {/each}
    </select>
  </label>
  <Field.Root name="amount" class="field">
    <Field.Label>Amount</Field.Label>
    <CurrencyInput.Root
      class="currency-input"
      {currency}
      locale="en-US"
      min="0"
      {value}
      {...play('Root', { onValueChange })}
    >
      <CurrencyInput.Input
        class="input currency-input-input"
        autoComplete="transaction-amount"
        {...play('Input')}
      />
    </CurrencyInput.Root>
    <Field.Description class="muted">Each currency keeps its own number of decimals.</Field.Description>
  </Field.Root>
  <p class="muted currency-input-value">Value: {value ?? '(empty)'}</p>
  <p class="muted currency-input-change">Last change: {change}</p>
  <p class="muted currency-input-summary">
    You send: {CurrencyInput.format(value, { currency, locale: 'en-US' }) || 'nothing'}
  </p>
</div>
