import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');

async function checkSamsYears() {
  const years = [2024, 2023, 2022, 2021, 2020];
  for (const yr of years) {
    try {
      const res = await fetch("https://pg.samsodisha.gov.in/PrevYrQuestionPaper.aspx/FillAllNotice", {
        method: "POST",
        headers: {
          "Content-Type": "application/json; charset=UTF-8",
          "Referer": "https://pg.samsodisha.gov.in/PrevYrQuestionPaper.aspx",
          "User-Agent": "Mozilla/5.0"
        },
        body: JSON.stringify({ YearId: String(yr) })
      });
      const data = await res.json();
      const list = JSON.parse(data.d);
      console.log(`Year ${yr}: ${list.length} subjects available`);
      if (list.length > 0) {
        console.log(`Sample subjects for ${yr}:`, list.slice(0, 5).map(x => x.Subject_Name || x.vch_Subject_Name));
      }
    } catch (e) {
      console.log(`Year ${yr} err:`, e.message);
    }
  }
}

checkSamsYears();
