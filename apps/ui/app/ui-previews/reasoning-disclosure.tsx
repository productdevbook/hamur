import {
  ReasoningDisclosure,
  ReasoningDisclosurePanel,
  ReasoningDisclosureStatus,
  ReasoningDisclosureTime,
  ReasoningDisclosureTrigger,
  ReasoningDisclosureViewport,
} from '@hamur/ui/react/reasoning-disclosure'

export default function ReasoningDisclosureDemo() {
  return (
    <ReasoningDisclosure className="w-96 max-w-full" status="done" duration={12000}>
      <ReasoningDisclosureTrigger>
        Checked in <ReasoningDisclosureTime />
      </ReasoningDisclosureTrigger>
      <ReasoningDisclosurePanel>
        <ReasoningDisclosureViewport>
          <p>The nightly build downloaded every package again.</p>
          <p>
            The cache key included the date. Using the lockfile as the key cut the build from six
            minutes to two.
          </p>
        </ReasoningDisclosureViewport>
      </ReasoningDisclosurePanel>
      <ReasoningDisclosureStatus />
    </ReasoningDisclosure>
  )
}
