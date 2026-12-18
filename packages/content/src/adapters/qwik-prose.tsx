import { Slot, component$ } from "@qwik.dev/core"
import { Link } from "@hamur/adapter-qwik"
import { isInternal } from "./internal.ts"

export type ProseProps = Record<string, unknown>

export const ProseH1 = component$(({ children: _children, ...rest }: ProseProps) => (
  <h1 {...rest}>
    <Slot />
  </h1>
))
export const ProseH2 = component$(({ children: _children, ...rest }: ProseProps) => (
  <h2 {...rest}>
    <Slot />
  </h2>
))
export const ProseH3 = component$(({ children: _children, ...rest }: ProseProps) => (
  <h3 {...rest}>
    <Slot />
  </h3>
))
export const ProseH4 = component$(({ children: _children, ...rest }: ProseProps) => (
  <h4 {...rest}>
    <Slot />
  </h4>
))
export const ProseH5 = component$(({ children: _children, ...rest }: ProseProps) => (
  <h5 {...rest}>
    <Slot />
  </h5>
))
export const ProseH6 = component$(({ children: _children, ...rest }: ProseProps) => (
  <h6 {...rest}>
    <Slot />
  </h6>
))
export const ProseP = component$(({ children: _children, ...rest }: ProseProps) => (
  <p {...rest}>
    <Slot />
  </p>
))
export const ProseUl = component$(({ children: _children, ...rest }: ProseProps) => (
  <ul {...rest}>
    <Slot />
  </ul>
))
export const ProseOl = component$(({ children: _children, ...rest }: ProseProps) => (
  <ol {...rest}>
    <Slot />
  </ol>
))
export const ProseLi = component$(({ children: _children, ...rest }: ProseProps) => (
  <li {...rest}>
    <Slot />
  </li>
))
export const ProseBlockquote = component$(({ children: _children, ...rest }: ProseProps) => (
  <blockquote {...rest}>
    <Slot />
  </blockquote>
))
export const ProseCode = component$(({ children: _children, ...rest }: ProseProps) => (
  <code {...rest}>
    <Slot />
  </code>
))
export const ProseTable = component$(({ children: _children, ...rest }: ProseProps) => (
  <table {...rest}>
    <Slot />
  </table>
))
export const ProseStrong = component$(({ children: _children, ...rest }: ProseProps) => (
  <strong {...rest}>
    <Slot />
  </strong>
))
export const ProseEm = component$(({ children: _children, ...rest }: ProseProps) => (
  <em {...rest}>
    <Slot />
  </em>
))
export const ProseImg = component$(({ children: _children, ...rest }: ProseProps) => <img {...rest} />)
export const ProseHr = component$(({ children: _children, ...rest }: ProseProps) => <hr {...rest} />)

/** An internal `href` is a `Link`, as `MarkdownRenderer` writes it. */
export const ProseA = component$(({ children: _children, href, ...rest }: ProseProps) =>
  isInternal(href) ? (
    <Link {...rest} to={href}>
      <Slot />
    </Link>
  ) : (
    <a {...rest} href={href as string | undefined}>
      <Slot />
    </a>
  ),
)

export const ProsePre = component$(
  ({
    children: _children,
    language: _language,
    highlights: _highlights,
    code: _code,
    filename,
    ...rest
  }: ProseProps) => (
    <pre {...rest} data-filename={typeof filename === "string" ? filename : undefined}>
      <Slot />
    </pre>
  ),
)

/** The default prose component of each tag, which `ContentRenderer` merges under the app's files and its `components`. */
export const DEFAULTS = {
  a: ProseA,
  h1: ProseH1,
  h2: ProseH2,
  h3: ProseH3,
  h4: ProseH4,
  h5: ProseH5,
  h6: ProseH6,
  p: ProseP,
  ul: ProseUl,
  ol: ProseOl,
  li: ProseLi,
  blockquote: ProseBlockquote,
  pre: ProsePre,
  code: ProseCode,
  img: ProseImg,
  table: ProseTable,
  hr: ProseHr,
  strong: ProseStrong,
  em: ProseEm,
}
