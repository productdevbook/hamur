<script setup lang="ts">
import { ref } from 'vue'
import { DataTable } from '@hamur/ui-vue/data-table'
import { Virtualizer } from '@hamur/ui-vue/virtualizer'

const COLUMNS = 40
const columns = Array.from({ length: COLUMNS }, (_, index) => index)
const rows = Array.from({ length: 1000 }, (_, index) => index + 1)
const reading = (row: number, column: number) => ((row * 31 + column * 17) % 900) + 100
const range = ref({ start: 0, end: 15 })
</script>

<template>
  <div class="stack">
    <div class="virtualizer-table-scroller" style="height: 288px">
      <DataTable.Root
        class="data-table virtualizer-table"
        aria-label="Sensor readings"
        grid
        :rows="rows"
        :style="{ width: `${COLUMNS * 96}px` }"
      >
        <DataTable.Header>
          <DataTable.Row>
            <DataTable.ColumnHeader
              v-for="column in columns"
              :key="column"
              :column-index="column"
              class="data-table-head virtualizer-table-head"
            >
              {{ column === 0 ? 'Sensor' : `Hour ${column}` }}
            </DataTable.ColumnHeader>
          </DataTable.Row>
        </DataTable.Header>
        <Virtualizer
          layout="table"
          :scroll-element="null"
          :item-height="36"
          :column-count="COLUMNS"
          :column-width="96"
          @range-change="range = $event"
        >
          <template #default="{ item }">
            <DataTable.Row :value="item" class="data-table-row">
              <template v-for="column in columns" :key="column">
                <DataTable.RowHeader
                  v-if="column === 0"
                  :column-index="column"
                  class="data-table-cell virtualizer-table-cell"
                >
                  Sensor {{ item }}
                </DataTable.RowHeader>
                <DataTable.Cell
                  v-else
                  :column-index="column"
                  class="data-table-cell data-table-number virtualizer-table-cell"
                >
                  {{ reading(item, column) }}
                </DataTable.Cell>
              </template>
            </DataTable.Row>
          </template>
        </Virtualizer>
      </DataTable.Root>
    </div>
    <p class="muted">Rendered rows {{ range.start + 1 }} to {{ range.end }} of 1,000</p>
  </div>
</template>
