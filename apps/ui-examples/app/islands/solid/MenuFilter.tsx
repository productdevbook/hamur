import { For } from 'solid-js'
import { Menu } from '@hamur/ui-solid/menu'

const sharingOptions = [
  'Email',
  'Messages',
  'AirDrop',
  'Copy link',
  'Invite collaborators',
  'Publish to web',
  'Send a copy',
]
const folderOptions = [
  'Desktop',
  'Documents',
  'Downloads',
  'Projects',
  'Archive',
  'Shared',
  'Trash',
]
const exportOptions = [
  'PDF document',
  'Word document',
  'Plain text',
  'Rich text',
  'Markdown',
  'HTML page',
  'Image',
]
const sortOptions = [
  ['date', 'Date modified'],
  ['name', 'Name'],
  ['size', 'Size'],
]

// The submenus sit 4px off their trigger, and line up with the parent popup's padding.
const offset = ({ side }: { side: string }) => (side === 'top' || side === 'bottom' ? 4 : -4)

export default function MenuFilterExample() {
  return (
    <Menu.FilterProvider>
      <Menu.Root>
        <Menu.Trigger class="button">
          Actions <CaretDownIcon />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner sideOffset={8} align="start">
            <Menu.Popup class="menu menu-filter">
              <div class="menu-filter-field">
                <Menu.Input
                  class="menu-filter-input"
                  aria-label="Filter actions"
                  placeholder="e.g. Save"
                />
                <Menu.Clear class="menu-filter-clear">
                  <ClearIcon />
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
                  <FilterableSubmenu
                    label="Move to folder"
                    inputLabel="Filter folders"
                    placeholder="e.g. Projects"
                    emptyText="No folders found."
                    options={folderOptions}
                  />
                  <Menu.SubmenuRoot>
                    <Menu.SubmenuTrigger class="menu-item">Share</Menu.SubmenuTrigger>
                    <Menu.Portal>
                      <Menu.Positioner sideOffset={offset} alignOffset={offset}>
                        <Menu.Popup class="menu menu-filter">
                          <Menu.List class="menu-filter-list">
                            <For each={sharingOptions}>
                              {(option) => <Menu.Item class="menu-item">{option}</Menu.Item>}
                            </For>
                          </Menu.List>
                        </Menu.Popup>
                      </Menu.Positioner>
                    </Menu.Portal>
                  </Menu.SubmenuRoot>
                  <FilterableSubmenu
                    label="Export"
                    inputLabel="Filter export formats"
                    placeholder="e.g. PDF"
                    emptyText="No export formats found."
                    options={exportOptions}
                  />
                  <Menu.Item class="menu-item">Download a copy</Menu.Item>
                  <Menu.Item class="menu-item">Delete</Menu.Item>
                </Menu.Group>
                <Menu.RadioGroup class="menu-filter-section" defaultValue="date">
                  <Menu.Separator class="menu-separator" />
                  <Menu.GroupLabel class="menu-label">Sort by</Menu.GroupLabel>
                  <For each={sortOptions}>
                    {([value, label]) => (
                      <Menu.RadioItem class="menu-choice" value={value}>
                        <Menu.RadioItemIndicator class="menu-choice-indicator">
                          <CheckIcon />
                        </Menu.RadioItemIndicator>
                        <span class="menu-choice-text">{label}</span>
                      </Menu.RadioItem>
                    )}
                  </For>
                </Menu.RadioGroup>
                <Menu.Group class="menu-filter-section">
                  <Menu.Separator class="menu-separator" />
                  <Menu.GroupLabel class="menu-label">View</Menu.GroupLabel>
                  <Menu.CheckboxItem class="menu-choice" defaultChecked>
                    <Menu.CheckboxItemIndicator class="menu-choice-indicator">
                      <CheckIcon />
                    </Menu.CheckboxItemIndicator>
                    <span class="menu-choice-text">Show details</span>
                  </Menu.CheckboxItem>
                  <Menu.CheckboxItem class="menu-choice">
                    <Menu.CheckboxItemIndicator class="menu-choice-indicator">
                      <CheckIcon />
                    </Menu.CheckboxItemIndicator>
                    <span class="menu-choice-text">Show sidebar</span>
                  </Menu.CheckboxItem>
                  <Menu.CheckboxItem class="menu-choice">
                    <Menu.CheckboxItemIndicator class="menu-choice-indicator">
                      <CheckIcon />
                    </Menu.CheckboxItemIndicator>
                    <span class="menu-choice-text">Keep available offline</span>
                  </Menu.CheckboxItem>
                </Menu.Group>
              </Menu.List>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </Menu.FilterProvider>
  )
}

function FilterableSubmenu(props: {
  label: string
  inputLabel: string
  placeholder: string
  emptyText: string
  options: string[]
}) {
  return (
    <Menu.FilterProvider>
      <Menu.SubmenuRoot>
        <Menu.SubmenuTrigger class="menu-item">{props.label}</Menu.SubmenuTrigger>
        <Menu.Portal>
          <Menu.Positioner sideOffset={offset} alignOffset={offset}>
            <Menu.Popup class="menu menu-filter">
              <div class="menu-filter-field">
                <Menu.Input
                  class="menu-filter-input"
                  aria-label={props.inputLabel}
                  placeholder={props.placeholder}
                />
                <Menu.Clear class="menu-filter-clear">
                  <ClearIcon />
                </Menu.Clear>
              </div>
              <Menu.Empty class="menu-filter-empty">{props.emptyText}</Menu.Empty>
              <Menu.List class="menu-filter-list">
                <For each={props.options}>
                  {(option) => <Menu.Item class="menu-item">{option}</Menu.Item>}
                </For>
              </Menu.List>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.SubmenuRoot>
    </Menu.FilterProvider>
  )
}

function CaretDownIcon() {
  return (
    <svg class="caret" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
      <path d="M12 6H4l4 4.5z" />
    </svg>
  )
}

function ClearIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor">
      <path d="m3.5 3.5 9 9m0-9-9 9" />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor">
      <path d="m2.5 8.5 4 4 7-9" />
    </svg>
  )
}
