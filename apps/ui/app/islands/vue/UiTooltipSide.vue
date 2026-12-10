<script setup lang="ts">
import { h } from 'vue'
import { Button } from '@hamur/ui/vue/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@hamur/ui/vue/tooltip'

const sides = ['left', 'top', 'bottom', 'right'] as const
const outline = h(Button, { variant: 'outline', class: 'w-fit capitalize' })
</script>

<template>
  <div class="flex flex-wrap gap-2">
    <Tooltip v-for="side in sides" :key="side">
      <TooltipTrigger :render="outline">{{ side }}</TooltipTrigger>
      <TooltipContent :side="side">
        <p>Add to library</p>
      </TooltipContent>
    </Tooltip>
  </div>
</template>
