import type ts from "typescript"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E4609 } from "./diagnostics/HAMUR_E4609.ts"

/** What a client-only or server-only component's wrapper copies from the real component: its selectors (as the compiler wrote them) and the public names of its inputs. */
export interface ComponentDefinition {
  /** The text of the `selectors` array, valid JSON. */
  selectors: string
  inputs: string[]
}

function defaultName(t: typeof ts, file: ts.SourceFile): string | undefined {
  for (const statement of file.statements) {
    if (t.isClassDeclaration(statement) && statement.modifiers?.some((m) => m.kind === t.SyntaxKind.DefaultKeyword))
      return statement.name?.text
    if (t.isExportAssignment(statement) && t.isIdentifier(statement.expression)) return statement.expression.text
    if (t.isExportDeclaration(statement) && statement.exportClause && t.isNamedExports(statement.exportClause)) {
      const item = statement.exportClause.elements.find((entry) => entry.name.text === "default")
      if (item) return item.propertyName?.text
    }
  }
  return undefined
}

/** The selectors and public input names of the default component in Angular's emitted JavaScript. */
export function readDefinition(code: string, t: typeof ts): ComponentDefinition | undefined {
  const file = t.createSourceFile("component.js", code, t.ScriptTarget.Latest)
  const name = defaultName(t, file)
  if (!name) return undefined

  function visit(node: ts.Node): ComponentDefinition | undefined {
    if (
      t.isCallExpression(node) &&
      t.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === "ɵɵdefineComponent"
    ) {
      const object = node.arguments[0]
      if (!object || !t.isObjectLiteralExpression(object)) return undefined
      const entries = new Map(
        object.properties.filter(t.isPropertyAssignment).map((p) => [p.name.getText(file), p.initializer]),
      )
      if (entries.get("type")?.getText(file) !== name) return undefined
      const selectors = entries.get("selectors")?.getText(file)
      if (!selectors) return undefined
      JSON.parse(selectors)
      const inputs = entries.get("inputs")
      const names =
        inputs && t.isObjectLiteralExpression(inputs)
          ? inputs.properties.filter(t.isPropertyAssignment).map(({ name, initializer }) => {
              if (t.isStringLiteral(initializer)) return initializer.text
              if (t.isArrayLiteralExpression(initializer)) {
                const alias = initializer.elements.find(t.isStringLiteral)
                if (alias) return alias.text
              }
              return name.getText(file)
            })
          : []
      return { selectors, inputs: names }
    }
    return t.forEachChild(node, visit)
  }
  return visit(file)
}

/** The `selector` of a component from its compiled `selectors`: an element name, attributes and classes, one selector for each list. */
export function selectorOf(selectors: string): string {
  const lists = JSON.parse(selectors) as Array<Array<string | number>>
  return lists
    .map(([tag, ...rest]) => {
      let text = String(tag)
      for (let i = 0; i < rest.length; i += 2) {
        const name = rest[i]
        if (name === 8) {
          for (const name of rest.slice(i + 1)) text += `.${String(name)}`
          break
        }
        if (typeof name !== "string") throw new DiagnosticError(HAMUR_E4609, { selectors })
        const value = rest[i + 1]
        text += value === "" ? `[${name}]` : `[${name}=${JSON.stringify(String(value))}]`
      }
      return text
    })
    .join(", ")
}
