<script module lang="ts">
  import { read } from "@hamur/adapter-svelte"
  import { getPost } from "#server"

  export const meta = { layout: false }

  export const reads = { post: read(getPost, { id: "second", view: "full" }) }
</script>

<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"
  import PostCard from "../../components/PostCard.svelte"

  const data = useData(reads)
</script>

<PostCard post={data.value.post} />
