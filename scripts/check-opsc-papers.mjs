import dns from 'node:dns';

dns.setDefaultResultOrder('ipv4first');

async function checkOpscPreviousPapers() {
  const url = 'https://www.opsc.gov.in/Public/Pages/View_Content.aspx?id=p/5qRxj7CZtpXYhZHF7BXQ==';
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Referer': 'https://www.opsc.gov.in/'
    }
  });
  console.log('Status:', res.status);
  const html = await res.text();
  console.log('HTML length:', html.length);
  // find tables or links
  const links = [...html.matchAll(/href=["']([^"']+)["']/gi)].map(m => m[1]);
  console.log('Links:', links.filter(l => !l.startsWith('#') && !l.startsWith('javascript:')));
  
  // also look for any text containing "Civil Services" or "OCS" or "OAS"
  const matches = [...html.matchAll(/>([^<]*(?:Civil|OCS|OAS|Question|Paper)[^<]*)</gi)].map(m => m[1].trim()).filter(Boolean);
  console.log('Text matches:', [...new Set(matches)].slice(0, 20));
}

checkOpscPreviousPapers();
