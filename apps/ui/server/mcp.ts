import { defineHandler } from 'hamur/server'
import { formatBug, getPage, listApi, searchDocs } from './mcp-docs.ts'
import { getComponent, getExample, getInstall, searchComponents } from './mcp-ui.ts'

export const mcp = defineHandler({
  route: '/api/mcp',
  mcp: {
    instructions:
      'The hamur UI docs: unstyled, accessible components for React, Vue, Svelte, Solid, Angular and web components. Call search_components to find a component, get_component for its parts, props and events in a library, get_example for its example code, and get_install for the package and the import. search_docs and get_page read the docs pages, list_api finds where an API symbol is documented. When a component is wrong, format_bug_report prepares the issue.',
    tools: {
      search_docs: { handler: searchDocs, annotations: { readOnlyHint: true } },
      get_page: { handler: getPage, annotations: { readOnlyHint: true } },
      list_api: { handler: listApi, annotations: { readOnlyHint: true } },
      format_bug_report: { handler: formatBug, annotations: { readOnlyHint: true } },
      search_components: { handler: searchComponents, annotations: { readOnlyHint: true } },
      get_component: { handler: getComponent, annotations: { readOnlyHint: true } },
      get_example: { handler: getExample, annotations: { readOnlyHint: true } },
      get_install: { handler: getInstall, annotations: { readOnlyHint: true } },
    },
  },
})
