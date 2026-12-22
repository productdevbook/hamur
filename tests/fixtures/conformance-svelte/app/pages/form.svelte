<script module lang="ts">
  import { loadForm } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { form: read(loadForm) }
</script>

<script lang="ts">
  import { Form, useAction, useData, useForm, useNavigation, useRouter } from "@hamur/adapter-svelte"
  import { saveForm } from "#server"

  interface Result {
    errors?: { title?: string }
    saved?: string
  }

  const loaded = useData(reads)
  const data = {
    get value() {
      return loaded.value.form
    },
  }
  const save = useAction(saveForm)
  const saving = useForm(saveForm)
  const navigation = useNavigation()
  const router = useRouter()
  const shown = $derived((save.failure?.data ?? save.state) as Result | undefined)
</script>

<main>
  <h1>Form</h1>
  <p>Loads: {data.value.loads}</p>
  <Form action={saveForm}>
    <input name="title" />
    <button>Save</button>
  </Form>
  {#if saving.pending}<p>Saving…</p>{/if}
  {#if save.pending}<p>Action pending</p>{/if}
  {#if shown?.errors?.title}<p>Error: {shown.errors.title}</p>{/if}
  {#if shown?.saved}<p>Saved: {shown.saved}</p>{/if}
  <p>Revalidation: {navigation.revalidation ?? "idle"}</p>
  <button type="button" onclick={() => router.refresh()}>Reload</button>
</main>
