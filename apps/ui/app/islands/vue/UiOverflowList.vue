<script setup lang="ts">
import { h } from 'vue'
import { Badge } from '@hamur/ui/vue/badge'
import { Button } from '@hamur/ui/vue/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@hamur/ui/vue/dropdown-menu'
import {
  OverflowList,
  OverflowListHiddenItems,
  OverflowListIndicator,
  OverflowListItem,
} from '@hamur/ui/vue/overflow-list'

const teams = [
  'Design',
  'Engineering',
  'Marketing',
  'Sales',
  'Support',
  'Legal',
  'Finance',
  'People',
]
const labels = { indicator: '{count} more teams' }
const trigger = (label: string) =>
  h(Button, { variant: 'outline', size: 'xs', 'aria-label': label })
</script>

<template>
  <div class="flex flex-col gap-2">
    <div class="w-72 max-w-full min-w-32 resize-x overflow-hidden rounded-lg border p-2">
      <OverflowList :labels="labels">
        <OverflowListItem v-for="team in teams" :key="team" :value="team">
          <Badge variant="secondary">{{ team }}</Badge>
        </OverflowListItem>
        <OverflowListIndicator v-slot="state">
          <DropdownMenu>
            <DropdownMenuTrigger :render="trigger(state.label)">
              {{ state.hiddenCount }} more
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <OverflowListHiddenItems v-slot="entry">
                <DropdownMenuItem>{{ entry.value }}</DropdownMenuItem>
              </OverflowListHiddenItems>
            </DropdownMenuContent>
          </DropdownMenu>
        </OverflowListIndicator>
      </OverflowList>
    </div>
    <p class="text-sm text-muted-foreground">Drag the corner to resize the row.</p>
  </div>
</template>
