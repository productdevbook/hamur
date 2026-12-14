import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import type { SvgSource } from "../adapter/types.ts"
import { sanitizeSvgRoot, tokenizeSvg, type SvgElement, type SvgTree } from "../shared/svg.ts"

function labelled(root: SvgElement): boolean {
  if ("aria-hidden" in root.attrs || "aria-label" in root.attrs || "aria-labelledby" in root.attrs) return true
  return root.children.some((child) => typeof child === "object" && !Array.isArray(child) && child.tag === "title")
}

export function parseSvg(text: string, file: string, shown: string): SvgSource {
  const top = tokenizeSvg(text, shown).children.find((child): child is SvgTree => typeof child !== "string")
  if (top?.tag !== "svg") throw new DiagnosticError("HAMUR_E1458", diagnostic("HAMUR_E1458", {}), { at: shown })
  const node = sanitizeSvgRoot(top)
  return { attrs: node.attrs, children: node.children, decorative: !labelled(node), file }
}
