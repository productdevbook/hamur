<script setup lang="ts">
import { h } from 'vue'
import { Button } from '@/components/ui/button'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@/components/ui/popover'

const outline = h(Button, { variant: 'outline' })

const dimensions = [
  { id: 'width', label: 'Width', value: '100%' },
  { id: 'max-width', label: 'Max. width', value: '300px' },
  { id: 'height', label: 'Height', value: '25px' },
  { id: 'max-height', label: 'Max. height', value: 'none' },
]
</script>

<template>
  <Popover>
    <PopoverTrigger :render="outline">Open popover</PopoverTrigger>
    <PopoverContent class="w-80">
      <PopoverHeader>
        <PopoverTitle>Dimensions</PopoverTitle>
        <PopoverDescription>Set the dimensions for the layer.</PopoverDescription>
      </PopoverHeader>
      <FieldGroup class="gap-4">
        <Field v-for="dimension in dimensions" :key="dimension.id" orientation="horizontal">
          <FieldLabel class="w-1/2">{{ dimension.label }}</FieldLabel>
          <Input :default-value="dimension.value" class="h-8" />
        </Field>
      </FieldGroup>
    </PopoverContent>
  </Popover>
</template>
