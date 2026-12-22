import { useTranslation } from "@hamur/i18n/server"
import { defineHandler, std } from "hamur/server"

export const loadPostsId = defineHandler({
  method: "GET",
  input: std.object({ id: std.string() }),
  async handler({ id }, { event }) {
    const { t } = await useTranslation(event)
    return { id, greeting: t("posts.hello") }
  },
})
