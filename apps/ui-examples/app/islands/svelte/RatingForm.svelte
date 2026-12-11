<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'
  import { Rating } from '@hamur/ui-svelte/rating'

  const stars = [1, 2, 3, 4, 5]
  let submitted = $state('')
  function onFormSubmit(_values: unknown, details: { event: Event }) {
    const form = details.event.target as HTMLFormElement
    submitted = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
  }
</script>

<Form class="stack" {onFormSubmit}>
  <Field.Root name="stay" class="field">
    <Field.Label class="rating-label">Rate your stay</Field.Label>
    <Rating.Root class="rating" required>
      {#each stars as star (star)}
        <Rating.Item value={star} class="rating-item" />
      {/each}
    </Rating.Root>
    <Field.Description class="muted">From 1 star (poor) to 5 (excellent).</Field.Description>
    <Field.Error class="error" match="valueMissing">Choose a rating before you send.</Field.Error>
  </Field.Root>
  <button class="button" type="submit">Send</button>
  {#if submitted}
    <pre class="output">{submitted}</pre>
  {/if}
</Form>
