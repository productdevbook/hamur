export async function sendImage(file: File): Promise<{ pathname: string }> {
  const body = new FormData()
  body.set("file", file)
  const response = await fetch("/api/images", { method: "POST", body })
  if (!response.ok) throw new Error(((await response.json()) as { message?: string }).message ?? "Upload failed")
  return response.json() as Promise<{ pathname: string }>
}
