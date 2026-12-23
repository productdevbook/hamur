<script lang="ts">
import { loadForm } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = { form: read(loadForm) }
</script>

<script setup lang="ts">
import { Form, useAction, useData, useForm, useNavigation, useRouter } from "@hamur/adapter-vue"
import { saveForm } from "#server"
import { computed } from "vue"

interface Result {
  errors?: { title?: string }
  saved?: string
}

const loaded = useData(reads)
const data = computed(() => loaded.value.form)
const save = useAction(saveForm)
const saving = useForm(saveForm)
const navigation = useNavigation()
const router = useRouter()
const shown = () => (save.failure?.data ?? save.state) as Result | undefined
</script>

<template>
  <main>
    <h1>Form</h1>
    <p>Loads: {{ data.loads }}</p>
    <Form :action="saveForm">
      <input name="title" />
      <button>Save</button>
    </Form>
    <p v-if="saving.pending">Saving…</p>
    <p v-if="save.pending">Action pending</p>
    <p v-if="shown()?.errors?.title">Error: {{ shown()?.errors?.title }}</p>
    <p v-if="shown()?.saved">Saved: {{ shown()?.saved }}</p>
    <p>Revalidation: {{ navigation.revalidation ?? "idle" }}</p>
    <button type="button" @click="router.refresh()">Reload</button>
  </main>
</template>
