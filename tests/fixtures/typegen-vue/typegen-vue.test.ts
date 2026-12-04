import { metaNamesTest } from "../../utils/typegen-meta.ts"
import { routeErrorTest, routeNameTest } from "../../utils/typegen-route.ts"
import { routeTypesTest, typedPathsTest, typegenFixture, useFetchInputTest, VUE_TSC } from "../../utils/typegen.ts"

const fixture = typegenFixture(import.meta.dir, { checker: VUE_TSC })
routeTypesTest(fixture, "vue", (expression) => `${expression}.value`)
typedPathsTest(fixture, "vue", "vue")
routeNameTest(fixture, "vue", "vue")
routeErrorTest(fixture, "vue", (call) => `${call}.value`)
useFetchInputTest(fixture, "vue", {
  imports: [`import { computed, ref } from "vue";`],
  extra: [
    `export const refBody = useFetch("/api/posts", { method: "POST", body: ref({ title: "x" }) });`,
    `export const computedBody = useFetch("/api/posts", { method: "POST", body: computed(() => ({ title: "x" })) });`,
    `export const innerRef = useFetch("/api/posts", { method: "POST", body: { title: ref("x") } });`,
    `export const refUrl = useFetch(ref("/api/posts" as const), { method: "POST", body: { title: "x" } });`,
    `export const looseRef = useFetch(ref("/api/posts" as string), { method: "POST", body: ref(1) });`,
  ],
  extraWrong: [
    [`useFetch("/api/posts", { method: "POST", body: ref({ title: 1 }) });`, "not assignable"],
    [`useFetch("/api/posts", { method: "POST", body: () => ({ title: 1 }) });`, "not assignable"],
    [`useFetch("/api/posts", { method: "POST", body: { title: ref(1) } });`, "not assignable"],
    [`useFetch(ref("/api/posts" as const), { method: "POST", body: { title: 1 } });`, "not assignable"],
  ],
})

metaNamesTest(
  fixture,
  "vue",
  "vue",
  (call) => call,
  (call) => `${call}.value`,
)
