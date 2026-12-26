/** Package builds and size measurements omit static option descriptions from shipped code. */
import * as ts from 'typescript'

function constantString(node: ts.Expression): boolean {
  if (ts.isStringLiteralLike(node)) return true
  if (ts.isParenthesizedExpression(node)) return constantString(node.expression)
  if (ts.isTemplateExpression(node))
    return node.templateSpans.every((span) => constantString(span.expression))
  return (
    ts.isBinaryExpression(node) &&
    node.operatorToken.kind === ts.SyntaxKind.PlusToken &&
    constantString(node.left) &&
    constantString(node.right)
  )
}

function optionConfig(node: ts.Node): boolean {
  const parent = node.parent
  if (ts.isConditionalExpression(parent) && parent.condition !== node) return optionConfig(parent)
  if (!ts.isCallExpression(parent) || !ts.isPropertyAccessExpression(parent.expression)) return false
  const { expression, name } = parent.expression
  return (
    ts.isIdentifier(expression) &&
    expression.text === 'opt' &&
    parent.arguments[name.text === 'enum' ? 1 : 0] === node
  )
}

export function stripOptionDocs(code: string) {
  const file = ts.createSourceFile('options.ts', code, ts.ScriptTarget.Latest, true)
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, true, ts.LanguageVariant.Standard, code)
  const pieces: string[] = []
  let start = 0

  function visit(node: ts.Node) {
    if (
      ts.isPropertyAssignment(node) &&
      (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name)) &&
      node.name.text === 'doc' &&
      optionConfig(node.parent) &&
      constantString(node.initializer)
    ) {
      pieces.push(code.slice(start, node.getStart(file)))
      start = node.end
      scanner.setTextPos(start)
      if (scanner.scan() === ts.SyntaxKind.CommaToken) {
        pieces.push(code.slice(start, scanner.getTokenPos()))
        start = scanner.getTextPos()
      }
      return
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return pieces.join('') + code.slice(start)
}

export const optionDocs = {
  name: 'strip-option-docs',
  transform(code: string, id: string) {
    if (!id.endsWith('.ts') || id.endsWith('.d.ts') || !code.includes('doc')) return
    if (!id.includes('/ui-core/src/') && !id.includes('/ui-dom/src/')) return
    const stripped = stripOptionDocs(code)
    if (stripped !== code) return { code: stripped, map: null }
  },
}
