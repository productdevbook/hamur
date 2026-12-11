<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { SearchField } from '@hamur/ui-svelte/search-field'
  import { play } from './_play'

  let value = $state('headless')
  let reason = $state<string | null>(null)
  function onValueChange(next: string, details: { reason: string }) {
    value = next
    reason = details.reason
  }
  function reset() {
    value = 'headless'
    reason = null
  }
</script>

<div class="stack">
  <Field.Root class="field">
    <Field.Label>Search packages</Field.Label>
    <SearchField.Root class="search-field" {value} {...play('Root', { onValueChange })}>
      <SearchField.Icon class="search-field-icon" {...play('Icon')}>
        <svg class="search-field-svg" viewBox="0 0 16 16">
          <circle cx="7" cy="7" r="4.5" />
          <path d="m10.5 10.5 3 3" />
        </svg>
      </SearchField.Icon>
      <SearchField.Input class="input search-field-input" {...play('Input')} />
      <SearchField.Clear class="search-field-clear" {...play('Clear')}>
        <svg class="search-field-svg" viewBox="0 0 16 16">
          <path d="M4 4l8 8M12 4l-8 8" />
        </svg>
      </SearchField.Clear>
    </SearchField.Root>
  </Field.Root>
  <div class="row">
    <button class="button" type="button" onclick={reset}>Reset</button>
  </div>
  <p class="muted">Value: {value || '(empty)'}</p>
  <p class="muted">Reason: {reason ?? 'set by the app'}</p>
</div>
