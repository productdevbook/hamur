/**
 * Every code block a component's page shows in one framework, and the key the highlighted HTML of a
 * block is stored under. The server highlights `docsCode(...)`; `Code` reads its HTML by `codeKey`.
 */
import { withoutPlay } from '../../../ui-examples/app/play-marks'
import { frameworkById, frameworks } from '../../../ui-showcase/src/shared'
import { anatomyCode, markupLang, named } from './live'
import { blocksOf } from './md'
import type { PageData } from './model'
import { animationCss, ctxOf, exampleTabs, type Ctx } from './sections'
import { shownSource } from './source'
import { hasWebExample, isWeb, webFramework, type DocsFramework } from './web'
import type { DocPage } from './pages'

export { codeKey } from './code-key'

export interface CodeBlock {
  code: string
  lang: string
}

/** The code bar of the preview: the example's file and, when it has one, its stylesheet. */
export function previewFiles(ctx: Ctx, fw: DocsFramework, raw: string) {
  const web = isWeb(fw)
  const component = web ? '' : (ctx.data?.component ?? '')
  const out: { id: string; label: string; code: string; lang: string }[] = []
  if (raw) {
    out.push({
      id: 'file',
      label: `${ctx.comp.file ?? (component || ctx.comp.id)}.${fw.ext}`,
      code: named(web ? raw : shownSource(raw, ctx.fwId, component, {}).code),
      lang: fw.lang,
    })
  }
  const css = web ? '' : animationCss(ctx)
  if (css) out.push({ id: 'css', label: `${ctx.comp.id}.css`, code: css, lang: 'css' })
  return out
}

/** An example's own code, as its block shows it. */
export const exampleCode = (source: string) => named(withoutPlay(source))

/** The content file's migration notes: the code in them. */
export const comingBlocks = (section: string | undefined): CodeBlock[] =>
  blocksOf(section).flatMap((b) => (b.kind === 'code' ? [{ code: b.code, lang: b.lang }] : []))

/** The framework a page shows for `?framework=`: React for a name it does not know, and for Web where the component has no web example. */
export function frameworkOf(id: string, file: string | null): DocsFramework {
  if (id === webFramework.id) return hasWebExample(file) ? webFramework : frameworks[0]
  return frameworkById(id) || frameworks[0]
}

/** The page's code in `fw`, in the order the page shows it. */
export function docsCode(page: PageData, comp: DocPage, fw: DocsFramework): CodeBlock[] {
  const web = isWeb(fw)
  const ctx = ctxOf(page, comp, web ? frameworks[0] : fw)
  const out: CodeBlock[] = previewFiles(ctx, fw, page.source[fw.id] ?? '')
  if (!web) {
    const data = ctx.data
    const anatomy = data?.parts.length ? anatomyCode(data, ctx.tree, ctx.fwId) : ''
    if (anatomy) out.push({ code: anatomy, lang: markupLang(ctx.fwId) })
    for (const tab of exampleTabs(ctx, page.extras)) {
      const source = tab.extra?.source[fw.id]
      if (source) out.push({ code: exampleCode(source), lang: fw.lang })
    }
    out.push(...comingBlocks(page.content?.sections.get('Coming from @base-ui/react')))
  }
  return out
}
