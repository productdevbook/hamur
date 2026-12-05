<script lang="ts">
  import { useAsyncData } from "@hamur/adapter-svelte"
  import IdField from "../components/IdField.svelte"
  import IdShared from "../components/IdShared.svelte"

  const result = useAsyncData("ids-data", async () => "Ada")
</script>

<main>
  <h1>Ids</h1>
  <p>Data: {result.data}</p>
  <IdField label="Own" />
  <IdShared />
</main>
