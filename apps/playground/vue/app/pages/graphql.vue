<script setup lang="ts">
import { ref } from "vue"
import { $graphql } from "hamur/app"
import { Link, useData } from "@hamur/adapter-vue"
import { LikeNote } from "#hamur/graphql-operations"

const data = useData<{ id: string; text: string; likes: number }[]>()
const notes = ref(data.value.map((note) => ({ ...note })))
const error = ref("")

async function like(id: string) {
  error.value = ""
  const { data, errors } = await $graphql(LikeNote, { id })
  if (errors) {
    error.value = errors[0]!.message
    return
  }
  const updated = data!.likeNote
  notes.value = notes.value.map((note) => (note.id === updated.id ? updated : note))
}
</script>

<template>
  <main>
    <h1>GraphQL</h1>
    <ul>
      <li v-for="note in notes" :key="note.id">
        {{ note.text }} ({{ note.likes }} likes)
        <button type="button" @click="like(note.id)">Like {{ note.id }}</button>
      </li>
    </ul>
    <p v-if="error">{{ error }}</p>
    <nav>
      <Link to="/">Home</Link>
    </nav>
  </main>
</template>
