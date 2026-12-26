<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { SaveBar as SaveBarPrimitive } from '@hamur/ui-vue/save-bar'
import { saveBarDiscardClassName } from '../../styles/save-bar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SaveBarPrimitive.Discard
    data-slot="save-bar-discard"
    :class="cn(saveBarDiscardClassName, props.class)"
  >
    <slot />
  </SaveBarPrimitive.Discard>
</template>
