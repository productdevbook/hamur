<script lang="ts">
  import { createError } from "hamur/app"
  import type { ErrorPageProps } from "hamur/app"

  let { error }: { error: ErrorPageProps } = $props()

  // A boundary entry sits in the same svelte:boundary markup that the server writes for a render error, so hydration finds it.
  throw createError({ status: error.status, message: error.message })
</script>
