import { useApp, useRoute } from "@hamur/adapter-react"
import { createElement, Fragment, type ReactNode } from "react"
import type { CurrentLocale, RichJoin } from "../types.ts"
import { currentLocale, i18nOf, sharedFunctions, type I18nFunctions } from "./bind.ts"

export type { CurrentLocale }

const join: RichJoin<ReactNode> = (parts) =>
  parts.map((part, index) => (typeof part === "string" ? part : createElement(Fragment, { key: index }, part.node)))

export function useLocale(): CurrentLocale {
  return currentLocale(i18nOf(useApp()), useRoute().path)
}

export function useI18n(): I18nFunctions<ReactNode> {
  const app = useApp()
  return sharedFunctions(app, i18nOf(app), useRoute(), join)
}
