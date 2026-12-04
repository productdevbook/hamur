import { useTranslation } from "@hamur/i18n/server"
import { defineHandler } from "hamur/server"

export const loadPostsId = defineHandler({
  method: "GET",
  async handler(
    { params }: { params: Record<string, string | string[]>; query: Record<string, string | string[]> },
    { event },
  ) {
    const { t } = await useTranslation(event)
    return { id: params.id, greeting: t("posts.hello") }
  },
})
