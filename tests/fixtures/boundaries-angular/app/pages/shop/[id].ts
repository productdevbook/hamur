import { Component } from "@angular/core"
import { loadShopId } from "#server"
import { read } from "hamur/app"

export const reads = { shopId: read(loadShopId) }

@Component({ template: `<h1>Product</h1>` })
export default class Product {}
