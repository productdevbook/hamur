import { useFetch } from "@hamur/adapter-react"
import { Img } from "@hamur/image/react"

interface Cover {
  id: string
  cover: { url: string; alt: string; position: string } | null
}

export default function Covers() {
  const { data: events = [] } = useFetch<Cover[]>("/api/covers")
  return (
    <ul>
      {events.map(
        ({ id, cover }) =>
          cover && (
            <li key={id}>
              <Img
                src={cover.url}
                alt={cover.alt}
                width={320}
                height={180}
                style={{ objectFit: "cover", objectPosition: cover.position }}
              />
            </li>
          ),
      )}
    </ul>
  )
}
