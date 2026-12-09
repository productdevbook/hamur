<script setup lang="ts">
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from '../../../vue/command'

const groups = [{ value: 'Suggestions', items: ['Calendar', 'Calculator'] }]
</script>

<template>
  <Command :items="groups">
    <CommandInput />
    <CommandList>
      <template #item="group">
        <CommandGroup :key="group.value" :items="group.items" :heading="group.value">
          <CommandItem v-for="item in group.items" :key="item" :value="item">{{
            item
          }}</CommandItem>
        </CommandGroup>
      </template>
    </CommandList>
  </Command>
</template>
