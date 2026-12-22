(() => {
  const root = document.querySelector('[data-provenance-registry]');
  if (!root) return;

  function element(tag, text) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  }

  fetch('/research-registry.json')
    .then(response => {
      if (!response.ok) throw new Error(`registry ${response.status}`);
      return response.json();
    })
    .then(registry => {
      const entries = new Map(registry.entries.map(entry => [entry.slug, entry]));
      function showEvidence(){
        const card = document.getElementById(location.hash.slice(1));
        const drawer = card?.nextElementSibling;
        if (!drawer?.matches('.provenance-drawer')) return;
        drawer.open = true;
        card.scrollIntoView({block:'start',behavior:'instant'});
      }
      root.querySelectorAll('.repo-explained[id^="research-"]').forEach(card => {
        const slug = card.id.replace('research-', '');
        const entry = entries.get(slug);
        if (!entry) return;
        const p = entry.provenance;
        const drawer = document.createElement('details');
        drawer.className = 'provenance-drawer';
        drawer.append(element('summary', 'Evidence record / ' + entry.name));
        const info = element('dl');
        const fields = [
          ['Research question', p.question], ['Test design', p.design],
          ['Evidence snapshot', entry.evidence_date],
          ['Summary reviewed', entry.summary_reviewed_at],
          ['Study period', p.data_window], ['Benchmark', p.benchmark], ['Costs', p.costs],
          ['Reported result', p.result], ['Why the test failed', p.failure],
          ['Research status', entry.status_label], ['Source code', 'Private'],
          ['Limitations', p.limitations],
        ];
        for (const [label, text] of fields) {
          if (!text) continue;
          const row = element('div');
          row.append(element('dt', label), element('dd', text));
          info.append(row);
        }
        drawer.append(info);
        if (entry.links?.length) {
          const links = element('div');
          links.className = 'related-links';
          for (const {href, label} of entry.links) {
            if (!/^\/[a-z]/.test(href)) continue;
            const link = element('a', label + ' →');
            link.href = href;
            links.append(link);
          }
          drawer.append(links);
        }
        card.insertAdjacentElement('afterend', drawer);
        card.addEventListener('click', () => { drawer.open = true; });
      });
      showEvidence();
      window.addEventListener('hashchange',showEvidence);
    })
    .catch(error => {
      const notice = document.createElement('p');
      notice.className = 'provenance-error';
      notice.textContent = 'Evidence details are temporarily unavailable. Research summaries are available below.';
      root.prepend(notice);
      console.error('provenance registry unavailable', error);
    });
})();
