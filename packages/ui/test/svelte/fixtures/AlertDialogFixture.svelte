<script lang="ts">
  import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogMedia,
    AlertDialogTitle,
    AlertDialogTrigger,
  } from '../../../svelte/alert-dialog'

  let { size, open }: { size?: 'default' | 'sm'; open?: boolean } = $props()
</script>

<AlertDialog defaultOpen={open}>
  <AlertDialogTrigger>Delete</AlertDialogTrigger>
  <AlertDialogContent {size} class="mt-7">
    <AlertDialogHeader class="mt-7">
      <AlertDialogMedia class="mt-7">!</AlertDialogMedia>
      <AlertDialogTitle class="mt-7">Are you sure?</AlertDialogTitle>
      <AlertDialogDescription class="mt-7">This cannot be undone.</AlertDialogDescription>
    </AlertDialogHeader>
    <AlertDialogFooter class="mt-7">
      <AlertDialogCancel>Cancel</AlertDialogCancel>
      <AlertDialogAction>Continue</AlertDialogAction>
    </AlertDialogFooter>
  </AlertDialogContent>
</AlertDialog>
