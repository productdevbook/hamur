---
title: Pricing
description: What each plan costs.
price: 9
---

# Pricing

Plans start at {{ $doc.price }} dollars a month. :badge[New]{color="green"}

::alert{type="info"}
Prices are per seat.

#title
Good to know
::

Pay [yearly]{.note #yearly} and save two months.

```ts [pricing.ts] {2}
const plans = ["free", "team"]
const price = 9
```
