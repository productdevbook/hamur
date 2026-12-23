/** The header's search: its button, and the sheet of the components and the site's pages. */
import { later } from '../lib/later'
import type { DocPage } from '../lib/pages'
import { SearchButton } from './SearchButton'

const load = () => import('./SearchSheet')
const SearchSheet = later(load)

export function Search({
  current,
  fw,
  label,
}: {
  current: DocPage | null
  fw: string
  label: string
}) {
  return (
    <SearchButton label={label} load={load}>
      {(open, change) => (
        <SearchSheet current={current} fw={fw} label={label} open={open} onOpenChange={change} />
      )}
    </SearchButton>
  )
}
