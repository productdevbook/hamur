import { useData } from "@hamur/adapter-html"

export default function Forecast(): string {
  const { forecast } = useData<{ forecast: { summary: string } }>()
  return `<main>
  <p id="summary">${forecast.summary}</p>
</main>`
}
