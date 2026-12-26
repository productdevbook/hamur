import { createNotFoundTable, type FixedSource } from "../../app/routes.ts"
import { graphSpecifier } from "../../shared/app-id.ts"
import { chunkClosure } from "../chunk-closure.ts"
import { parseDocumentTemplate, type DocumentTemplate } from "../../shared/document-template.ts"
import { startTriggerText, speculationRulesText } from "../document.ts"
import type { HandlerValues } from "./options.ts"

export function pageOptions(values: HandlerValues) {
  const {
    routes,
    baseURL,
    appRule,
    manifest,
    rootId,
    appId,
    crossOrigin,
    caseSensitive,
    link,
    routeRules,
    renderBase,
    documents,
    rootNotFound,
    notFoundMode,
    fixedParams,
    speculationRules,
    documentPages,
    paths,
    startTrigger,
    entryImports,
    renderPreload,
  } = values
  const buildIntegrity = manifest.integrity
  const graphURL = manifest.importMap?.[graphSpecifier(appId)]
  const fixedTable = typeof fixedParams === "function" ? {} : (fixedParams ?? {})
  const fixedSource: FixedSource | undefined =
    typeof fixedParams === "function"
      ? fixedParams
      : Object.keys(fixedTable).length
        ? (route) => (Object.hasOwn(fixedTable, route.name) ? fixedTable[route.name] : undefined)
        : undefined
  const documentTemplates = new Map<string, DocumentTemplate>()
  for (const [name, source] of Object.entries(documents)) {
    const template = parseDocumentTemplate(source)
    if (template) documentTemplates.set(name, template)
  }
  const notFoundTable = createNotFoundTable(routes, baseURL, rootNotFound, notFoundMode, appRule)
  const prefetchURLs =
    link?.prefetch === false
      ? []
      : [
          ...new Set([
            manifest.entry,
            ...entryImports.flatMap((specifier) => manifest.importMap?.[specifier] ?? []),
            ...chunkClosure(manifest, [...(manifest.app?.js ?? []), ...(manifest.plugins?.js ?? [])]),
          ]),
        ]
  const triggerText =
    startTrigger &&
    startTriggerText(
      startTrigger,
      manifest.entry,
      renderBase,
      appId,
      rootId,
      [
        ...prefetchURLs.map((url) => (buildIntegrity?.[url] ? { url, integrity: buildIntegrity[url] } : { url })),
        ...(graphURL && prefetchURLs.length
          ? [
              {
                url: graphURL,
                as: "fetch" as const,
                ...(buildIntegrity?.[graphURL] ? { integrity: buildIntegrity[graphURL] } : {}),
              },
            ]
          : []),
      ],
      crossOrigin,
      renderPreload && prefetchURLs.length ? graphURL : undefined,
    )
  const speculationSources = { baseURL, paths, routeRules, documentPages, caseSensitive }
  const speculation = speculationRules
    ? {
        client: speculationRulesText(speculationRules, "client", speculationSources),
        islands: speculationRulesText(speculationRules, "islands", speculationSources),
        bare: speculationRulesText(speculationRules, "bare", speculationSources),
      }
    : undefined
  return { fixedSource, documentTemplates, notFoundTable, prefetchURLs, triggerText, speculation }
}
