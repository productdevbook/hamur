<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { SaveBar as SaveBarPrimitive } from '@hamur/ui-vue/save-bar'
import { saveBarSaveClassName } from '../../styles/save-bar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SaveBarPrimitive.Save data-slot="save-bar-save" :class="cn(saveBarSaveClassName, props.class)">
    <slot />
  </SaveBarPrimitive.Save>
</template>
