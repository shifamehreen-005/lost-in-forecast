// The footer on the pages that scroll: About, Tech and Report. Practise and Learn fill the screen, so they have none.
import { COSA, HELIOS, FARMER_STUDY, EAST_AFRICA } from './links.js';

const HTML = `<div class="footIn">
  <div class="footLead"><strong>Explain it to Grace</strong><p>A demo for co-op advisors. AI can be wrong, so check the report before you advise a farmer.</p></div>
  <nav aria-label="Use it"><h2>Use it</h2><button type="button" data-foot="report">Report</button><button type="button" data-foot="practice">Practise</button><button type="button" data-foot="learn">Learn</button></nav>
  <nav aria-label="Look inside"><h2>Look inside</h2><button type="button" data-foot="tech">How it works</button><button type="button" data-foot="proof">Test results</button><button type="button" data-foot="tests">Try the tests</button></nav>
  <nav aria-label="Sources"><h2>Sources</h2><a href="${COSA}" target="_blank" rel="noopener">COSA pilot study, 2026</a><a href="${HELIOS}" target="_blank" rel="noopener">Helios pilot article, 2026</a><a href="${FARMER_STUDY}" target="_blank" rel="noopener">Farmer study, 2014</a><a href="${EAST_AFRICA}" target="_blank" rel="noopener">East Africa forecast, 2026</a></nav>
</div>`;

export function addFooters(go) {
  for (const id of ['about', 'report']) {
    const foot = document.createElement('footer'); foot.innerHTML = HTML;
    foot.querySelectorAll('[data-foot]').forEach((b) => { b.onclick = async () => {
      await go(b.dataset.foot);
      document.getElementById('about').scrollTop = 0; document.getElementById('report').scrollTop = 0;
    }; });
    document.getElementById(id).append(foot);
  }
}
