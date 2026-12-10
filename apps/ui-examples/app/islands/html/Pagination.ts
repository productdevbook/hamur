import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <hamur-pagination class="pagination" id="pages" total-pages="5">
    <ul class="pagination-list">
      <li>
        <hamur-pagination-previous
          ><button type="button" class="pagination-control">Previous</button></hamur-pagination-previous
        >
      </li>
      <li>
        <hamur-pagination-item value="1"
          ><button type="button" class="pagination-item">1</button></hamur-pagination-item
        >
      </li>
      <li>
        <hamur-pagination-item value="2"
          ><button type="button" class="pagination-item">2</button></hamur-pagination-item
        >
      </li>
      <li>
        <hamur-pagination-item value="3"
          ><button type="button" class="pagination-item">3</button></hamur-pagination-item
        >
      </li>
      <li>
        <hamur-pagination-item value="4"
          ><button type="button" class="pagination-item">4</button></hamur-pagination-item
        >
      </li>
      <li>
        <hamur-pagination-item value="5"
          ><button type="button" class="pagination-item">5</button></hamur-pagination-item
        >
      </li>
      <li>
        <hamur-pagination-next
          ><button type="button" class="pagination-control">Next</button></hamur-pagination-next
        >
      </li>
    </ul>
    <hamur-pagination-value class="muted"></hamur-pagination-value>
  </hamur-pagination>
</div>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/pagination')
      const document = webDocument(el)

      // The Items are your markup; `value` is a property, the current page.
      document.querySelector('#pages').value = 2
    })()
  },
})
