import * as React from 'react'
import { Checkbox } from '@hamur/ui-react/checkbox'
import { CheckboxGroup } from '@hamur/ui-react/checkbox-group'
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
  const [mainValue, setMainValue] = React.useState<string[]>([])
  const [managementValue, setManagementValue] = React.useState<string[]>([])
  return (
    <CheckboxGroup
      aria-labelledby="permissions-caption"
      className="checkbox-tree"
      allValues={mainPermissions}
      value={mainValue}
      {...play('CheckboxGroup', {
        onValueChange: (value: string[]) => {
          if (value.includes('manage-users')) {
            setManagementValue(userManagementPermissions)
          } else if (managementValue.length === userManagementPermissions.length) {
            setManagementValue([])
          }
          setMainValue(value)
        },
      })}
    >
      <label className="row" id="permissions-caption">
        <Checkbox.Root
          className="checkbox"
          parent
          indeterminate={
            managementValue.length > 0 &&
            managementValue.length !== userManagementPermissions.length
          }
        >
          <Checkbox.Indicator className="checkbox-indicator">
            <span className="checkbox-check">✓</span>
            <span className="checkbox-dash">–</span>
          </Checkbox.Indicator>
        </Checkbox.Root>
        User Permissions
      </label>
      <label className="row nested">
        <Checkbox.Root className="checkbox" value="view-dashboard">
          <Checkbox.Indicator className="checkbox-indicator">✓</Checkbox.Indicator>
        </Checkbox.Root>
        View Dashboard
      </label>
      <label className="row nested">
        <Checkbox.Root className="checkbox" value="access-reports">
          <Checkbox.Indicator className="checkbox-indicator">✓</Checkbox.Indicator>
        </Checkbox.Root>
        Access Reports
      </label>
      <CheckboxGroup
        aria-labelledby="manage-users-caption"
        className="checkbox-tree nested"
        allValues={userManagementPermissions}
        value={managementValue}
        onValueChange={(value) => {
          if (value.length === userManagementPermissions.length) {
            setMainValue((prev) => Array.from(new Set([...prev, 'manage-users'])))
          } else {
            setMainValue((prev) => prev.filter((v) => v !== 'manage-users'))
          }
          setManagementValue(value)
        }}
      >
        <label className="row" id="manage-users-caption">
          <Checkbox.Root className="checkbox" parent>
            <Checkbox.Indicator className="checkbox-indicator">
              <span className="checkbox-check">✓</span>
              <span className="checkbox-dash">–</span>
            </Checkbox.Indicator>
          </Checkbox.Root>
          Manage Users
        </label>
        {management.map((permission) => (
          <label className="row nested" key={permission.value}>
            <Checkbox.Root className="checkbox" value={permission.value}>
              <Checkbox.Indicator className="checkbox-indicator">✓</Checkbox.Indicator>
            </Checkbox.Root>
            {permission.label}
          </label>
        ))}
      </CheckboxGroup>
    </CheckboxGroup>
  )
}
