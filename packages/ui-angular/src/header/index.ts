import { HeaderRoot } from './parts'
import { HeaderRow } from './row'

export { HeaderRoot, HeaderRow }
export type { HeaderRootState } from './parts'
export type { HeaderRowState } from './row'

/** Every part of the header, for `imports: [Header]`. */
export const Header = [HeaderRoot, HeaderRow] as const
