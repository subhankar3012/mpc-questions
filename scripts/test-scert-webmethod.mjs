import dns from 'node:dns';

dns.setDefaultResultOrder('ipv4first');

async function testScertWebMethod() {
  try {
    const res = await fetch('https://scert.samsodisha.gov.in/PrevYrQuestionPaper.aspx/FillAllNotice', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'User-Agent': 'Mozilla/5.0',
        'Referer': 'https://scert.samsodisha.gov.in/PrevYrQuestionPaper.aspx'
      },
      body: JSON.stringify({ YearId: '2023' })
    });
    console.log('Status:', res.status);
    const data = await res.json();
    console.log('Response data:', data);
  } catch (e) {
    console.error('Err:', e.message);
  }
}

testScertWebMethod();
