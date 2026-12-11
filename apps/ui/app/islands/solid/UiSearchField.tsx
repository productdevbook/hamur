import { Label } from '@hamur/ui/solid/label'
import {
  SearchField,
  SearchFieldClear,
  SearchFieldIcon,
  SearchFieldInput,
} from '@hamur/ui/solid/search-field'

export default function SearchFieldDemo() {
  return (
    <div class="grid w-64 gap-2">
      <Label for="search-field-demo">Search</Label>
      <SearchField defaultValue="dialog">
        <SearchFieldIcon />
        <SearchFieldInput id="search-field-demo" placeholder="Search the docs" />
        <SearchFieldClear />
      </SearchField>
    </div>
  )
}
