import type { Load } from "hamur/app"
import { useTranslation } from "@hamur/i18n/server"

export const load = (async (ctx) => {
  const { t } = await useTranslation(ctx.event!)
  return { id: ctx.params.id, title: t("home.title") }
}) satisfies Load
