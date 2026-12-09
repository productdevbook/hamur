<script lang="ts">
  import { Button } from '#lib/components/ui/button/index.js'
  import {
    Form,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
  } from '#lib/components/ui/form/index.js'
  import { Input } from '#lib/components/ui/input/index.js'

  // Stands in for a server action: "admin" is taken.
  async function register(username: string): Promise<Record<string, string>> {
    return username === 'admin' ? { username: 'That username is taken.' } : {}
  }

  let errors = $state<Record<string, string>>({})
</script>

<Form
  class="flex w-72 flex-col gap-4"
  {errors}
  onFormSubmit={async (values) => (errors = await register(String(values.username)))}
>
  <FormField
    name="username"
    validate={(value) => (String(value ?? '').length < 3 ? 'Use at least 3 characters.' : null)}
  >
    {#snippet render(props)}
      <FormItem {...props} />
    {/snippet}
    <FormLabel>Username</FormLabel>
    <Input placeholder="admin" />
    <FormDescription>Your public display name.</FormDescription>
    <FormMessage />
  </FormField>
  <Button type="submit" class="self-start">Create account</Button>
</Form>
