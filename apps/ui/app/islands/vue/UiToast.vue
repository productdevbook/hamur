<script setup lang="ts">
import { Button } from '@hamur/ui/vue/button'
import { Toaster, toast } from '@hamur/ui/vue/toast'

function show() {
  toast.add({
    title: 'Event has been created',
    description: 'Sunday, December 03, 2023 at 9:00 AM',
    actionProps: { children: 'Undo', onClick: () => console.info('Undo') },
  })
}
</script>

<template>
  <Button variant="outline" @click="show">Show Toast</Button>
  <Toaster />
</template>
