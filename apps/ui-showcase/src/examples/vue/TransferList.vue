<script setup lang="ts">
import { TransferList } from '@hamur/ui-vue/transfer-list'
import { play } from '../play'

const upgrades = [
  'Leather seats',
  'Front seat warmers',
  'Rear bike rack',
  'Rear seat warmers',
  'Sunroof',
  'Tow hitch',
]
</script>

<template>
  <div class="stack">
    <h3 id="transfer-list-upgrades" class="transfer-list-heading">Upgrades</h3>
    <TransferList.Root
      class="transfer-list"
      aria-labelledby="transfer-list-upgrades"
      :items="upgrades"
      v-bind="play('Root')"
    >
      <TransferList.Source class="transfer-list-side" v-bind="play('Source')">
        <TransferList.Label class="transfer-list-label" v-bind="play('Label')">
          Available
        </TransferList.Label>
        <TransferList.List class="transfer-list-list" v-bind="play('List')">
          <template #item="item">
            <TransferList.Item
              :key="item"
              class="transfer-list-item"
              :value="item"
              v-bind="play('Item')"
            >
              <TransferList.ItemIndicator
                class="transfer-list-item-indicator"
                v-bind="play('ItemIndicator')"
              >
                ✓
              </TransferList.ItemIndicator>
              <TransferList.ItemText class="transfer-list-item-text" v-bind="play('ItemText')">
                {{ item }}
              </TransferList.ItemText>
            </TransferList.Item>
          </template>
        </TransferList.List>
        <TransferList.Empty class="transfer-list-empty" v-bind="play('Empty')">
          Every upgrade is chosen
        </TransferList.Empty>
      </TransferList.Source>
      <div class="transfer-list-actions">
        <TransferList.Action class="button" action="moveToTarget" v-bind="play('Action')">
          Add
        </TransferList.Action>
        <TransferList.Action
          class="button button-square"
          action="moveAllToTarget"
          v-bind="play('Action')"
        >
          <svg
            class="transfer-list-icon"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path d="M6 7l5 5-5 5M13 7l5 5-5 5" />
          </svg>
        </TransferList.Action>
        <TransferList.Action class="button" action="moveToSource" v-bind="play('Action')">
          Remove
        </TransferList.Action>
        <TransferList.Action
          class="button button-square transfer-list-back"
          action="moveAllToSource"
          v-bind="play('Action')"
        >
          <svg
            class="transfer-list-icon"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path d="M6 7l5 5-5 5M13 7l5 5-5 5" />
          </svg>
        </TransferList.Action>
      </div>
      <TransferList.Target class="transfer-list-side" v-bind="play('Target')">
        <TransferList.Label class="transfer-list-label" v-bind="play('Label')">
          Chosen
        </TransferList.Label>
        <TransferList.List class="transfer-list-list" v-bind="play('List')">
          <template #item="item">
            <TransferList.Item
              :key="item"
              class="transfer-list-item"
              :value="item"
              v-bind="play('Item')"
            >
              <TransferList.ItemIndicator
                class="transfer-list-item-indicator"
                v-bind="play('ItemIndicator')"
              >
                ✓
              </TransferList.ItemIndicator>
              <TransferList.ItemText class="transfer-list-item-text" v-bind="play('ItemText')">
                {{ item }}
              </TransferList.ItemText>
            </TransferList.Item>
          </template>
        </TransferList.List>
        <TransferList.Empty class="transfer-list-empty" v-bind="play('Empty')">
          No upgrades chosen
        </TransferList.Empty>
      </TransferList.Target>
    </TransferList.Root>
    <p class="muted">
      Enter moves the selected upgrades, or the focused one, to the other list; Delete moves them
      back.
    </p>
  </div>
</template>
