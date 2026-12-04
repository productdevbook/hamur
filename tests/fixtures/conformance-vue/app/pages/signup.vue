<script setup lang="ts">
import { Form, useForm } from "@hamur/adapter-vue"
import { actionSignup } from "#server"

const form = useForm(actionSignup)
const joined = () => ((form.result as { ok?: boolean } | undefined)?.ok ? "yes" : "no")
</script>

<template>
  <main>
    <h1>Signup</h1>
    <Form :action="actionSignup">
      <input v-bind="form.fields.email.as('email')" />
      <input name="note" />
      <p v-for="(issue, at) in form.fields.email.issues()" :key="at">Email: {{ issue.message }}</p>
      <button>Join</button>
    </Form>
    <p>Pending: {{ form.pending }}</p>
    <p>Joined: {{ joined() }}</p>
  </main>
</template>
