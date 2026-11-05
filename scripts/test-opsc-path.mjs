import dns from 'node:dns';

dns.setDefaultResultOrder('ipv4first');

async function testCorrectPath() {
  const url = 'https://www.opsc.gov.in/Pages/View_Content.aspx?id=p/5qRxj7CZtpXYhZHF7BXQ==';
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0'
    }
  });
  console.log('Status:', res.status);
  const html = await res.text();
  console.log('Len:', html.length);
  // look for pdf or table
  const pdfs = [...html.matchAll(/href=["']([^"']+\.pdf)["']/gi)].map(m => m[1]);
  console.log('PDFs count:', pdfs.length);
  console.log('Sample PDFs:', pdfs.slice(0, 15));
}

testCorrectPath();
