import { Label } from '@/components/ui/label'
import {
  SearchField,
  SearchFieldClear,
  SearchFieldIcon,
  SearchFieldInput,
} from '@/components/ui/search-field'

export default function SearchFieldDemo() {
  return (
    <div className="grid w-64 gap-2">
      <Label htmlFor="search-field-demo">Search</Label>
      <SearchField defaultValue="dialog">
        <SearchFieldIcon />
        <SearchFieldInput id="search-field-demo" placeholder="Search the docs" />
        <SearchFieldClear />
      </SearchField>
    </div>
  )
}
