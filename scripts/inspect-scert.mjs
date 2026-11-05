import dns from 'node:dns';

dns.setDefaultResultOrder('ipv4first');

async function inspectScert() {
  try {
    const res = await fetch('https://scert.samsodisha.gov.in/', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    console.log('SCERT SAMS Status:', res.status);
    const html = await res.text();
    console.log('HTML len:', html.length);
    const links = [...html.matchAll(/href=["']([^"']+)["']/gi)].map(m => m[1]);
    const matched = links.filter(l => /question|paper|bed|notice|download|prev/i.test(l));
    console.log('Matched links count:', matched.length);
    console.log('Sample matched links:', [...new Set(matched)].slice(0, 20));
  } catch (e) {
    console.error('Err:', e.message);
  }
}

inspectScert();
