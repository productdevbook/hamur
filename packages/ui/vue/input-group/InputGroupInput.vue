<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { inputGroupInputClassName } from '../../styles/input-group.ts'
import { cn } from '../../styles/utils.ts'
import { Input } from '../input'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <Input data-slot="input-group-control" :class="cn(inputGroupInputClassName, props.class)" />
</template>
