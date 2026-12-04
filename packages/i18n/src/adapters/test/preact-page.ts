import { peer } from "./peer.ts"
import { useI18n, useLocale } from "../preact.ts"

const { h } = (await peer("preact", "preact")) as { h(type: string, props: null, child: unknown): never }
const { useEffect } = (await peer("preact/hooks", "preact")) as {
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

export const Page = () => h("p", null, useText())

/** The client harness renders into a stub container that cannot hold elements, so this page reports instead. */
export function ReportingPage() {
  const text = useText()
  useEffect(() => void mounts.push(1), [])
  useEffect(() => void texts.push(text))
  return null
}
