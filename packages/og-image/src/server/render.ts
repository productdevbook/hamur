/// <reference path="../env.d.ts" />
import config from "#hamur/og-image/config"
import renderComponent from "#hamur/og-image/adapter"
import templates from "#hamur/og-image/templates"
import { useSiteConfig, type HamurEvent } from "hamur/server"
import type { OgTemplateContext } from "../template.ts"
import { renderOgComponent } from "./component.ts"
import type { OgRouteTemplate } from "./route.ts"
import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E6117 } from "hamur/diagnostics/og-image/HAMUR_E6117"

/** A template of `#hamur/og-image/templates` as the route calls it; a component renders through the adapter for `request.page`. */
export async function loadTemplate(
  name: string,
  request: { page: string; origin: string },
): Promise<OgRouteTemplate | undefined> {
  if (!Object.hasOwn(templates, name)) return undefined
  const { default: template } = await templates[name]!()
  if (!config.components.includes(name)) return template as OgRouteTemplate
  const render = renderComponent
  if (!render) throw new DiagnosticError(HAMUR_E6117, { name })
  return (props) => renderOgComponent(render, template, props, { ...request, baseURL: config.baseURL })
}

/** What a `.ts` template reads of the request's `site`. */
export function templateSite(event: HamurEvent): OgTemplateContext["site"] {
  const site = useSiteConfig(event)
  return {
    ...(site.url === undefined ? {} : { url: site.url }),
    ...(site.name === undefined ? {} : { name: site.name }),
    ...(site.description === undefined ? {} : { description: site.description }),
  }
}
