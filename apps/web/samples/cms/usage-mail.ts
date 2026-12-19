import type { CmsUsageEvent } from "@hamur/cms"
import { sendMail } from "@hamur/mail/server"
import { defineListener } from "hamur/server"

export default defineListener({
  on: "cms.usage",
  queue: true,
  async run({ tenant, metric, value, limit }: CmsUsageEvent) {
    await sendMail({
      to: { address: "billing@example.com" },
      subject: `Site ${tenant} uses ${Math.floor((value / limit) * 100)} % of its ${metric}`,
      text: `${value} of ${limit}`,
    })
  },
})
