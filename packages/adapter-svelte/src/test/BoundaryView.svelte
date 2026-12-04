<script lang="ts">
  import { useError } from "../index.ts"

  let { error, clearError }: { error: { status: number; message: string }; clearError: () => void } = $props()
  const seen = useError()
</script>

<section>{`Boundary ${error.status} ${error.message} ${seen.value?.message} ${typeof clearError}`}</section>
