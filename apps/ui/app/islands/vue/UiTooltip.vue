<script setup lang="ts">
import { h } from 'vue'
import { Button } from '@hamur/ui/vue/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@hamur/ui/vue/tooltip'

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
