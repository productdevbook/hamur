import { createEffect, onSettled } from "solid-js"
import { useI18n } from "../solid.ts"

export const mounts: number[] = []
export const texts: string[] = []

export function useText() {
  const { t, locale, localePath, switchLocalePath } = useI18n()
  return () => {
    const current = locale()
    return [
      t("home.hello", { name: "Ada" }),
      current.code,
      current.language,
      current.dir,
      current.locales.length,
      localePath("/about"),
      switchLocalePath("ar"),
    ].join("|")
  }
}

export const Page = () => useText()

export function ReportingPage() {
  const text = useText()
  onSettled(() => void mounts.push(1))
  createEffect(text, (value) => void texts.push(value))
  return undefined
}
