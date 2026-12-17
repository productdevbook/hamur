import { Link, useRoute, useRouter } from "@hamur/adapter-react"
import { type Framework, FrameworkProvider } from "fumadocs-core/framework"
import { useMemo, type ReactNode } from "react"

const framework: Framework = {
  usePathname() {
    return useRoute().path
  },
  useParams() {
    return useRoute().params
  },
  useRouter() {
    const router = useRouter()
    return useMemo(
      () => ({ push: async (url: string) => void (await router.push(url)), refresh: () => router.refresh() }),
      [router],
    )
  },
  Link({ href, ...props }) {
    return <Link to={href!} {...props} />
  },
}

export interface HamurProviderProps {
  children: ReactNode
  Link?: Framework["Link"]
  Image?: Framework["Image"]
}

export function HamurProvider({ children, Link: CustomLink, Image: CustomImage }: HamurProviderProps) {
  return (
    <FrameworkProvider {...framework} Link={CustomLink ?? framework.Link} Image={CustomImage ?? framework.Image}>
      {children}
    </FrameworkProvider>
  )
}
