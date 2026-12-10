<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useAttrs, useSlots } from 'vue'
import { TagsInput as TagsInputPrimitive } from '@hamur/ui-vue/tags-input'
import { tagsInputTagTextClassName } from '../../styles/tags-input.ts'
import { cn } from '../../styles/utils.ts'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const attrs = useAttrs()
const slots = useSlots()

// The slots go to the Base UI part as they are: without a default slot it writes the tag's value.
const element = () =>
  h(
    TagsInputPrimitive.TagText,
    {
      'data-slot': 'tags-input-tag-text',
      ...attrs,
      class: cn(tagsInputTagTextClassName, props.class),
    },
    slots,
  )
</script>

<template>
  <component :is="element()" />
</template>
