<script setup lang="ts">
import { h } from 'vue'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'

const outline = h(Button, { variant: 'outline' })
</script>

<template>
  <Dialog>
    <DialogTrigger :render="outline">Open dialog</DialogTrigger>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Rename project</DialogTitle>
        <DialogDescription>The new name shows everywhere the project is listed.</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <DialogClose :render="outline">Cancel</DialogClose>
        <Button>Save</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
