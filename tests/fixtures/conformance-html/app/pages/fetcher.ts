import { Form, useData, useForm } from "@hamur/adapter-html"
import { likeFetcher } from "#server"

export default function FetcherPage(): string {
  const { likes } = useData<{ likes: number }>()
  const runs = useForm(likeFetcher)
  const running = ["like", "first", "second"].filter((instance) => runs.for(instance).pending).length
  const slow = '<input type="hidden" name="wait" value="800">'
  return `<main><h1>Fetcher</h1><p>Likes: ${likes}</p>${Form({ action: likeFetcher, instance: "like" }, "<button>Like</button>")}<p>Like state: ${runs.for("like").pending ? "submitting" : "idle"}</p>${Form({ action: likeFetcher, instance: "first" }, `${slow}<button>Slow first</button>`)}${Form({ action: likeFetcher, instance: "second" }, `${slow}<button>Slow second</button>`)}<p>Fetchers: ${running}</p></main>`
}
