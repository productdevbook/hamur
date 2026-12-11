import { Component } from '@angular/core'
import { Label } from '@hamur/ui/angular/label/label'
import {
  SearchField,
  SearchFieldClear,
  SearchFieldIcon,
  SearchFieldInput,
} from '@hamur/ui/angular/search-field/search-field'

@Component({
  selector: 'ui-search-field-demo',
  imports: [Label, SearchField, SearchFieldClear, SearchFieldIcon, SearchFieldInput],
  template: `
    <div class="grid w-64 gap-2">
      <label uiLabel for="search-field-demo">Search</label>
      <div uiSearchField defaultValue="dialog">
        <span uiSearchFieldIcon></span>
        <input uiSearchFieldInput id="search-field-demo" placeholder="Search the docs" />
        <button uiSearchFieldClear></button>
      </div>
    </div>
  `,
})
export default class Example {}
