<script module lang="ts">
  import { param, read, searchParam } from "@hamur/adapter-svelte"
  import { getPost, getVisit, listComments } from "#server"

  export const meta = { layout: "section", rules: { stream: true } }

  export const reads = {
    post: read(getPost, { id: param("id"), view: searchParam("view") }),
    visit: read(getVisit),
    comments: read(listComments, { id: param("id") }, { lazy: true }),
  }

  let renders = 0
</script>

<script lang="ts">
  import { Await, useData, useHead, useResponseHeader } from "@hamur/adapter-svelte"
  import { reads as sectionReads } from "../../layouts/section.svelte"

  const data = useData(reads)
  const section = useData(sectionReads)
  useHead(() => ({ title: data.value.post.title }))
  useResponseHeader("x-renders").value = String(++renders)
</script>

<main>
  <h1>{data.value.post.title}</h1>
  <p>View: {data.value.post.view}, visit {data.value.visit.run}</p>
  <p>Above: {section.value.post.name}</p>
  <Await resolve={data.value.comments}>
    {#snippet fallback()}<p>Comments on their way</p>{/snippet}
    {#snippet children(list)}<p>{list.join()}</p>{/snippet}
  </Await>
</main>
