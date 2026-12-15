import { useSearchCollection } from "@hamur/content/html"

export const load = async () => {
  try {
    await useSearchCollection("docs").search("intro")
    return { code: "none" }
  } catch (error) {
    return { code: (error as { code?: string }).code }
  }
}
