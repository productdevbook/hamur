/** The header's search: its button, and the sheet of the components and the site's pages. */
import { lazy } from 'react'
import type { DocPage } from '../lib/pages'
import { SearchButton } from './SearchButton'

const load = () => import('./SearchSheet')
const SearchSheet = lazy(load)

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
