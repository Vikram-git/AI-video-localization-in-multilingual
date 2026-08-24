const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const OUT = path.join(__dirname, "..", "linkedin-assets");
fs.mkdirSync(OUT, { recursive: true });

const BASE = "http://127.0.0.1:5173";

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2
  });

  async function shot(name, waitMs = 2000) {
    await page.waitForTimeout(waitMs);
    const file = path.join(OUT, name);
    await page.screenshot({ path: file, fullPage: false });
    console.log("wrote", file);
  }

  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await shot("01-landing-hero.png", 3500);

  await page.goto(`${BASE}/auth`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await shot("02-sign-in.png", 1800);

  const demoBtn = page.getByRole("button", { name: /auto-fill demo/i });
  if (await demoBtn.count()) {
    await demoBtn.first().click();
  } else {
    await page.fill('input[type="email"]', "demo@voxshift.app");
    await page.fill('input[type="password"]', "demo1234");
    await page.locator("form").getByRole("button", { name: /sign in/i }).click();
  }
  await page.waitForURL(/\/(dashboard|upload)/, { timeout: 20000 }).catch(() => {});
  await shot("04-dashboard.png", 2200);

  await page.goto(`${BASE}/upload`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await shot("03-localize-upload.png", 2000);

  await page.goto(`${BASE}/call`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await shot("05-live-call.png", 2000);

  await browser.close();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
