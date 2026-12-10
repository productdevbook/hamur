<script setup lang="ts">
import { h, ref } from 'vue'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'

// Stands in for a server action: "admin" is taken.
async function register(username: string): Promise<Record<string, string>> {
  return username === 'admin' ? { username: 'That username is taken.' } : {}
}

const errors = ref<Record<string, string>>({})

async function submit(values: Record<string, unknown>) {
  errors.value = await register(String(values.username))
}

const validate = (value: unknown) =>
  String(value ?? '').length < 3 ? 'Use at least 3 characters.' : null
</script>

<template>
  <Form class="flex w-72 flex-col gap-4" :errors="errors" @form-submit="submit">
    <FormField name="username" :validate="validate" :render="h(FormItem)">
      <FormLabel>Username</FormLabel>
      <Input placeholder="admin" />
      <FormDescription>Your public display name.</FormDescription>
      <FormMessage />
    </FormField>
    <Button type="submit" class="self-start">Create account</Button>
  </Form>
</template>
