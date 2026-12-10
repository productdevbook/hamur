<script lang="ts">
  import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '../../../svelte/dialog'

  let { open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void } = $props()
</script>

<Dialog {open} {onOpenChange}>
  <DialogTrigger>Open</DialogTrigger>
  <DialogContent>
    <DialogTitle>Title</DialogTitle>
  </DialogContent>
</Dialog>
