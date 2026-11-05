import { chromium } from "playwright";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ElementRect {
  name: string;
  page: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

async function capture() {
  const outDirs = [
    path.resolve(__dirname, "../public/capture"),
    path.resolve(__dirname, "../../public/capture"),
  ];
  for (const dir of outDirs) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const brandDirs = [
    path.resolve(__dirname, "../public/brand"),
    path.resolve(__dirname, "../../public/brand"),
  ];
  for (const dir of brandDirs) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const elements: ElementRect[] = [];

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1600, height: 900 },
    deviceScaleFactor: 2,
    locale: "en-IN",
  });
  const page = await context.newPage();

  // Mock notice modal and accept cookies
  await page.route("**/rest/v1/notices*", route => route.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await page.addInitScript(() => {
    localStorage.setItem("mpc_cookie_consent", JSON.stringify({ necessary: true, analytics: true, functional: true, timestamp: Date.now() }));
  });

  async function saveScreenshot(name: string, fullPage = false) {
    for (const dir of outDirs) {
      await page.screenshot({
        path: path.join(dir, `${name}.png`),
        fullPage,
      });
    }
    console.log(`Saved ${name}.png (fullPage: ${fullPage})`);
  }

  async function recordElement(name: string, pageName: string, locator: any) {
    try {
      const box = await locator.boundingBox();
      if (box) {
        elements.push({
          name,
          page: pageName,
          x: Math.round(box.x),
          y: Math.round(box.y),
          width: Math.round(box.width),
          height: Math.round(box.height),
        });
        console.log(`Recorded element [${name}]:`, box);
      } else {
        console.warn(`Element [${name}] had no bounding box`);
      }
    } catch (e) {
      console.error(`Failed to record element [${name}]:`, e);
    }
  }

  // ==========================================
  // 1. HOME PAGE
  // ==========================================
  console.log("Navigating to https://mpcquestions.com...");
  await page.goto("https://mpcquestions.com", { waitUntil: "networkidle" });
  await page.waitForTimeout(800);

  // Extract logo
  try {
    const logoEl = page.locator("header a[href='/'] img, header a[href='/'] svg").first();
    if (await logoEl.count() > 0) {
      for (const bDir of brandDirs) {
        await logoEl.screenshot({ path: path.join(bDir, "logo.png"), omitBackground: true });
      }
      console.log("Saved brand logo to public/brand/logo.png");
    }
  } catch (e) {
    console.warn("Could not screenshot header logo directly:", e);
  }

  // Elements on Home
  await recordElement("nav_courses", "home", page.locator("header nav a[href='/courses'], header a[href='/courses']").first());
  await recordElement("hero_title", "home", page.locator("h1").first());
  await recordElement("hero_cta_explore", "home", page.locator("a[href='/questions']").filter({ hasText: /Browse Archive|Explore/i }).or(page.locator("a[href='/questions']")).first());
  
  const searchPanel = page.locator("text='Search Question Papers'").locator("..").locator("..");
  if (await searchPanel.count() > 0) {
    await recordElement("search_panel", "home", searchPanel.first());
  }

  const ugCard = page.locator("text=/Undergraduate/i").first();
  if (await ugCard.count() > 0) {
    await recordElement("archive_cards", "home", ugCard.locator("..").locator(".."));
  }

  await saveScreenshot("c01_home", false);
  await saveScreenshot("c02_home_full", true);

  // ==========================================
  // 2. COURSES PAGE
  // ==========================================
  console.log("Navigating to https://mpcquestions.com/courses...");
  await page.goto("https://mpcquestions.com/courses", { waitUntil: "networkidle" });
  await page.waitForTimeout(800);

  await saveScreenshot("c03_courses", false);
  await saveScreenshot("c04_courses_full", true);

  // Find MCA Card
  const mcaCard = page.locator("h3:has-text('MCA')").locator("..").first();
  await mcaCard.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await recordElement("card_mca", "courses", mcaCard);

  const sem2Chip = mcaCard.locator("a, button").filter({ hasText: /^Sem 2$/i }).first();
  if (await sem2Chip.count() > 0) {
    await recordElement("chip_mca_sem2", "courses", sem2Chip);
  }

  await mcaCard.hover();
  await page.waitForTimeout(300);
  await saveScreenshot("c05_courses_mca_hover", false);

  // ==========================================
  // 3. QUESTION BANK PAGE
  // ==========================================
  console.log("Navigating to https://mpcquestions.com/questions...");
  await page.goto("https://mpcquestions.com/questions", { waitUntil: "networkidle" });
  await page.waitForTimeout(800);

  await saveScreenshot("c06_qbank", false);

  const counterPill = page.locator("text=/.*PAPERS CATALOGUED.*/i").first();
  await recordElement("counter_pill", "qbank", counterPill);

  const courseBtn = page.locator("button").filter({ hasText: /Course/i }).first();
  await recordElement("select_course", "qbank", courseBtn);

  const semBtn = page.locator("button").filter({ hasText: /Semester/i }).first();
  await recordElement("select_semester", "qbank", semBtn);

  const applyBtn = page.locator("button:has-text('Apply Filters')").first();
  await recordElement("btn_apply_filters", "qbank", applyBtn);

  // Open Semester control
  console.log("Opening semester dropdown...");
  await semBtn.click();
  await page.waitForTimeout(400);
  await saveScreenshot("c07_qbank_semester_open", false);

  // Select Semester 2
  console.log("Selecting Semester 2...");
  const sem2Option = page.locator("li[role='option']:has-text('Semester 2')").first();
  await sem2Option.click();
  await page.waitForTimeout(300);

  // Click Apply Filters
  console.log("Clicking Apply Filters...");
  await applyBtn.click();
  await page.waitForTimeout(800);

  await saveScreenshot("c08_qbank_filtered", false);
  await saveScreenshot("c08b_qbank_filtered_full", true);

  // Record first row and its items
  const firstRow = page.locator("a[href*='/questions/']").first();
  await recordElement("first_row", "qbank", firstRow);

  const viewBtn = firstRow.locator("text='VIEW'").or(firstRow.locator("span, button")).filter({ hasText: /VIEW/i }).first();
  await recordElement("first_row_view_button", "qbank", (await viewBtn.count() > 0) ? viewBtn : firstRow);

  const metaText = firstRow.locator("text=/MCA.*Semester/i").or(firstRow.locator("span, p, div").filter({ hasText: /Semester 2/i })).first();
  await recordElement("paper_meta", "qbank", (await metaText.count() > 0) ? metaText : firstRow);

  // Hover over VIEW button / first row
  await ((await viewBtn.count() > 0) ? viewBtn : firstRow).hover();
  await page.waitForTimeout(300);
  await saveScreenshot("c09_row_hover", false);

  // ==========================================
  // 4. PAPER VIEWER PAGE
  // ==========================================
  console.log("Navigating to paper viewer page...");
  await firstRow.click();
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1200);

  await saveScreenshot("c10_viewer_p1", false);
  await saveScreenshot("c11_viewer_full", true);

  // Write elements.json
  const elementsJson = JSON.stringify(elements, null, 2);
  for (const dir of outDirs) {
    fs.writeFileSync(path.join(dir, "elements.json"), elementsJson, "utf-8");
  }
  console.log(`Saved elements.json with ${elements.length} elements to:`, outDirs);

  await browser.close();
  console.log("All real captures completed successfully!");
}

capture().catch(err => {
  console.error("Capture script error:", err);
  process.exit(1);
});
