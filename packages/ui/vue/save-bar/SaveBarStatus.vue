<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { SaveBar as SaveBarPrimitive } from '@hamur/ui-vue/save-bar'
import { saveBarStatusClassName } from '../../styles/save-bar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SaveBarPrimitive.Status
    data-slot="save-bar-status"
    :class="cn(saveBarStatusClassName, props.class)"
  >
    <slot />
  </SaveBarPrimitive.Status>
</template>
