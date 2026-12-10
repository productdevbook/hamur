<script lang="ts">
  import { CurrencyInput } from '@hamur/ui-svelte/currency-input'
  import { Field } from '@hamur/ui-svelte/field'
  import { play } from '../play'

  const locales = [
    ['en-US', 'English (United States)'],
    ['de-DE', 'German (Germany)'],
    ['fr-FR', 'French (France)'],
    ['en-IN', 'English (India)'],
    ['ar-EG', 'Arabic (Egypt)'],
  ]
  let locale = $state('en-US')
</script>

<div class="stack">
  <label class="field">
    Locale
    <select class="input currency-input-locale" onchange={(event) => (locale = event.currentTarget.value)}>
      {#each locales as [code, name] (code)}
        <option value={code} selected={code === locale}>{name}</option>
      {/each}
    </select>
  </label>
  <Field.Root name="budget" class="field">
    <Field.Label>Budget</Field.Label>
    <CurrencyInput.Root
      class="currency-input"
      currency="EUR"
      {locale}
      defaultValue="1234567.89"
      {...play('Root')}
    >
      <CurrencyInput.Input class="input currency-input-input" {...play('Input')} />
    </CurrencyInput.Root>
    <Field.Description class="muted">In euros; type . or , for the decimals.</Field.Description>
  </Field.Root>
</div>
