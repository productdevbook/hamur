<script lang="ts">
  import { Checkbox } from '@hamur/ui-svelte/checkbox'
  import { CheckboxGroup } from '@hamur/ui-svelte/checkbox-group'
  import { play } from './_play'

  const mainPermissions = ['view-dashboard', 'manage-users', 'access-reports']
  const userManagementPermissions = ['create-user', 'edit-user', 'delete-user', 'assign-roles']
  const management = [
    { value: 'create-user', label: 'Create User' },
    { value: 'edit-user', label: 'Edit User' },
    { value: 'delete-user', label: 'Delete User' },
    { value: 'assign-roles', label: 'Assign Roles' },
  ]
  let mainValue = $state<string[]>([])
  let managementValue = $state<string[]>([])

  function onMainChange(value: string[]) {
    if (value.includes('manage-users')) {
      managementValue = userManagementPermissions
    } else if (managementValue.length === userManagementPermissions.length) {
      managementValue = []
    }
    mainValue = value
  }
  function onManagementChange(value: string[]) {
    if (value.length === userManagementPermissions.length) {
      mainValue = Array.from(new Set([...mainValue, 'manage-users']))
    } else {
      mainValue = mainValue.filter((v) => v !== 'manage-users')
    }
    managementValue = value
  }
</script>

<CheckboxGroup
  aria-labelledby="permissions-caption"
  class="checkbox-tree"
  allValues={mainPermissions}
  value={mainValue}
  {...play('CheckboxGroup', { onValueChange: onMainChange })}
>
  <label class="row" id="permissions-caption">
    <Checkbox.Root
      class="checkbox"
      parent
      indeterminate={managementValue.length > 0 &&
        managementValue.length !== userManagementPermissions.length}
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
    value={managementValue}
    onValueChange={onManagementChange}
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
    {#each management as permission (permission.value)}
      <label class="row nested">
        <Checkbox.Root class="checkbox" value={permission.value}>
          <Checkbox.Indicator class="checkbox-indicator">✓</Checkbox.Indicator>
        </Checkbox.Root>
        {permission.label}
      </label>
    {/each}
  </CheckboxGroup>
</CheckboxGroup>
