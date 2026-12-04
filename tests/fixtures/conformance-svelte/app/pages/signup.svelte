<script lang="ts">
  import { Form, useForm } from "@hamur/adapter-svelte"
  import { actionSignup } from "#server"

  const form = useForm(actionSignup)
  const joined = () => ((form.result as { ok?: boolean } | undefined)?.ok ? "yes" : "no")
</script>

<main>
  <h1>Signup</h1>
  <Form action={actionSignup}>
    <input {...form.fields.email.as("email")} />
    <input name="note" />
    {#each form.fields.email.issues() as issue, at (at)}
      <p>Email: {issue.message}</p>
    {/each}
    <button>Join</button>
  </Form>
  <p>Pending: {form.pending}</p>
  <p>Joined: {joined()}</p>
</main>
