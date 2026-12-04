import { useRuntimeConfig } from "hamur/server"

export async function sendMail(to: string, subject: string, text: string): Promise<void> {
  const { mailApiKey } = useRuntimeConfig() as { mailApiKey?: string }
  const response = await fetch("https://mail.example/v1/send", {
    method: "POST",
    headers: { authorization: `Bearer ${mailApiKey ?? ""}`, "content-type": "application/json" },
    body: JSON.stringify({ from: "login@app.example", to, subject, text }),
  })
  if (!response.ok) throw new Error(`mail provider answered ${response.status}`)
}
