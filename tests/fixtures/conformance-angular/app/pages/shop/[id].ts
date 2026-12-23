import { Component } from "@angular/core"
import { loadShopId } from "#server"
import { read } from "@hamur/adapter-angular"

export const reads = { shopId: read(loadShopId) }

@Component({ template: `<h1>K61 product</h1>` })
export default class Product {}
