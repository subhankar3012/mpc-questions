import dns from 'node:dns';
import https from 'node:https';

dns.setDefaultResultOrder('ipv4first');

const agent = new https.Agent({
  rejectUnauthorized: false
});

const sites = [
  'https://www.opsc.gov.in',
  'https://www.osssc.gov.in',
  'https://www.ossc.gov.in',
  'https://scert.samsodisha.gov.in',
  'https://pg.samsodisha.gov.in'
];

async function checkGovSites() {
  for (const s of sites) {
    try {
      const res = await fetch(s, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        },
        signal: AbortSignal.timeout(8000)
      });
      console.log(`[${res.status}] ${s}`);
    } catch (e) {
      console.log(`[ERR] ${s}: ${e.message}`);
    }
  }
}

checkGovSites();
