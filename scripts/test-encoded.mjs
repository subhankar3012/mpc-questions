import dns from 'node:dns';

dns.setDefaultResultOrder('ipv4first');

async function testEncoded() {
  const encId = encodeURIComponent('p/5qRxj7CZtpXYhZHF7BXQ==');
  const urls = [
    `https://www.opsc.gov.in/Public/Pages/View_Content.aspx?id=${encId}`,
    `https://www.opsc.gov.in/Pages/View_Content.aspx?id=${encId}`
  ];
  for (const u of urls) {
    const res = await fetch(u, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Referer': 'https://www.opsc.gov.in/'
      }
    });
    console.log(u, 'Status:', res.status, 'Final URL:', res.url);
    const html = await res.text();
    console.log('Len:', html.length);
    const pdfs = [...html.matchAll(/href=["']([^"']+\.pdf)["']/gi)].map(m => m[1]);
    console.log('PDFs:', pdfs.length);
  }
}

testEncoded();
