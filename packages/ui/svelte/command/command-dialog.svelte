<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { ClassValue } from 'svelte/elements'
  import type { DialogRootProps } from '@hamur/ui-svelte/dialog'
  import {
    commandDialogContentClassName,
    commandDialogHeaderClassName,
  } from '../../styles/command.ts'
  import { cn } from '../../styles/utils.ts'
  import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../dialog'

  let {
    title = 'Command Palette',
    description = 'Search for a command to run...',
    children,
    class: className,
    showCloseButton = false,
    ...restProps
  }: Omit<DialogRootProps, 'children'> & {
    title?: string
    description?: string
    class?: ClassValue
    showCloseButton?: boolean
    children: Snippet
  } = $props()
</script>

<Dialog {...restProps}>
  <DialogHeader class={commandDialogHeaderClassName}>
    <DialogTitle>{title}</DialogTitle>
    <DialogDescription>{description}</DialogDescription>
  </DialogHeader>
  <DialogContent class={cn(commandDialogContentClassName, className)} {showCloseButton}>
    {@render children()}
  </DialogContent>
</Dialog>
