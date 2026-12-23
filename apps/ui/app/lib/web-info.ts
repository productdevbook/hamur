import type { FrameworkInfo } from '../../../ui-showcase/src/shared'

export interface WebInfo extends Omit<FrameworkInfo, 'id'> {
  id: 'web'
}
/** A framework the docs page can be in: the showcase's five, or Web. */
export type DocsFramework = FrameworkInfo | WebInfo

export const webFramework: WebInfo = {
  id: 'web',
  label: 'Web',
  color: '#E8A33D',
  ext: 'html',
  lang: 'html',
}
