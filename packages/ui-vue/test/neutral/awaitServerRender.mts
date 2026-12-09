import ts from 'typescript'

/**
 * Awaits upstream's server rendering calls: `renderToString(...)` of `createRenderer` and the
 * `hydrate()` it returns. React's are synchronous; Vue's `renderToString` (`vue/server-renderer`)
 * returns a promise, and hydration flushes the updates its effects queue in a microtask.
 *
 * A call that is a statement of its own, a variable initializer or already awaited is handled; the
 * function around it is made `async` when it is not. `ReactDOMServer.renderToString` (a property
 * access) is left alone. Only same-line insertions are made, so line numbers stay the same.
 */
function isTarget(call: ts.CallExpression) {
  return (
    ts.isIdentifier(call.expression) &&
    (call.expression.text === 'renderToString' || call.expression.text === 'hydrate')
  )
}

function enclosingFunction(node: ts.Node) {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (ts.isFunctionLike(parent)) {
      return parent
    }
  }
  return undefined
}

export function awaitServerRender(code: string, fileName: string) {
  if (!code.includes('renderToString(') && !code.includes('hydrate(')) {
    return undefined
  }
  const source = ts.createSourceFile(
    fileName,
    code,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  const insertions: Array<[number, string]> = []
  const madeAsync = new Set<ts.Node>()

  const ensureAsync = (node: ts.Node) => {
    const fn = enclosingFunction(node)
    if (
      !fn ||
      madeAsync.has(fn) ||
      fn.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.AsyncKeyword)
    ) {
      return
    }
    if (!ts.isArrowFunction(fn) && !ts.isFunctionExpression(fn) && !ts.isFunctionDeclaration(fn)) {
      return
    }
    madeAsync.add(fn)
    // `export function f()` takes `async` after its modifiers.
    const keyword = ts.isArrowFunction(fn)
      ? undefined
      : fn.getChildren(source).find((child) => child.kind === ts.SyntaxKind.FunctionKeyword)
    insertions.push([(keyword ?? fn).getStart(source), 'async '])
  }

  const visit = (node: ts.Node) => {
    let call: ts.CallExpression | undefined
    if (ts.isExpressionStatement(node) && ts.isCallExpression(node.expression)) {
      call = node.expression
    } else if (
      ts.isVariableDeclaration(node) &&
      node.initializer &&
      ts.isCallExpression(node.initializer)
    ) {
      call = node.initializer
    }
    if (call && isTarget(call)) {
      insertions.push([call.getStart(source), 'await '])
      ensureAsync(call)
    }
    ts.forEachChild(node, visit)
  }
  visit(source)

  let result = code
  for (const [position, text] of insertions.toSorted((a, b) => b[0] - a[0])) {
    result = `${result.slice(0, position)}${text}${result.slice(position)}`
  }
  return result
}
