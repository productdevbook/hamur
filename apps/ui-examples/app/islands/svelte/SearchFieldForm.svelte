<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'
  import { SearchField } from '@hamur/ui-svelte/search-field'
  import { play } from './_play'

  let submitted = $state('')
  function onFormSubmit(_values: unknown, details: { event: Event }) {
    const form = details.event.target as HTMLFormElement
    submitted = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
  }
</script>

<Form class="stack" {onFormSubmit}>
  <Field.Root name="query" class="field">
    <Field.Label>Search the catalogue</Field.Label>
    <SearchField.Root class="search-field" {...play('Root')}>
      <SearchField.Icon class="search-field-icon" {...play('Icon')}>
        <svg class="search-field-svg" viewBox="0 0 16 16">
          <circle cx="7" cy="7" r="4.5" />
          <path d="m10.5 10.5 3 3" />
        </svg>
      </SearchField.Icon>
      <SearchField.Input
        class="input search-field-input"
        placeholder="Lamps, chairs, rugs"
        {...play('Input')}
      />
      <SearchField.Clear class="search-field-clear" {...play('Clear')}>
        <svg class="search-field-svg" viewBox="0 0 16 16">
          <path d="M4 4l8 8M12 4l-8 8" />
        </svg>
      </SearchField.Clear>
    </SearchField.Root>
    <Field.Description class="muted">Enter submits the form.</Field.Description>
  </Field.Root>
  <div class="row">
    <button class="button" type="submit">Search</button>
    <button class="button" type="reset">Reset</button>
  </div>
  {#if submitted}
    <pre class="output">{submitted}</pre>
  {/if}
</Form>
