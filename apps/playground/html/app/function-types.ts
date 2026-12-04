import { getPost } from "#server"

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
const same = <_T extends true>() => {}

same<Equal<Awaited<ReturnType<typeof getPost>>, { id: string; title: string; at: Date }>>()
same<Equal<HamurFunctions["posts.ts#getPost"]["input"], string>>()

export function wrongInput(): void {
  // @ts-expect-error the input schema is a string
  void getPost(1)
}
