<script lang="ts">
  import { Skeleton } from '#lib/components/ui/skeleton/index.js'
</script>

<div class="flex items-center gap-3">
  <Skeleton class="size-10 rounded-full" />
  <div class="flex flex-col gap-2">
    <Skeleton class="h-4 w-48" />
    <Skeleton class="h-4 w-32" />
  </div>
</div>
