<script lang="ts">
  import { useAsyncData } from "@hamur/adapter-svelte"
  import IdField from "./IdField.svelte"

  useAsyncData("ids-data", async () => "Ada")
</script>

<IdField label="Shared" />
