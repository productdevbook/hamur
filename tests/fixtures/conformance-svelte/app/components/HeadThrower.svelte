<script lang="ts">
  import { useHead } from "@hamur/adapter-svelte"

  useHead({ meta: [{ name: "k32-leak" }] })
  throw new Error("kaboom")
</script>

<p>Thrower</p>
