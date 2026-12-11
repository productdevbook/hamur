<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'
  import { TextareaAutosize } from '@hamur/ui-svelte/textarea-autosize'
  import { play } from './_play'

  const FEEDBACK = 'Fast checkout.\nClear prices.'
  let submitted = $state('')
  function onFormSubmit(_values: unknown, details: { event: Event }) {
    const form = details.event.target as HTMLFormElement
    submitted = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
  }
</script>

<Form class="stack" {onFormSubmit}>
  <Field.Root name="feedback" class="field">
    <Field.Label>Feedback</Field.Label>
    <TextareaAutosize
      class="textarea-autosize"
      defaultValue={FEEDBACK}
      minRows={3}
      maxRows={8}
      required
      {...play('TextareaAutosize')}
    />
    <Field.Error class="error" match="valueMissing">Write some feedback.</Field.Error>
  </Field.Root>
  <div class="row">
    <button class="button" type="submit">Send</button>
    <button class="button" type="reset" onclick={() => (submitted = '')}>Reset</button>
  </div>
  {#if submitted}
    <pre class="output">{submitted}</pre>
  {/if}
</Form>
