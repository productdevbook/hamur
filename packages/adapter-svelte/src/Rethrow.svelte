<script lang="ts">
  import { markFailure, reviveError } from "./boundary-error.ts"

  let { error }: { error: unknown } = $props()

  throw markFailure(reviveError(error))
</script>
