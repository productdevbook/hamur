<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import {
  nativeSelectClassName,
  nativeSelectIconClassName,
  nativeSelectWrapperClassName,
} from '../../styles/native-select.ts'
import { cn } from '../../styles/utils.ts'

// `class` styles the wrapper; every other attribute goes to the <select>, as React's `...props`.
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{ class?: HTMLAttributes['class']; size?: 'sm' | 'default' }>(),
  { size: 'default' },
)
</script>

<template>
  <div
    :class="cn(nativeSelectWrapperClassName, props.class)"
    data-slot="native-select-wrapper"
    :data-size="size"
  >
    <select
      data-slot="native-select"
      :data-size="size"
      :class="nativeSelectClassName"
      v-bind="$attrs"
    >
      <slot />
    </select>
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      :class="nativeSelectIconClassName"
      aria-hidden="true"
      data-slot="native-select-icon"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  </div>
</template>
