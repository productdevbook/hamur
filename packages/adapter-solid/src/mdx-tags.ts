import { transformAsync, types as t, type PluginObject } from "@babel/core"

const DYNAMIC = "HamurDynamic"
const COMPONENTS = "_components"
const USED = "hamurDynamic"

/**
 * MDX writes each element as `<_components.p>`, whose value is the string `"p"` until the app replaces it. Solid calls a
 * member expression as a component, so each one becomes `<Dynamic component={_components.p}>`, which renders a string
 * as an element and calls a function.
 */
function dynamicTags(): PluginObject {
  return {
    visitor: {
      JSXElement(path, state) {
        const { openingElement, closingElement } = path.node
        const name = openingElement.name
        if (!t.isJSXMemberExpression(name) || !t.isJSXIdentifier(name.object, { name: COMPONENTS })) return
        state.set(USED, true)
        const component = t.memberExpression(t.identifier(COMPONENTS), t.identifier(name.property.name))
        openingElement.attributes.unshift(
          t.jsxAttribute(t.jsxIdentifier("component"), t.jsxExpressionContainer(component)),
        )
        openingElement.name = t.jsxIdentifier(DYNAMIC)
        if (closingElement) closingElement.name = t.jsxIdentifier(DYNAMIC)
      },
      Program: {
        exit(path, state) {
          if (!state.get(USED)) return
          path.unshiftContainer(
            "body",
            t.importDeclaration(
              [t.importSpecifier(t.identifier(DYNAMIC), t.identifier("Dynamic"))],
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
