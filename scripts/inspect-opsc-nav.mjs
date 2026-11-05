import dns from 'node:dns';

dns.setDefaultResultOrder('ipv4first');

async function inspectOpscNav() {
  const res = await fetch('https://www.opsc.gov.in', {
    headers: { 'User-Agent': 'Mozilla/5.0' }
  });
  const html = await res.text();
  const allHrefs = [...html.matchAll(/href=["']([^"']+)["']/gi)].map(m => m[1]);
  const internal = allHrefs.filter(h => h.includes('View_Content') || h.includes('.aspx') || h.includes('Pages/'));
  console.log('Internal links on OPSC:', [...new Set(internal)]);
}

inspectOpscNav();
