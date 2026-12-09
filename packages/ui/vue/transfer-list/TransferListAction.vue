<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { VariantProps } from 'class-variance-authority'
import { TransferList as TransferListPrimitive } from '@hamur/ui-vue/transfer-list'
import type { TransferListActionState } from '@hamur/ui-vue/transfer-list'
import {
  transferListActionClassName,
  transferListActionIconClassName,
} from '../../styles/transfer-list.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

type ButtonVariants = VariantProps<typeof buttonVariants>
type TransferListActionName = TransferListActionState['action']

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    action: TransferListActionName
    variant?: ButtonVariants['variant']
    size?: ButtonVariants['size']
  }>(),
  { variant: 'outline', size: 'icon-sm' },
)

const actionIcons: Record<TransferListActionName, string[]> = {
  moveToTarget: ['m9 18 6-6-6-6'],
  moveAllToTarget: ['m6 17 5-5-5-5', 'm13 17 5-5-5-5'],
  moveToSource: ['m15 18-6-6 6-6'],
  moveAllToSource: ['m11 17-5-5 5-5', 'm18 17-5-5 5-5'],
  moveUp: ['m18 15-6-6-6 6'],
  moveDown: ['m6 9 6 6 6-6'],
}
</script>

<template>
  <TransferListPrimitive.Action
    :action="action"
    data-slot="transfer-list-action"
    :class="
      cn(
        buttonVariants({ variant: props.variant, size: props.size }),
        transferListActionClassName,
        props.class,
      )
    "
  >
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
        :class="
          action === 'moveUp' || action === 'moveDown' ? undefined : transferListActionIconClassName
        "
      >
        <path v-for="d in actionIcons[action]" :key="d" :d="d" />
      </svg>
    </slot>
  </TransferListPrimitive.Action>
</template>
