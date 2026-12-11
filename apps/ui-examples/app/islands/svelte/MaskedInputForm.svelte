<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'
  import { MaskedInput } from '@hamur/ui-svelte/masked-input'
  import { play } from './_play'

  let submitted = $state('')
  function onFormSubmit(_values: unknown, details: { event: Event }) {
    const form = details.event.target as HTMLFormElement
    submitted = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
  }
</script>

<Form class="stack" {onFormSubmit}>
  <Field.Root name="phone" class="field">
    <Field.Label>Phone number</Field.Label>
    <MaskedInput.Root
      class="masked-input"
      mask="(999) 999-9999"
      defaultValue="2125550123"
      required
      {...play('Root')}
    >
      <MaskedInput.Input class="input masked-input-input" autoComplete="tel-national" {...play('Input')} />
      <MaskedInput.Guide class="masked-input-guide" {...play('Guide')} />
    </MaskedInput.Root>
    <Field.Description class="muted">10 digits, area code first.</Field.Description>
    <Field.Error class="error" match="valueMissing">Enter a phone number.</Field.Error>
    <Field.Error class="error" match="patternMismatch">Enter all 10 digits.</Field.Error>
  </Field.Root>
  <div class="row">
    <button class="button" type="submit">Send</button>
    <button class="button" type="reset" onclick={() => (submitted = '')}>Reset</button>
  </div>
  {#if submitted}
    <pre class="output">{submitted}</pre>
  {/if}
</Form>
