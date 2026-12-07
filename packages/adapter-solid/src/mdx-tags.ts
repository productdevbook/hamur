import { transformAsync, types as t, type PluginObject } from "@babel/core"

const DYNAMIC = "HamurDynamic"
const NAME = "hamurDynamicName"
const COMPONENTS = "_components"
const USED = "hamurDynamic"

function unusedName(scope: { hasBinding(name: string): boolean }): string {
  let name = DYNAMIC
  for (let n = 2; scope.hasBinding(name); n++) name = `${DYNAMIC}${n}`
  return name
}

/**
 * MDX writes each element as `<_components.p>`, whose value is the string `"p"` until the app replaces it. Solid calls a
 * member expression as a component, so each one becomes `<Dynamic component={_components.p}>`, which renders a string
 * as an element and calls a function.
 */
function dynamicTags(): PluginObject {
  return {
    visitor: {
      JSXElement(path, state) {
        const dynamic = (state.get(NAME) as string | undefined) ?? unusedName(path.scope)
        state.set(NAME, dynamic)
        const { openingElement, closingElement } = path.node
        const name = openingElement.name
        if (!t.isJSXMemberExpression(name) || !t.isJSXIdentifier(name.object, { name: COMPONENTS })) return
        state.set(USED, true)
        const component = t.memberExpression(t.identifier(COMPONENTS), t.identifier(name.property.name))
        openingElement.attributes.unshift(
          t.jsxAttribute(t.jsxIdentifier("component"), t.jsxExpressionContainer(component)),
        )
        openingElement.name = t.jsxIdentifier(dynamic)
        if (closingElement) closingElement.name = t.jsxIdentifier(dynamic)
      },
      Program: {
        exit(path, state) {
          if (!state.get(USED)) return
          path.unshiftContainer(
            "body",
            t.importDeclaration(
              [t.importSpecifier(t.identifier(state.get(NAME) as string), t.identifier("Dynamic"))],
              t.stringLiteral("@solidjs/web"),
            ),
          )
        },
      },
    },
  }
}

/** The JSX of a compiled MDX file with each of MDX's element references through `Dynamic`. */
export async function mdxDynamicTags(path: string, source: string): Promise<string> {
  const result = await transformAsync(source, {
    filename: path,
    babelrc: false,
    configFile: false,
    parserOpts: { plugins: ["jsx"] },
    plugins: [dynamicTags],
  })
  if (!result?.code) throw new Error(`Babel produced no output for ${path}`)
  return result.code
}
