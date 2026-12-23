<script setup lang="ts">
import { DrillDownMenu } from '@hamur/ui-vue/drill-down-menu'
import { play } from './_play'
</script>

<template>
  <div class="drill-down-frame">
    <DrillDownMenu.Root class="drill-down" aria-label="All departments" v-bind="play('Root')">
      <DrillDownMenu.Viewport class="drill-down-viewport" v-bind="play('Viewport')">
        <DrillDownMenu.Level class="drill-down-level" v-bind="play('Level')">
          <DrillDownMenu.List class="drill-down-list" v-bind="play('List')">
            <DrillDownMenu.Item class="drill-down-entry" v-bind="play('Item')">
              <DrillDownMenu.Link class="drill-down-link" href="#new" active v-bind="play('Link')">
                New in
              </DrillDownMenu.Link>
            </DrillDownMenu.Item>
            <DrillDownMenu.Item class="drill-down-entry" v-bind="play('Item')">
              <DrillDownMenu.Trigger
                class="drill-down-trigger"
                value="men"
                v-bind="play('Trigger')"
              >
                Men
              </DrillDownMenu.Trigger>
            </DrillDownMenu.Item>
            <DrillDownMenu.Item class="drill-down-entry" v-bind="play('Item')">
              <DrillDownMenu.Trigger
                class="drill-down-trigger"
                value="women"
                v-bind="play('Trigger')"
              >
                Women
              </DrillDownMenu.Trigger>
            </DrillDownMenu.Item>
            <DrillDownMenu.Item class="drill-down-entry" v-bind="play('Item')">
              <DrillDownMenu.Link class="drill-down-link" href="#sale" v-bind="play('Link')">
                Sale
              </DrillDownMenu.Link>
            </DrillDownMenu.Item>
          </DrillDownMenu.List>
        </DrillDownMenu.Level>
        <DrillDownMenu.Level value="men" class="drill-down-level" v-bind="play('Level')">
          <DrillDownMenu.Back class="drill-down-back" v-bind="play('Back')">
            All departments
          </DrillDownMenu.Back>
          <DrillDownMenu.Title class="drill-down-heading" v-bind="play('Title')">
            Men
          </DrillDownMenu.Title>
          <DrillDownMenu.List class="drill-down-list" v-bind="play('List')">
            <DrillDownMenu.Item class="drill-down-entry" v-bind="play('Item')">
              <DrillDownMenu.Link class="drill-down-link" href="#men" v-bind="play('Link')">
                All Men
              </DrillDownMenu.Link>
            </DrillDownMenu.Item>
            <DrillDownMenu.Item class="drill-down-entry" v-bind="play('Item')">
              <DrillDownMenu.Trigger
                class="drill-down-trigger"
                value="shoes"
                v-bind="play('Trigger')"
              >
                Shoes
              </DrillDownMenu.Trigger>
            </DrillDownMenu.Item>
            <DrillDownMenu.Item class="drill-down-entry" v-bind="play('Item')">
              <DrillDownMenu.Link class="drill-down-link" href="#shirts" v-bind="play('Link')">
                Shirts
              </DrillDownMenu.Link>
            </DrillDownMenu.Item>
          </DrillDownMenu.List>
        </DrillDownMenu.Level>
        <DrillDownMenu.Level value="shoes" class="drill-down-level" v-bind="play('Level')">
          <DrillDownMenu.Back class="drill-down-back" v-bind="play('Back')">
            Men
          </DrillDownMenu.Back>
          <DrillDownMenu.Title class="drill-down-heading" v-bind="play('Title')">
            Shoes
          </DrillDownMenu.Title>
          <DrillDownMenu.List class="drill-down-list" v-bind="play('List')">
            <DrillDownMenu.Item class="drill-down-entry" v-bind="play('Item')">
              <DrillDownMenu.Link class="drill-down-link" href="#shoes" v-bind="play('Link')">
                All Shoes
              </DrillDownMenu.Link>
            </DrillDownMenu.Item>
            <DrillDownMenu.Item class="drill-down-entry" v-bind="play('Item')">
              <DrillDownMenu.Link class="drill-down-link" href="#boots" v-bind="play('Link')">
                Boots
              </DrillDownMenu.Link>
            </DrillDownMenu.Item>
            <DrillDownMenu.Item class="drill-down-entry" v-bind="play('Item')">
              <DrillDownMenu.Link class="drill-down-link" href="#sneakers" v-bind="play('Link')">
                Sneakers
              </DrillDownMenu.Link>
            </DrillDownMenu.Item>
          </DrillDownMenu.List>
        </DrillDownMenu.Level>
        <DrillDownMenu.Level value="women" class="drill-down-level" v-bind="play('Level')">
          <DrillDownMenu.Back class="drill-down-back" v-bind="play('Back')">
            All departments
          </DrillDownMenu.Back>
          <DrillDownMenu.Title class="drill-down-heading" v-bind="play('Title')">
            Women
          </DrillDownMenu.Title>
          <DrillDownMenu.List class="drill-down-list" v-bind="play('List')">
            <DrillDownMenu.Item class="drill-down-entry" v-bind="play('Item')">
              <DrillDownMenu.Link class="drill-down-link" href="#women" v-bind="play('Link')">
                All Women
              </DrillDownMenu.Link>
            </DrillDownMenu.Item>
            <DrillDownMenu.Item class="drill-down-entry" v-bind="play('Item')">
              <DrillDownMenu.Link class="drill-down-link" href="#dresses" v-bind="play('Link')">
                Dresses
              </DrillDownMenu.Link>
            </DrillDownMenu.Item>
            <DrillDownMenu.Item class="drill-down-entry" v-bind="play('Item')">
              <DrillDownMenu.Link class="drill-down-link" href="#bags" v-bind="play('Link')">
                Bags
              </DrillDownMenu.Link>
            </DrillDownMenu.Item>
          </DrillDownMenu.List>
        </DrillDownMenu.Level>
      </DrillDownMenu.Viewport>
    </DrillDownMenu.Root>
  </div>
</template>
