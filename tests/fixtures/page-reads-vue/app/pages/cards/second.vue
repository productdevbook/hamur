<script lang="ts">
import { read } from "@hamur/adapter-vue"
import { getPost } from "#server"

export const meta = { layout: false }

export const reads = { post: read(getPost, { id: "second", view: "full" }) }
</script>

<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"
import PostCard from "../../components/PostCard.vue"

const data = useData(reads)
</script>

<template>
  <PostCard :post="data.post" />
</template>
