<script lang="ts">
  import { AnnouncementBanner } from '../../../src/announcement-banner'
</script>

<AnnouncementBanner.Root items={[{ value: 'outage', priority: 1 }, { value: 'release' }]}>
  <AnnouncementBanner.Status />
  <AnnouncementBanner.Region>
    <AnnouncementBanner.Item value="outage">
      Uploads are failing.
      <AnnouncementBanner.Close>x</AnnouncementBanner.Close>
    </AnnouncementBanner.Item>
    <AnnouncementBanner.Item value="release">
      Version 4 is out.
      <AnnouncementBanner.Close>x</AnnouncementBanner.Close>
    </AnnouncementBanner.Item>
  </AnnouncementBanner.Region>
</AnnouncementBanner.Root>
<p>after</p>
