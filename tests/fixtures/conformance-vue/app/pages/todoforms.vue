<script setup lang="ts">
import { Form, useForm } from "@hamur/adapter-vue"
import { actionTodoforms } from "#server"

const form = useForm(actionTodoforms)
</script>

<template>
  <main>
    <h1>Todo forms</h1>
    <Form v-for="n in [1, 2, 3]" :key="n" :action="actionTodoforms" :instance="n">
      <input type="hidden" name="title" :value="`todo ${n}`" />
      <button>Save {{ n }}</button>
      <p>Row {{ n }} pending: {{ form.for(n).pending }}</p>
    </Form>
  </main>
</template>
