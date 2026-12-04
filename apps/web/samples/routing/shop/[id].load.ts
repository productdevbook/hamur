import { forbidden, notFound, unauthorized, type Load } from "hamur/app"

const products = new Map([["1", { title: "Tea", public: true }]])

export const load = (async ({ params, event }) => {
  const product = products.get(String(params.id))
  if (!product) notFound(`No product ${String(params.id)}`)
  if (!event?.request.headers.get("authorization")) unauthorized()
  if (!product.public) forbidden()
  return { product }
}) satisfies Load
