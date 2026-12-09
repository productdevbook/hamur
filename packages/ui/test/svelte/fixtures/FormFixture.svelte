<script lang="ts">
  import {
    Form,
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
  } from '../../../svelte/form'
  import { Input } from '../../../svelte/input'

  let {
    example = 'form',
    errors,
  }: { example?: 'form' | 'control'; errors?: Record<string, string> } = $props()
</script>

{#if example === 'control'}
  <FormField name="username"><FormControl /></FormField>
{:else}
  <Form {errors}>
    <FormField name="username" validate={(value) => (value ? null : 'Enter a username.')}>
      {#snippet render(props)}
        <FormItem {...props} />
      {/snippet}
      <FormLabel>Username</FormLabel>
      <Input />
      <FormDescription>Your public display name.</FormDescription>
      <FormMessage />
    </FormField>
    <button type="submit">Submit</button>
  </Form>
{/if}
