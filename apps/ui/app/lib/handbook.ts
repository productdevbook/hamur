/**
 * The guides (`/handbook/<slug>`), in reading order: the sidebar, the search, the pager, the
 * sitemap and `/llms.txt` read this list. A guide's text is `content/handbook/<slug>.md`.
 */
import type { PostHeading } from './blog'

export interface HandbookPage {
  /** The address, and the name of the file. */
  slug: string
  label: string
  /** The page's own heading. */
  title: string
  /** The sidebar's group. */
  group: 'overview' | 'handbook'
  /** The page's lead and its description in search results. */
  text: string
}

export const HANDBOOK: HandbookPage[] = [
  {
    slug: 'quick-start',
    label: 'Quick start',
    title: 'Render your first part',
    group: 'overview',
    text: 'Install the package of your framework, render a first component, style it and open a dialog.',
  },
  {
    slug: 'accessibility',
    label: 'Accessibility',
    title: 'What stays your job',
    group: 'overview',
    text: 'What the components take care of, what stays yours, and how to check the result.',
  },
  {
    slug: 'frameworks',
    label: 'Frameworks',
    title: 'One part, every framework',
    group: 'overview',
    text: 'One set of parts, options and events, written the way each framework writes them.',
  },
  {
    slug: 'styling',
    label: 'Styling',
    title: 'Style it with your CSS',
    group: 'handbook',
    text: 'The components ship no CSS. Style each part with classes, state attributes and CSS variables.',
  },
  {
    slug: 'animation',
    label: 'Animation',
    title: 'Move parts in and out',
    group: 'handbook',
    text: 'Animate parts in and out with CSS transitions, or hand the exit to a JavaScript animation.',
  },
  {
    slug: 'composition',
    label: 'Composition',
    title: 'Put the parts together',
    group: 'handbook',
    text: 'Put the parts together, render your own element for a part, and decide on a change before it happens.',
  },
  {
    slug: 'forms',
    label: 'Forms',
    title: 'Say what is wrong, and where',
    group: 'handbook',
    text: 'Labels, constraints, your own checks and the server’s errors, shown by the same Field.',
  },
  {
    slug: 'typescript',
    label: 'TypeScript',
    title: 'Types for every part',
    group: 'handbook',
    text: 'The types of props, state and change details, and how to type a component of your own.',
  },
]

export const handbookHref = (fw: string, slug: string) => `/handbook/${slug}?framework=${fw}`

/** A guide as its page shows it. */
export interface Guide extends HandbookPage {
  /** The body as HTML; a `data-fw` block is for the frameworks it names. */
  html: string
  toc: PostHeading[]
}
