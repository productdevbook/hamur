<script setup lang="ts">
import { Menu } from '@hamur/ui-vue/menu'

// Move to folder and Export filter their own items; Share does not.
const submenus = [
  {
    label: 'Move to folder',
    filter: {
      inputLabel: 'Filter folders',
      placeholder: 'e.g. Projects',
      empty: 'No folders found.',
    },
    options: ['Desktop', 'Documents', 'Downloads', 'Projects', 'Archive', 'Shared', 'Trash'],
  },
  {
    label: 'Share',
    filter: null,
    options: [
      'Email',
      'Messages',
      'AirDrop',
      'Copy link',
      'Invite collaborators',
      'Publish to web',
      'Send a copy',
    ],
  },
  {
    label: 'Export',
    filter: {
      inputLabel: 'Filter export formats',
      placeholder: 'e.g. PDF',
      empty: 'No export formats found.',
    },
    options: [
      'PDF document',
      'Word document',
      'Plain text',
      'Rich text',
      'Markdown',
      'HTML page',
      'Image',
    ],
  },
]
const sortOptions = [
  ['date', 'Date modified'],
  ['name', 'Name'],
  ['size', 'Size'],
]

// The submenus sit 4px off their trigger, and line up with the parent popup's padding.
const offset = ({ side }: { side: string }) => (side === 'top' || side === 'bottom' ? 4 : -4)
</script>

<template>
  <Menu.FilterProvider>
    <Menu.Root>
      <Menu.Trigger class="button">
        Actions
        <svg class="caret" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
          <path d="M12 6H4l4 4.5z" />
        </svg>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner :side-offset="8" align="start">
          <Menu.Popup class="menu menu-filter">
            <div class="menu-filter-field">
              <Menu.Input
                class="menu-filter-input"
                aria-label="Filter actions"
                placeholder="e.g. Save"
              />
              <Menu.Clear class="menu-filter-clear">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor">
                  <path d="m3.5 3.5 9 9m0-9-9 9" />
                </svg>
              </Menu.Clear>
            </div>
            <Menu.Empty class="menu-filter-empty">No actions found.</Menu.Empty>
            <Menu.List class="menu-filter-list">
              <Menu.Group class="menu-filter-section">
                <Menu.GroupLabel class="menu-label">File</Menu.GroupLabel>
                <Menu.Item class="menu-item">New file</Menu.Item>
                <Menu.Item class="menu-item">Open file</Menu.Item>
                <Menu.Item class="menu-item">Save</Menu.Item>
                <Menu.Item class="menu-item">Save as</Menu.Item>
                <Menu.Item class="menu-item">Duplicate</Menu.Item>
                <Menu.Item class="menu-item">Rename</Menu.Item>
              </Menu.Group>
              <Menu.Group class="menu-filter-section">
                <Menu.Separator class="menu-separator" />
                <Menu.GroupLabel class="menu-label">Organize</Menu.GroupLabel>
                <template v-for="submenu in submenus" :key="submenu.label">
                  <Menu.FilterProvider v-if="submenu.filter">
                    <Menu.SubmenuRoot>
                      <Menu.SubmenuTrigger class="menu-item">{{
                        submenu.label
                      }}</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner :side-offset="offset" :align-offset="offset">
                          <Menu.Popup class="menu menu-filter">
                            <div class="menu-filter-field">
                              <Menu.Input
                                class="menu-filter-input"
                                :aria-label="submenu.filter.inputLabel"
                                :placeholder="submenu.filter.placeholder"
                              />
                              <Menu.Clear class="menu-filter-clear">
                                <svg
                                  width="16"
                                  height="16"
                                  viewBox="0 0 16 16"
                                  fill="none"
                                  stroke="currentColor"
                                >
                                  <path d="m3.5 3.5 9 9m0-9-9 9" />
                                </svg>
                              </Menu.Clear>
                            </div>
                            <Menu.Empty class="menu-filter-empty">{{
                              submenu.filter.empty
                            }}</Menu.Empty>
                            <Menu.List class="menu-filter-list">
                              <Menu.Item
                                v-for="option in submenu.options"
                                :key="option"
                                class="menu-item"
                              >
                                {{ option }}
                              </Menu.Item>
                            </Menu.List>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.FilterProvider>
                  <Menu.SubmenuRoot v-else>
                    <Menu.SubmenuTrigger class="menu-item">{{ submenu.label }}</Menu.SubmenuTrigger>
                    <Menu.Portal>
                      <Menu.Positioner :side-offset="offset" :align-offset="offset">
                        <Menu.Popup class="menu menu-filter">
                          <Menu.List class="menu-filter-list">
                            <Menu.Item
                              v-for="option in submenu.options"
                              :key="option"
                              class="menu-item"
                            >
                              {{ option }}
                            </Menu.Item>
                          </Menu.List>
                        </Menu.Popup>
                      </Menu.Positioner>
                    </Menu.Portal>
                  </Menu.SubmenuRoot>
                </template>
                <Menu.Item class="menu-item">Download a copy</Menu.Item>
                <Menu.Item class="menu-item">Delete</Menu.Item>
              </Menu.Group>
              <Menu.RadioGroup class="menu-filter-section" default-value="date">
                <Menu.Separator class="menu-separator" />
                <Menu.GroupLabel class="menu-label">Sort by</Menu.GroupLabel>
                <Menu.RadioItem
                  v-for="[value, label] in sortOptions"
                  :key="value"
                  class="menu-choice"
                  :value="value"
                >
                  <Menu.RadioItemIndicator class="menu-choice-indicator">
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                    >
                      <path d="m2.5 8.5 4 4 7-9" />
                    </svg>
                  </Menu.RadioItemIndicator>
                  <span class="menu-choice-text">{{ label }}</span>
                </Menu.RadioItem>
              </Menu.RadioGroup>
              <Menu.Group class="menu-filter-section">
                <Menu.Separator class="menu-separator" />
                <Menu.GroupLabel class="menu-label">View</Menu.GroupLabel>
                <Menu.CheckboxItem
                  v-for="(label, index) in [
                    'Show details',
                    'Show sidebar',
                    'Keep available offline',
                  ]"
                  :key="label"
                  class="menu-choice"
                  :default-checked="index === 0"
                >
                  <Menu.CheckboxItemIndicator class="menu-choice-indicator">
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                    >
                      <path d="m2.5 8.5 4 4 7-9" />
                    </svg>
                  </Menu.CheckboxItemIndicator>
                  <span class="menu-choice-text">{{ label }}</span>
                </Menu.CheckboxItem>
              </Menu.Group>
            </Menu.List>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  </Menu.FilterProvider>
</template>
