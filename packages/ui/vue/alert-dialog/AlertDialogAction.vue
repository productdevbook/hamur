<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '../../styles/utils.ts'
import { Button } from '../button'

// `variant`, `size` and every other attribute fall through to the Button.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <Button data-slot="alert-dialog-action" :class="cn(props.class)">
    <slot />
  </Button>
</template>
