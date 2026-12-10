<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { buttonGroupSeparatorClassName } from '../../styles/button-group.ts'
import { cn } from '../../styles/utils.ts'
import { Separator } from '../separator'

const props = withDefaults(
  defineProps<{ class?: HTMLAttributes['class']; orientation?: 'horizontal' | 'vertical' }>(),
  { orientation: 'vertical' },
)
</script>

<template>
  <Separator
    data-slot="button-group-separator"
    :orientation="orientation"
    :class="cn(buttonGroupSeparatorClassName, props.class)"
  />
</template>
