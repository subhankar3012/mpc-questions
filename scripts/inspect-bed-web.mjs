import dns from 'node:dns';

dns.setDefaultResultOrder('ipv4first');

async function inspectBedWeb() {
  const pages = [
    'https://scert.samsodisha.gov.in/BEDWeb.aspx',
    'https://scert.samsodisha.gov.in/ViewNotice.aspx',
    'https://scert.samsodisha.gov.in/PrevYrQuestionPaper.aspx'
  ];

  for (const p of pages) {
    try {
      const res = await fetch(p, {
        headers: { 'User-Agent': 'Mozilla/5.0' }
      });
      console.log(p, 'Status:', res.status);
      const html = await res.text();
      const pdfs = [...html.matchAll(/(?:href|src)=["']([^"']*(?:\.pdf|DocumentDownload)[^"']*)["']/gi)].map(m => m[1]);
      console.log('PDF/Doc links:', pdfs.slice(0, 10));
    } catch (e) {
      console.error(p, e.message);
    }
  }
}

inspectBedWeb();
