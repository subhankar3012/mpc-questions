import dns from 'node:dns';

dns.setDefaultResultOrder('ipv4first');

async function checkSnippet() {
  const url = 'https://www.opsc.gov.in/Public/Pages/View_Content.aspx?id=p/5qRxj7CZtpXYhZHF7BXQ==';
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0'
    }
  });
  const html = await res.text();
  const idx = html.indexOf('Previous Question Papers');
  console.log('Snippet around Previous Question Papers:\n', html.substring(idx - 200, idx + 400));
}

checkSnippet();
