<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Cascader as CascaderPrimitive } from '@hamur/ui-vue/cascader'
import { cascaderIconClassName } from '../../styles/cascader.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CascaderPrimitive.Icon data-slot="cascader-icon" :class="cn(cascaderIconClassName, props.class)">
    <slot>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </slot>
  </CascaderPrimitive.Icon>
</template>
