import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');

async function testAllSams() {
  const years = [2024, 2023, 2022, 2021, 2020];
  for (const yr of years) {
    try {
      const res = await fetch("https://pg.samsodisha.gov.in/PrevYrQuestionPaper.aspx/FillAllNotice", {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({ Year: String(yr) })
      });
      const data = await res.json();
      const list = data.d || [];
      console.log(`Year ${yr}: ${list.length} records found in SAMS portal`);
      if (list.length > 0) {
        console.log(`  Sample 5:`, list.slice(0, 5).map(x => `${x.vch_News_Headline} (${x.vch_Document_Name})`));
      }
    } catch (e) {
      console.error(yr, e.message);
    }
  }
}

testAllSams();
