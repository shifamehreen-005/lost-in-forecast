// The footer on the pages that scroll: About, Tech and Report. Practise and Learn fill the screen, so they have none.
const HTML = `<div class="footIn">
  <div class="footLead"><strong>Explain it to Grace</strong><p>A demo for co-op advisors. AI can be wrong, so check the report before you advise a farmer.</p></div>
  <nav aria-label="Use it"><h2>Use it</h2><button type="button" data-foot="report">Report</button><button type="button" data-foot="practice">Practise</button><button type="button" data-foot="learn">Learn</button></nav>
  <nav aria-label="Look inside"><h2>Look inside</h2><button type="button" data-foot="tech">How it works</button><button type="button" data-foot="proof">Test results</button><button type="button" data-foot="tests">Try the tests</button></nav>
  <nav aria-label="Sources"><h2>Sources</h2><a href="https://thecosa.org/ahead-of-the-weather/" target="_blank" rel="noopener">COSA pilot study, 2026</a><a href="https://www.heliosai.com/blog/what-happens-when-coffee-farmers-get-ai-powered-climate-intelligence-lessons-from-the-helios-ai-and-cosa-pilot-in-rwanda-and-uganda" target="_blank" rel="noopener">Helios pilot article, 2026</a><a href="https://rune.une.edu.au/web/handle/1959.11/14978" target="_blank" rel="noopener">Farmer study, 2014</a><a href="https://www.icpac.net/documents/1118/GHACOF74_Final_Technical_Statement.pdf" target="_blank" rel="noopener">East Africa forecast, 2026</a></nav>
</div>`;

export function addFooters(go) {
  for (const id of ['about', 'report']) {
    const foot = document.createElement('footer'); foot.innerHTML = HTML;
    foot.querySelectorAll('[data-foot]').forEach((b) => { b.onclick = async () => {
      const to = b.dataset.foot; await go(to === 'proof' ? 'tech' : to);
      if (to === 'proof') document.querySelector('[data-tab=proof]').click();
      document.getElementById('about').scrollTop = 0; document.getElementById('report').scrollTop = 0;
    }; });
    document.getElementById(id).append(foot);
  }
}
