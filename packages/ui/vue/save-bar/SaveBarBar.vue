<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { SaveBar as SaveBarPrimitive } from '@hamur/ui-vue/save-bar'
import { saveBarBarClassName } from '../../styles/save-bar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SaveBarPrimitive.Bar data-slot="save-bar-bar" :class="cn(saveBarBarClassName, props.class)">
    <slot />
  </SaveBarPrimitive.Bar>
</template>
