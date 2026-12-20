import { SERVER_URL } from '../components/DocsLayout'
import { FACTS } from './facts'

export type HomeLink = [href: string, label: string]

const server = (path: string) => `${SERVER_URL}/${path}`

export const STATION_LINKS: HomeLink[][] = [
  [
    [server('module-list'), `All ${FACTS.modules} modules`],
    [server('modules'), 'Write your own'],
    [server('layers'), 'Layers'],
    [server('plugins-and-hooks'), 'Hooks'],
  ],
  [
    [server('dev-server'), 'Dev server'],
    [server('typescript'), 'TypeScript'],
    [server('configuration'), 'Config'],
    [server('environment'), 'Environment'],
    [server('styling'), 'Styling'],
    [server('hmr-in-app-code'), 'HMR'],
    [server('vite-plugins'), 'Vite plugins'],
    [server('bun-plugins'), 'Bun plugins'],
    [server('testing'), 'Testing'],
    [server('devtools'), 'Devtools'],
    [server('debugging'), 'Debugging'],
    [server('ai-and-editors'), 'AI and editors'],
  ],
  [
    [server('adapters'), 'UI libraries'],
    [server('rendering-modes'), 'Rendering modes'],
    [server('islands-and-streaming'), 'Islands'],
    [server('state'), 'State'],
    [server('alpine'), 'Alpine.js'],
  ],
  [
    [server('routing'), 'Routing'],
    [server('navigation'), 'Navigation'],
    [server('i18n'), 'Languages'],
    [server('markdown'), 'Markdown'],
    [server('content'), 'Content'],
    [server('route-rules'), 'Route rules'],
    [server('errors'), 'Errors'],
    [server('graphql'), 'GraphQL'],
    [server('mcp'), 'MCP for AI agents'],
  ],
  [
    [server('handlers'), 'Handlers'],
    [server('database'), 'Database'],
    [server('data'), 'Data in pages'],
    [server('pagination'), 'Pagination'],
    [server('blob'), 'File storage'],
    [server('factories-and-seeding'), 'Test data'],
  ],
  [
    [server('deploy'), 'Deploy'],
    [server('self-hosting'), 'Your own server'],
    [server('recipes/deploy-docker'), 'Docker'],
    [server('observability'), 'Logs and traces'],
    [server('version-skew'), 'Version skew'],
    [server('maintenance-mode'), 'Maintenance'],
    [server('production-checklist'), 'Checklist'],
  ],
  [
    [server('storage-and-cache'), 'Storage and cache'],
    [server('caching-and-isr'), 'ISR'],
    [server('image'), 'Images'],
    [server('fonts'), 'Fonts'],
    [server('icons'), 'Icons'],
    [server('pwa'), 'PWA'],
  ],
  [
    [server('forms-and-login'), 'Forms'],
    [server('std'), 'Schemas'],
    [server('auth'), 'Auth'],
    [server('sessions-and-security'), 'Sessions'],
    [server('authorization'), 'Authorization'],
    [server('data-security'), 'Data security'],
    [server('signed-urls'), 'Signed URLs'],
  ],
  [
    [server('tasks'), 'Tasks and queues'],
    [server('mail'), 'Mail'],
    [server('locks'), 'Locks'],
  ],
  [
    [server('broadcasting'), 'Broadcasting'],
    [server('realtime'), 'Realtime'],
    [server('events'), 'App events'],
    [server('notifications'), 'Notifications'],
    [server('deploy/recipes/ai-stream'), 'AI answers as a stream'],
  ],
  [
    [server('head'), 'Head'],
    [server('seo'), 'SEO'],
    [server('og-image'), 'Share images'],
    [server('scripts'), 'Scripts'],
    [server('recipes/hydration'), 'Hydration'],
  ],
  [
    ['/docs/button', 'Button'],
    ['/docs/menu', 'Menu'],
    ['/docs/dialog', 'Dialog'],
    ['/docs/combobox', 'Combobox'],
    ['/docs/date-picker', 'Date Picker'],
    ['/docs/toast', 'Toast'],
    ['/components', `All ${FACTS.components}`],
  ],
]

export const CRUST_LINKS: HomeLink[] = [
  ['/components', `All ${FACTS.components} components`],
  ['/ui', 'The styled set'],
  ['/compare', 'Compare all six packages'],
]

export const CRUMB_GROUPS: [title: string, links: HomeLink[]][] = [
  [
    'Show a page',
    [
      [server('routing'), 'Routing'],
      [server('markdown'), 'Markdown'],
      [server('rendering-modes'), 'Rendering modes'],
      [server('islands-and-streaming'), 'Islands and streaming'],
      [server('styling'), 'Styling'],
    ],
  ],
  [
    'Read and save data',
    [
      [server('handlers'), 'Handlers'],
      [server('data'), 'Data'],
      [server('database'), 'Database'],
      [server('pagination'), 'Pagination'],
      [server('graphql'), 'GraphQL'],
    ],
  ],
  [
    'Take what people send',
    [
      [server('forms-and-login'), 'Forms'],
      [server('blob'), 'File storage'],
      [server('std'), 'Schemas'],
      [server('signed-urls'), 'Signed URLs'],
    ],
  ],
  [
    'Know who is asking',
    [
      [server('auth'), 'Auth'],
      [server('sessions-and-security'), 'Sessions'],
      [server('authorization'), 'Authorization'],
      [server('data-security'), 'Data security'],
    ],
  ],
  [
    'Reach people',
    [
      [server('mail'), 'Mail'],
      [server('notifications'), 'Notifications'],
      [server('realtime'), 'Realtime'],
      [server('broadcasting'), 'Broadcasting'],
    ],
  ],
  [
    'Work while nobody watches',
    [
      [server('tasks'), 'Tasks'],
      [server('events'), 'App events'],
      [server('locks'), 'Locks'],
    ],
  ],
  [
    'Be quick',
    [
      [server('storage-and-cache'), 'Storage and cache'],
      [server('image'), 'Images'],
      [server('fonts'), 'Fonts'],
      [server('icons'), 'Icons'],
      [server('pwa'), 'PWA'],
    ],
  ],
  [
    'Be found',
    [
      [server('seo'), 'SEO'],
      [server('og-image'), 'OG images'],
      [server('i18n'), 'Languages'],
      [server('head'), 'Head'],
    ],
  ],
  [
    'Let AI in',
    [
      [server('mcp'), 'MCP'],
      [server('deploy/recipes/ai-stream'), 'AI streams'],
    ],
  ],
  [
    'See what went wrong',
    [
      [server('observability'), 'Observability'],
      [server('devtools'), 'Devtools'],
      [server('testing'), 'Testing'],
      [server('debugging'), 'Debugging'],
    ],
  ],
  [
    'Go live',
    [
      [server('deploy'), 'Presets'],
      [server('configuration'), 'Configuration'],
      [server('environment'), 'Environment'],
    ],
  ],
  [
    'Add your own',
    [
      [server('modules'), 'Modules'],
      [server('layers'), 'Layers'],
      [server('plugins-and-hooks'), 'Plugins and hooks'],
      [server('vite-plugins'), 'Vite plugins'],
      [server('scripts'), 'Scripts'],
    ],
  ],
  [
    'While you build',
    [
      [server('dev-server'), 'Dev server'],
      [server('typescript'), 'TypeScript'],
      [server('hmr-in-app-code'), 'HMR'],
      [server('bun-plugins'), 'Bun plugins'],
      [server('ai-and-editors'), 'AI and editors'],
      [server('factories-and-seeding'), 'Test data'],
    ],
  ],
  [
    'Keep it running',
    [
      [server('self-hosting'), 'Your own server'],
      [server('recipes/deploy-docker'), 'Docker'],
      [server('version-skew'), 'Version skew'],
      [server('maintenance-mode'), 'Maintenance'],
      [server('production-checklist'), 'Checklist'],
      [server('caching-and-isr'), 'ISR'],
    ],
  ],
  [
    'And also',
    [
      [server('navigation'), 'Navigation'],
      [server('content'), 'Content'],
      [server('route-rules'), 'Route rules'],
      [server('errors'), 'Errors'],
      [server('state'), 'State'],
      [server('alpine'), 'Alpine.js'],
      [server('module-list'), `All ${FACTS.modules} modules`],
    ],
  ],
]
