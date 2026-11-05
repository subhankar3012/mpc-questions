import dns from 'node:dns';

dns.setDefaultResultOrder('ipv4first');

async function inspectOpsc() {
  try {
    const res = await fetch('https://www.opsc.gov.in', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    const html = await res.text();
    console.log('OPSC homepage length:', html.length);
    // Find all links related to questions or previous papers
    const links = [...html.matchAll(/href=["']([^"']*(?:question|paper|previous|archive)[^"']*)["']/gi)].map(m => m[1]);
    console.log('OPSC question links:', [...new Set(links)]);
  } catch (e) {
    console.error('OPSC err:', e.message);
  }
}

inspectOpsc();
