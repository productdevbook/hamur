<script lang="ts">
import { param, read } from "@hamur/adapter-vue"
import { loadPostsId } from "#server"

export const reads = { post: read(loadPostsId, { id: param("id") }) }
</script>

<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"
import { useI18n } from "@hamur/i18n/vue"

const { t } = useI18n()
const data = useData(reads)
</script>

<template>
  <main>
    <h1>{{ t("posts.title") }}</h1>
    <p>Post {{ data.post.id }}</p>
    <p>Loader: {{ data.post.greeting }}</p>
  </main>
</template>
