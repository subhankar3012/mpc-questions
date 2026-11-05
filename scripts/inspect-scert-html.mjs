import dns from 'node:dns';

dns.setDefaultResultOrder('ipv4first');

async function inspectScertHtml() {
  const res = await fetch('https://scert.samsodisha.gov.in/PrevYrQuestionPaper.aspx', {
    headers: { 'User-Agent': 'Mozilla/5.0' }
  });
  const html = await res.text();
  console.log('HTML len:', html.length);
  // find script tags or form controls
  const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
  for (const s of scripts) {
    if (s.includes('ajax') || s.includes('POST') || s.includes('Year') || s.includes('Fill')) {
      console.log('Script snippet:', s.slice(0, 300));
    }
  }
}

inspectScertHtml();
