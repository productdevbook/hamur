<script lang="ts">
  import { Toast } from '../../src/toast'

  let { name }: { name: string } = $props()
  const Part = $derived((Toast as Record<string, any>)[name])
</script>

<Toast.Provider>
  <Part />
</Toast.Provider>
