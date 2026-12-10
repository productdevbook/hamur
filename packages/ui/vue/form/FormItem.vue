<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { formItemClassName } from '../../styles/form.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="form-item" :class="cn(formItemClassName, props.class)">
    <slot />
  </div>
</template>
