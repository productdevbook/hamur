<script setup lang="ts">
import { Form, useAction } from "@hamur/adapter-vue"
import { k76Save } from "#server"

const save = useAction(k76Save)
</script>

<template>
  <main>
    <h1>K76</h1>
    <p>
      Failure: {{ save.failure ? `${save.failure.status} ${(save.failure.data as { error: string }).error}` : "none" }}
    </p>
    <p>Result: {{ save.state ?? "none" }}</p>
    <Form :action="k76Save">
      <input name="name" value="" />
      <button>Save</button>
    </Form>
  </main>
</template>
