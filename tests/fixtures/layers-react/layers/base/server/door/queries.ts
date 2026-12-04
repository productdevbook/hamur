import { defineHandler } from "hamur/server"

export const getPost = defineHandler({ method: "GET", handler: () => "post from the layer" })
export const same = defineHandler({ method: "GET", handler: () => "same from the layer" })
export const onlyLayer = defineHandler({ method: "GET", handler: () => "only the layer" })

export const getData = defineHandler({
  handler: (name: string) => ({ from: "base layer", name, mark: "LAYER_FUNCTION_HANDLER" }),
})
