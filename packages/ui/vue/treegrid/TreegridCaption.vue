<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Treegrid as TreegridPrimitive } from '@hamur/ui-vue/treegrid'
import { treegridCaptionClassName } from '../../styles/treegrid.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TreegridPrimitive.Caption
    data-slot="treegrid-caption"
    :class="cn(treegridCaptionClassName, props.class)"
  >
    <slot />
  </TreegridPrimitive.Caption>
</template>
