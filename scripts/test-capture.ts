import { chromium } from "playwright";

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1600, height: 900 },
    deviceScaleFactor: 2,
    locale: "en-IN",
  });
  const page = await context.newPage();

  console.log("Navigating to https://mpcquestions.com...");
  await page.goto("https://mpcquestions.com", { waitUntil: "networkidle" });
  await page.waitForTimeout(800);

  const bodyFont = await page.evaluate(() => {
    const body = document.body;
    const h1 = document.querySelector("h1");
    const mono = document.querySelector("code, .font-mono, [class*='mono']");
    return {
      bodyFont: window.getComputedStyle(body).fontFamily,
      h1Font: h1 ? window.getComputedStyle(h1).fontFamily : null,
      monoFont: mono ? window.getComputedStyle(mono).fontFamily : null,
    };
  });
  console.log("Computed fonts:", bodyFont);

  // Check nav items
  const navLinks = await page.evaluate(() => {
    return Array.from(document.querySelectorAll("nav a, header a")).map(a => ({
      text: a.textContent?.trim(),
      href: a.getAttribute("href"),
    }));
  });
  console.log("Nav links:", navLinks);

  // Check hero CTA and title
  const titleText = await page.locator("h1").first().textContent();
  console.log("H1 text:", titleText);

  await browser.close();
}

main().catch(console.error);
