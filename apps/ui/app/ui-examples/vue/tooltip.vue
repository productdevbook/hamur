<script setup lang="ts">
import { h } from 'vue'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

const outline = h(Button, { variant: 'outline' })
</script>

<template>
  <Tooltip>
    <TooltipTrigger :render="outline">Hover</TooltipTrigger>
    <TooltipContent>
      <p>Add to library</p>
    </TooltipContent>
  </Tooltip>
</template>
