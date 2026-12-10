import { Component, computed, signal } from '@angular/core'
import { Checkbox } from '@hamur/ui-angular/checkbox'
import { CheckboxGroup } from '@hamur/ui-angular/checkbox-group'

const userManagementPermissions = ['create-user', 'edit-user', 'delete-user', 'assign-roles']

@Component({
  selector: 'checkbox-group-nested-example',
  imports: [Checkbox, CheckboxGroup],
  template: `
    <div
      hamurCheckboxGroup
      aria-labelledby="permissions-caption"
      class="checkbox-tree"
      [allValues]="mainPermissions"
      [value]="mainValue()"
      (valueChange)="onMainChange($event.value)"
    >
      <label class="row" id="permissions-caption">
        <span hamurCheckboxRoot class="checkbox" parent [indeterminate]="partial()">
          <span hamurCheckboxIndicator class="checkbox-indicator">
            <span class="checkbox-check">✓</span>
            <span class="checkbox-dash">–</span>
          </span>
        </span>
        User Permissions
      </label>
      <label class="row nested">
        <span hamurCheckboxRoot class="checkbox" value="view-dashboard">
          <span hamurCheckboxIndicator class="checkbox-indicator">✓</span>
        </span>
        View Dashboard
      </label>
      <label class="row nested">
        <span hamurCheckboxRoot class="checkbox" value="access-reports">
          <span hamurCheckboxIndicator class="checkbox-indicator">✓</span>
        </span>
        Access Reports
      </label>
      <div
        hamurCheckboxGroup
        aria-labelledby="manage-users-caption"
        class="checkbox-tree nested"
        [allValues]="userManagementPermissions"
        [value]="managementValue()"
        (valueChange)="onManagementChange($event.value)"
      >
        <label class="row" id="manage-users-caption">
          <span hamurCheckboxRoot class="checkbox" parent>
            <span hamurCheckboxIndicator class="checkbox-indicator">
              <span class="checkbox-check">✓</span>
              <span class="checkbox-dash">–</span>
            </span>
          </span>
          Manage Users
        </label>
        @for (permission of management; track permission.value) {
          <label class="row nested">
            <span hamurCheckboxRoot class="checkbox" [value]="permission.value">
              <span hamurCheckboxIndicator class="checkbox-indicator">✓</span>
            </span>
            {{ permission.label }}
          </label>
        }
      </div>
    </div>
  `,
})
export default class Example {
  mainPermissions = ['view-dashboard', 'manage-users', 'access-reports']
  userManagementPermissions = userManagementPermissions
  management = [
    { value: 'create-user', label: 'Create User' },
    { value: 'edit-user', label: 'Edit User' },
    { value: 'delete-user', label: 'Delete User' },
    { value: 'assign-roles', label: 'Assign Roles' },
  ]
  mainValue = signal<string[]>([])
  managementValue = signal<string[]>([])
  partial = computed(
    () =>
      this.managementValue().length > 0 &&
      this.managementValue().length !== userManagementPermissions.length,
  )

  onMainChange(value: string[]) {
    if (value.includes('manage-users')) {
      this.managementValue.set(userManagementPermissions)
    } else if (this.managementValue().length === userManagementPermissions.length) {
      this.managementValue.set([])
    }
    this.mainValue.set(value)
  }

  onManagementChange(value: string[]) {
    if (value.length === userManagementPermissions.length) {
      this.mainValue.update((prev) => Array.from(new Set([...prev, 'manage-users'])))
    } else {
      this.mainValue.update((prev) => prev.filter((v) => v !== 'manage-users'))
    }
    this.managementValue.set(value)
  }
}
