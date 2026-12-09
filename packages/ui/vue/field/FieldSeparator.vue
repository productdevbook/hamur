<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import {
  fieldSeparatorClassName,
  fieldSeparatorContentClassName,
  fieldSeparatorLineClassName,
} from '../../styles/field.ts'
import { cn } from '../../styles/utils.ts'
import { Separator } from '../separator'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div
    data-slot="field-separator"
    :data-content="!!$slots.default"
    :class="cn(fieldSeparatorClassName, props.class)"
  >
    <Separator :class="fieldSeparatorLineClassName" />
    <span
      v-if="$slots.default"
      :class="fieldSeparatorContentClassName"
      data-slot="field-separator-content"
    >
      <slot />
    </span>
  </div>
</template>
