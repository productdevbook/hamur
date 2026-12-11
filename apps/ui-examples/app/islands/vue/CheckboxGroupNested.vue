<script setup lang="ts">
import { ref } from 'vue'
import { Checkbox } from '@hamur/ui-vue/checkbox'
import { CheckboxGroup } from '@hamur/ui-vue/checkbox-group'
import { play } from './_play'

const mainPermissions = ['view-dashboard', 'manage-users', 'access-reports']
const userManagementPermissions = ['create-user', 'edit-user', 'delete-user', 'assign-roles']
const management = [
  { value: 'create-user', label: 'Create User' },
  { value: 'edit-user', label: 'Edit User' },
  { value: 'delete-user', label: 'Delete User' },
  { value: 'assign-roles', label: 'Assign Roles' },
]
const mainValue = ref<string[]>([])
const managementValue = ref<string[]>([])

function onMainChange(value: string[]) {
  if (value.includes('manage-users')) {
    managementValue.value = userManagementPermissions
  } else if (managementValue.value.length === userManagementPermissions.length) {
    managementValue.value = []
  }
  mainValue.value = value
}
function onManagementChange(value: string[]) {
  if (value.length === userManagementPermissions.length) {
    mainValue.value = Array.from(new Set([...mainValue.value, 'manage-users']))
  } else {
    mainValue.value = mainValue.value.filter((v) => v !== 'manage-users')
  }
  managementValue.value = value
}
</script>

<template>
  <CheckboxGroup
    aria-labelledby="permissions-caption"
    class="checkbox-tree"
    :all-values="mainPermissions"
    :value="mainValue"
    @value-change="onMainChange"
    v-bind="play('CheckboxGroup')"
  >
    <label id="permissions-caption" class="row">
      <Checkbox.Root
        class="checkbox"
        parent
        :indeterminate="
          managementValue.length > 0 && managementValue.length !== userManagementPermissions.length
        "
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
      :all-values="userManagementPermissions"
      :value="managementValue"
      @value-change="onManagementChange"
    >
      <label id="manage-users-caption" class="row">
        <Checkbox.Root class="checkbox" parent>
          <Checkbox.Indicator class="checkbox-indicator">
            <span class="checkbox-check">✓</span>
            <span class="checkbox-dash">–</span>
          </Checkbox.Indicator>
        </Checkbox.Root>
        Manage Users
      </label>
      <label v-for="permission in management" :key="permission.value" class="row nested">
        <Checkbox.Root class="checkbox" :value="permission.value">
          <Checkbox.Indicator class="checkbox-indicator">✓</Checkbox.Indicator>
        </Checkbox.Root>
        {{ permission.label }}
      </label>
    </CheckboxGroup>
  </CheckboxGroup>
</template>
