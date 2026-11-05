import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');

async function checkOjee() {
  const urls = [
    'https://ojee.nic.in',
    'https://odishajee.com'
  ];
  for (const u of urls) {
    try {
      const res = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(8000) });
      console.log(u, '=>', res.status);
      const html = await res.text();
      const pdfs = [...html.matchAll(/href=["']([^"']+\.pdf)["']/gi)].map(m => m[1]);
      console.log('PDFs:', pdfs.slice(0, 10));
    } catch (e) {
      console.error(u, e.message);
    }
  }
}

checkOjee();
