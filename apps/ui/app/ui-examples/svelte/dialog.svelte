<script lang="ts">
  import { Button } from '#lib/components/ui/button/index.js'
  import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
  } from '#lib/components/ui/dialog/index.js'
</script>

<Dialog>
  <DialogTrigger>
    {#snippet render(props)}
      <Button {...props} variant="outline" />
    {/snippet}
    Open dialog
  </DialogTrigger>
  <DialogContent>
    <DialogHeader>
      <DialogTitle>Rename project</DialogTitle>
      <DialogDescription>The new name shows everywhere the project is listed.</DialogDescription>
    </DialogHeader>
    <DialogFooter>
      <DialogClose>
        {#snippet render(props)}
          <Button {...props} variant="outline" />
        {/snippet}
        Cancel
      </DialogClose>
      <Button>Save</Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
