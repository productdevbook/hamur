import ts from 'typescript'

/**
 * Inserts `await` before every `fireEvent(...)`, `fireEvent.x(...)` and `act(...)` call that is a
 * plain expression inside an `async` function and is not already awaited, returned or assigned.
 * A `fireEvent` call whose result is used, as a variable initializer
 * (`const dispatched = fireEvent.keyDown(...)`) or as the argument of `expect(...)`, is awaited
 * too: the adapters' `fireEvent` resolves to the boolean React's returns synchronously.
 * Upstream React tests do not await these (React flushes synchronously); Vue and Svelte update the
 * DOM in a microtask, so the call has to be awaited before the next assertion. Only same-line
 * insertions are made, so line numbers in stack traces stay the same.
 */
export function awaitEvents(code: string, fileName: string) {
  const source = ts.createSourceFile(
    fileName,
    code,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  const insertions: number[] = []

  const isTarget = (call: ts.CallExpression) => {
    const callee = call.expression
    if (ts.isIdentifier(callee)) {
      return callee.text === 'fireEvent' || callee.text === 'act'
    }
    return (
      ts.isPropertyAccessExpression(callee) &&
      ts.isIdentifier(callee.expression) &&
      callee.expression.text === 'fireEvent'
    )
  }

  const inAsyncFunction = (node: ts.Node) => {
    for (let parent = node.parent; parent; parent = parent.parent) {
      if (ts.isFunctionLike(parent)) {
        return !!parent.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.AsyncKeyword)
      }
    }
    return false
  }

  const visit = (node: ts.Node) => {
    // Only a statement of its own: `fireEvent.click(x);` or `act(...)`; values that are used
    // (`const ok = fireEvent...`, `return fireEvent...`) are left alone.
    if (
      ts.isExpressionStatement(node) &&
      ts.isCallExpression(node.expression) &&
      isTarget(node.expression) &&
      inAsyncFunction(node)
    ) {
      insertions.push(node.expression.getStart(source))
    }
    // `const dispatched = fireEvent.keyDown(...)`: the adapters' `fireEvent` resolves to the
    // boolean React's returns synchronously, so the initializer is awaited too.
    if (
      ts.isVariableDeclaration(node) &&
      node.initializer &&
      ts.isCallExpression(node.initializer) &&
      isTarget(node.initializer) &&
      !(
        ts.isIdentifier(node.initializer.expression) && node.initializer.expression.text === 'act'
      ) &&
      inAsyncFunction(node)
    ) {
      insertions.push(node.initializer.getStart(source))
    }
    // `expect(fireEvent.keyDown(...)).toBe(false)`.
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'expect' &&
      inAsyncFunction(node)
    ) {
      for (const argument of node.arguments) {
        if (
          ts.isCallExpression(argument) &&
          isTarget(argument) &&
          !(ts.isIdentifier(argument.expression) && argument.expression.text === 'act')
        ) {
          insertions.push(argument.getStart(source))
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(source)

  let result = code
  for (const position of insertions.sort((a, b) => b - a)) {
    result = `${result.slice(0, position)}await ${result.slice(position)}`
  }
  return result
}
