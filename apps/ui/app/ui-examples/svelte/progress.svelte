<script lang="ts">
  import { Progress } from '#lib/components/ui/progress/index.js'

  let progress = $state(13)

  $effect(() => {
    const timer = setTimeout(() => (progress = 66), 500)
    return () => clearTimeout(timer)
  })
</script>

<Progress value={progress} class="w-60" aria-label="Upload progress" />
