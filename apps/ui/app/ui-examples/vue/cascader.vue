<script setup lang="ts">
import {
  Cascader,
  CascaderClear,
  CascaderColumn,
  CascaderColumns,
  CascaderItem,
  CascaderItemIcon,
  CascaderItemIndicator,
  CascaderItemText,
  CascaderLabel,
  CascaderPopup,
  CascaderPortal,
  CascaderPositioner,
  CascaderTrigger,
  CascaderValue,
} from '@/components/ui/cascader'

const labels: Record<string, string> = {
  asia: 'Asia',
  japan: 'Japan',
  tokyo: 'Tokyo',
  osaka: 'Osaka',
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
}
const children: Record<string, string[]> = {
  asia: ['japan', 'korea'],
  japan: ['tokyo', 'osaka'],
  korea: ['seoul', 'busan'],
  europe: ['france', 'germany'],
  france: ['paris', 'lyon'],
  germany: ['berlin', 'munich'],
}
const roots = ['asia', 'europe']
const getItemChildren = (value: string) => children[value]
const itemToStringLabel = (value: string) => labels[value]
</script>

<!-- shadcn has no Cascader; the content follows the headless Cascader's demo. -->
<template>
  <Cascader
    :items="roots"
    :get-item-children="getItemChildren"
    :item-to-string-label="itemToStringLabel"
    default-value="tokyo"
  >
    <div class="grid gap-2">
      <CascaderLabel>Location</CascaderLabel>
      <div class="flex items-center gap-1">
        <CascaderTrigger class="w-64">
          <CascaderValue placeholder="Choose a city" />
        </CascaderTrigger>
        <CascaderClear />
      </div>
    </div>
    <CascaderPortal>
      <CascaderPositioner>
        <CascaderPopup>
          <CascaderColumns aria-label="Places">
            <template #column="column">
              <CascaderColumn :key="column.level" :column="column">
                <template #item="item">
                  <CascaderItem :key="item" :value="item">
                    <CascaderItemText />
                    <CascaderItemIndicator />
                    <CascaderItemIcon />
                  </CascaderItem>
                </template>
              </CascaderColumn>
            </template>
          </CascaderColumns>
        </CascaderPopup>
      </CascaderPositioner>
    </CascaderPortal>
  </Cascader>
</template>
