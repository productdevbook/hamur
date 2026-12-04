<script lang="ts">
  import { useHead } from "@hamur/adapter-svelte"

  let { text }: { text: string } = $props()
  useHead({ meta: [{ name: "k67-child", content: "set" }] })
</script>

<p id="k67-child">{text}</p>
