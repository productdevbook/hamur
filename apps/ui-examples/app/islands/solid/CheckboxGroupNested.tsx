import { createSignal, For } from 'solid-js'
import { Checkbox } from '@hamur/ui-solid/checkbox'
import { CheckboxGroup } from '@hamur/ui-solid/checkbox-group'
import { play } from './_play'

const mainPermissions = ['view-dashboard', 'manage-users', 'access-reports']
const userManagementPermissions = ['create-user', 'edit-user', 'delete-user', 'assign-roles']
const management = [
  { value: 'create-user', label: 'Create User' },
  { value: 'edit-user', label: 'Edit User' },
  { value: 'delete-user', label: 'Delete User' },
  { value: 'assign-roles', label: 'Assign Roles' },
]

export default function CheckboxGroupNestedExample() {
  const [mainValue, setMainValue] = createSignal<string[]>([])
  const [managementValue, setManagementValue] = createSignal<string[]>([])
  return (
    <CheckboxGroup
      aria-labelledby="permissions-caption"
      class="checkbox-tree"
      allValues={mainPermissions}
      value={mainValue()}
      {...play('CheckboxGroup', {
        onValueChange: (value: string[]) => {
          if (value.includes('manage-users')) {
            setManagementValue(userManagementPermissions)
          } else if (managementValue().length === userManagementPermissions.length) {
            setManagementValue([])
          }
          setMainValue(value)
        },
      })}
    >
      <label class="row" id="permissions-caption">
        <Checkbox.Root
          class="checkbox"
          parent
          indeterminate={
            managementValue().length > 0 &&
            managementValue().length !== userManagementPermissions.length
          }
        >
          <Checkbox.Indicator class="checkbox-indicator">
            <span class="checkbox-check">✓</span>
            <span class="checkbox-dash">–</span>
          </Checkbox.Indicator>
        </Checkbox.Root>
        User Permissions
      </label>
      <label class="row nested">
        <Checkbox.Root class="checkbox" value="view-dashboard">
          <Checkbox.Indicator class="checkbox-indicator">✓</Checkbox.Indicator>
        </Checkbox.Root>
        View Dashboard
      </label>
      <label class="row nested">
        <Checkbox.Root class="checkbox" value="access-reports">
          <Checkbox.Indicator class="checkbox-indicator">✓</Checkbox.Indicator>
        </Checkbox.Root>
        Access Reports
      </label>
      <CheckboxGroup
        aria-labelledby="manage-users-caption"
        class="checkbox-tree nested"
        allValues={userManagementPermissions}
        value={managementValue()}
        onValueChange={(value: string[]) => {
          if (value.length === userManagementPermissions.length) {
            setMainValue((prev) => Array.from(new Set([...prev, 'manage-users'])))
          } else {
            setMainValue((prev) => prev.filter((v) => v !== 'manage-users'))
          }
          setManagementValue(value)
        }}
      >
        <label class="row" id="manage-users-caption">
          <Checkbox.Root class="checkbox" parent>
            <Checkbox.Indicator class="checkbox-indicator">
              <span class="checkbox-check">✓</span>
              <span class="checkbox-dash">–</span>
            </Checkbox.Indicator>
          </Checkbox.Root>
          Manage Users
        </label>
        <For each={management}>
          {(permission) => (
            <label class="row nested">
              <Checkbox.Root class="checkbox" value={permission.value}>
                <Checkbox.Indicator class="checkbox-indicator">✓</Checkbox.Indicator>
              </Checkbox.Root>
              {permission.label}
            </label>
          )}
        </For>
      </CheckboxGroup>
    </CheckboxGroup>
  )
}
