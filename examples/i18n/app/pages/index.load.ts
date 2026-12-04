import type { Load } from "hamur/app"
import { useTranslation } from "@hamur/i18n/load"

export const load = (async (ctx) => {
  const { t, locale } = await useTranslation(ctx)
  return { title: t("home.title"), intro: t("home.intro"), note: t("home.note"), locale: locale.code }
}) satisfies Load
