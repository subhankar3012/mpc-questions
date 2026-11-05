import dns from 'node:dns';

dns.setDefaultResultOrder('ipv4first');

async function inspectOsscHrefs() {
  const res = await fetch('https://www.ossc.gov.in/', {
    headers: { 'User-Agent': 'Mozilla/5.0' }
  });
  const html = await res.text();
  const links = [...html.matchAll(/href=["']([^"']+)["']/gi)].map(m => m[1]);
  console.log('Sample links from OSSC:', [...new Set(links)].slice(0, 30));
}

inspectOsscHrefs();
