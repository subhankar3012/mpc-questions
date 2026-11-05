import dns from 'node:dns';

dns.setDefaultResultOrder('ipv4first');

async function testWithSession() {
  const initRes = await fetch('https://www.opsc.gov.in/Public/OPSC/Default.aspx', {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
    }
  });
  const cookies = initRes.headers.get('set-cookie');
  console.log('Init status:', initRes.status, 'Cookies:', cookies);

  const encId = encodeURIComponent('p/5qRxj7CZtpXYhZHF7BXQ==');
  const targetUrl = `https://www.opsc.gov.in/Public/OPSC/Pages/View_Content.aspx?id=${encId}`;
  const res = await fetch(targetUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Cookie': cookies || '',
      'Referer': 'https://www.opsc.gov.in/Public/OPSC/Default.aspx'
    }
  });
  console.log('Target status:', res.status, 'Final URL:', res.url);
  const html = await res.text();
  console.log('Len:', html.length);
  const pdfs = [...html.matchAll(/href=["']([^"']+\.pdf)["']/gi)].map(m => m[1]);
  console.log('PDFs:', pdfs.length);
  if (pdfs.length > 0) {
    console.log('Sample PDFs:', pdfs.slice(0, 5));
  }
}

testWithSession();
