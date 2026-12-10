<script setup lang="ts">
import {
  TransferList,
  TransferListAction,
  TransferListActions,
  TransferListEmpty,
  TransferListItem,
  TransferListItemIndicator,
  TransferListItemText,
  TransferListLabel,
  TransferListList,
  TransferListSource,
  TransferListTarget,
} from '@/components/ui/transfer-list'

const upgrades = ['Leather seats', 'Front seat warmers', 'Rear bike rack', 'Sunroof']
const actions = ['moveAllToTarget', 'moveToTarget', 'moveToSource', 'moveAllToSource'] as const
</script>

<template>
  <TransferList aria-label="Upgrades" :items="upgrades" :default-value="['Rear bike rack']">
    <TransferListSource>
      <TransferListLabel>Available</TransferListLabel>
      <TransferListList :default-selection="['Sunroof']">
        <template #item="item">
          <TransferListItem :key="item" :value="item">
            <TransferListItemText>{{ item }}</TransferListItemText>
            <TransferListItemIndicator keep-mounted />
          </TransferListItem>
        </template>
      </TransferListList>
      <TransferListEmpty>No upgrades available</TransferListEmpty>
    </TransferListSource>
    <TransferListActions>
      <TransferListAction v-for="action in actions" :key="action" :action="action" />
    </TransferListActions>
    <TransferListTarget>
      <TransferListLabel>Chosen</TransferListLabel>
      <TransferListList>
        <template #item="item">
          <TransferListItem :key="item" :value="item">
            <TransferListItemText>{{ item }}</TransferListItemText>
            <TransferListItemIndicator keep-mounted />
          </TransferListItem>
        </template>
      </TransferListList>
      <TransferListEmpty>No upgrades chosen</TransferListEmpty>
    </TransferListTarget>
  </TransferList>
</template>
