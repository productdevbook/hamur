<script setup lang="ts">
import { Cascader } from '@hamur/ui-vue/cascader'
import { play } from '../play'

const labels: Record<string, string> = {
  asia: 'Asia',
  japan: 'Japan',
  tokyo: 'Tokyo',
  osaka: 'Osaka',
  kyoto: 'Kyoto',
  korea: 'Korea',
  seoul: 'Seoul',
  busan: 'Busan',
  europe: 'Europe',
  france: 'France',
  paris: 'Paris',
  lyon: 'Lyon',
  germany: 'Germany',
  berlin: 'Berlin',
  munich: 'Munich',
  americas: 'Americas',
  canada: 'Canada',
  toronto: 'Toronto',
  vancouver: 'Vancouver',
  brazil: 'Brazil',
  'sao-paulo': 'São Paulo',
  rio: 'Rio de Janeiro',
}
const children: Record<string, string[]> = {
  asia: ['japan', 'korea'],
  japan: ['tokyo', 'osaka', 'kyoto'],
  korea: ['seoul', 'busan'],
  europe: ['france', 'germany'],
  france: ['paris', 'lyon'],
  germany: ['berlin', 'munich'],
  americas: ['canada', 'brazil'],
  canada: ['toronto', 'vancouver'],
  brazil: ['sao-paulo', 'rio'],
}
const roots = ['asia', 'europe', 'americas']

const getItemChildren = (value: string) => children[value]
const itemToStringLabel = (value: string) => labels[value]
</script>

<template>
  <!-- Typing replaces the columns with one list of the cities whose path matches, shown as paths. -->
  <Cascader.Root
    :items="roots"
    :get-item-children="getItemChildren"
    :item-to-string-label="itemToStringLabel"
    v-bind="play('Root')"
  >
    <div class="field">
      <Cascader.Label class="select-label" v-bind="play('Label')">Destination</Cascader.Label>
      <Cascader.Trigger class="select" v-bind="play('Trigger')">
        <Cascader.Value
          class="select-value cascader-value"
          placeholder="Choose a city"
          v-bind="play('Value')"
        />
        <Cascader.Icon class="select-icon" v-bind="play('Icon')" />
      </Cascader.Trigger>
    </div>
    <Cascader.Portal v-bind="play('Portal')">
      <Cascader.Positioner class="select-positioner" :side-offset="6" v-bind="play('Positioner')">
        <Cascader.Popup class="select-popup cascader-popup" v-bind="play('Popup')">
          <Cascader.Input
            class="input cascader-input"
            placeholder="Search cities"
            aria-label="Search cities"
            v-bind="play('Input')"
          />
          <Cascader.Columns class="cascader-columns" aria-label="Places" v-bind="play('Columns')">
            <template #column="column">
              <Cascader.Column
                :key="column.results ? 'results' : column.level"
                :column="column"
                class="cascader-column"
                v-bind="play('Column')"
              >
                <template #item="value">
                  <Cascader.Item
                    :key="value"
                    :value="value"
                    class="cascader-item"
                    v-bind="play('Item')"
                  >
                    <Cascader.ItemText class="cascader-item-text" v-bind="play('ItemText')" />
                    <Cascader.ItemIndicator
                      class="cascader-item-indicator"
                      v-bind="play('ItemIndicator')"
                    >
                      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                        <path d="M3 8.5l3 3 7-7" />
                      </svg>
                    </Cascader.ItemIndicator>
                    <Cascader.ItemIcon class="cascader-item-icon" v-bind="play('ItemIcon')">
                      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                        <path d="M6 4l4 4-4 4" />
                      </svg>
                    </Cascader.ItemIcon>
                  </Cascader.Item>
                </template>
              </Cascader.Column>
            </template>
          </Cascader.Columns>
          <Cascader.Empty class="cascader-empty" v-bind="play('Empty')"
            >No cities found</Cascader.Empty
          >
        </Cascader.Popup>
      </Cascader.Positioner>
    </Cascader.Portal>
  </Cascader.Root>
</template>
