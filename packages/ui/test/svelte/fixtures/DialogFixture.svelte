<script lang="ts">
  import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
  } from '../../../svelte/dialog'

  let {
    root = {},
    content = {},
    footer = {},
  }: {
    root?: Record<string, any>
    content?: Record<string, any>
    footer?: Record<string, any>
  } = $props()
</script>

<Dialog {...root}>
  <DialogTrigger data-testid="trigger">Open</DialogTrigger>
  <DialogContent data-testid="content" {...content}>
    <DialogHeader data-testid="header">
      <DialogTitle>Edit profile</DialogTitle>
      <DialogDescription>Make changes to your profile.</DialogDescription>
    </DialogHeader>
    <DialogFooter data-testid="footer" {...footer}>
      <DialogClose data-testid="cancel">Cancel</DialogClose>
    </DialogFooter>
  </DialogContent>
</Dialog>
