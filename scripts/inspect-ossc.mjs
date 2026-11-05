import dns from 'node:dns';

dns.setDefaultResultOrder('ipv4first');

async function inspectOsscGmbH() {
  try {
    const res = await fetch('https://www.ossc.gov.in/', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    console.log('OSSC status:', res.status);
    const html = await res.text();
    console.log('HTML len:', html.length);
    const links = [...html.matchAll(/href=["']([^"']+)["']/gi)].map(m => m[1]);
    const matched = links.filter(l => /question|candidate|corner|archive|previous|cgl/i.test(l));
    console.log('Matched links on OSSC:', [...new Set(matched)]);
  } catch (e) {
    console.error('OSSC Err:', e.message);
  }
}

inspectOsscGmbH();
