/**
 * The pages of the Integrations section, in reading order: the sidebar, the phone menu, the search,
 * the sitemap and `/llms.txt` read this list.
 */
export interface IntegrationPage {
  id: string
  path: string
  label: string
  /** The page's description in search results and in `/llms.txt`. */
  text: string
}

export const INTEGRATION_PAGES: IntegrationPage[] = [
  {
    id: 'integrations',
    path: '/integrations',
    label: 'All integrations',
    text: 'The components in Hamur Server, Nuxt, Vite, SvelteKit and Angular: what to install, what to write and what is not needed.',
  },
  {
    id: 'hamur-server',
    path: '/integrations/hamur-server',
    label: 'Hamur Server',
    text: 'The components in a Hamur Server app: the package of your library goes beside its adapter, with no module and no configuration.',
  },
  {
    id: 'nuxt',
    path: '/integrations/nuxt',
    label: 'Nuxt',
    text: 'Use the Vue components in Nuxt: install @hamur/ui-nuxt, and every component and composable is auto-imported, rendered on the server and hydrated.',
  },
]

export const integrationPage = (id: string) => INTEGRATION_PAGES.find((page) => page.id === id)!
