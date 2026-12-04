import { peer } from "./peer.ts"
import { useI18n, useLocale } from "../react.ts"

const { createElement, useEffect } = (await peer("react", "react")) as {
  createElement(type: string, props: null, child: unknown): never
  useEffect(effect: () => void, deps?: unknown[]): void
}

export const mounts: number[] = []
export const texts: string[] = []

function useText() {
  const { t, localePath, switchLocalePath } = useI18n()
  const locale = useLocale()
  return [
    t("home.hello", { name: "Ada" }),
    locale.code,
    locale.language,
    locale.dir,
    locale.locales.length,
    localePath("/about"),
    switchLocalePath("ar"),
  ].join("|")
}

export const Page = () => createElement("p", null, useText())

/** The client harness renders into a stub container that cannot hold elements, so this page reports instead. */
export function ReportingPage() {
  const text = useText()
  useEffect(() => void mounts.push(1), [])
  useEffect(() => void texts.push(text))
  return null
}
