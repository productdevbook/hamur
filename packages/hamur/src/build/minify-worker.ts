import { minifyEntry, type MinifyJob, type MinifyReply } from "./minify.ts"

process.on("message", async ({ id, file, minify, maps }: MinifyJob) => {
  try {
    const result = await minifyEntry(file, minify, maps)
    process.send!({ id, result } satisfies MinifyReply)
  } catch {
    process.send!({ id } satisfies MinifyReply)
  }
})
