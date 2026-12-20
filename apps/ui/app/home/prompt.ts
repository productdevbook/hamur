import { SERVER_URL } from '../components/DocsLayout'

const SKILL =
  'https://raw.githubusercontent.com/productdevbook/hamur/main/plugins/hamur/skills/migrate/SKILL.md'

export type Goal = 'check' | 'move'

export interface From {
  name: string
  guide?: string
  codemod?: string
}

export const FROMS: From[] = [
  { name: 'Next.js', guide: 'migrating-from-next', codemod: 'next' },
  { name: 'Nuxt', guide: 'migrating-from-nuxt', codemod: 'nuxt' },
  { name: 'React Router', guide: 'migrating-from-react-router' },
  { name: 'TanStack Start', guide: 'migrating-from-tanstack-start' },
  { name: 'SvelteKit', guide: 'migrating-from-sveltekit', codemod: 'sveltekit' },
  { name: 'Astro', guide: 'migrating-from-astro', codemod: 'astro' },
  { name: 'SolidStart', guide: 'migrating-from-solidstart' },
  { name: 'Vike', guide: 'migrating-from-vike' },
  { name: 'Fresh', guide: 'migrating-from-fresh' },
  { name: 'Qwik City', guide: 'migrating-from-qwik-city', codemod: 'qwik-city' },
  { name: 'Vite' },
]

/** The prompt a coding agent gets; `from` is undefined for a framework the list does not name. */
export function promptFor(goal: Goal, from: From | undefined, reply?: string): string {
  const out = [
    `${goal === 'check' ? 'Check if this project can move from' : 'Move this project from'} ${from?.name ?? 'its current framework'} to Hamur Server (${SERVER_URL}), a full-stack web framework for Bun. The components, their look and every public URL must stay the same.`,
    `Read these in full first:\n- ${SKILL}\n- ${SERVER_URL}/${from?.guide ? `${from.guide}.md` : 'llms.txt'}\nNever guess an API or carry a name over from the old framework.`,
    '1. Read the code and list what the server side does today: routes, endpoints, redirects, middleware, data, login, plugins, build steps, environment variables, tests and the host.',
    '2. Write hamur-gaps.md. For each item: where we use it (file:line), what Hamur has for it with a link to the docs, and one of: same, different, workaround, missing.',
  ]
  if (goal === 'check')
    out.push(
      '3. Change no other file and install nothing.',
      '4. Tell me what blocks the move, what order you would move things in, and whether you would do it today.',
    )
  else
    out.push(
      '3. Show me what blocks the move, and the order. Wait for my OK.',
      `4. On a new branch, move one part at a time.${from?.codemod ? ` Start with the codemod the guide describes: hamur migrate ${from.codemod}.` : ''} After each part run typecheck, build and our tests, compare every URL with the old app, and commit.`,
      '5. When something is missing or broken, add it to hamur-gaps.md with the exact error. If there is no clean way around it, stop and tell me.',
      '6. Delete nothing of the old app, and do not push or deploy, until I say so.',
    )
  out.push('Keep secrets and private code out of hamur-gaps.md, so I can share it.')
  if (reply) out.push(reply)
  return out.join('\n\n')
}
