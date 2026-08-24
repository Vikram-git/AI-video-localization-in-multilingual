const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "linkedin-assets");
const RAW = path.join(OUT, "raw-video");
const BASE = "http://127.0.0.1:5173";

fs.mkdirSync(RAW, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch({
    headless: true,
    slowMo: 180
  });
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
    recordVideo: { dir: RAW, size: { width: 1920, height: 1080 } }
  });
  const page = await context.newPage();

  async function pause(ms = 1200) {
    await sleep(ms);
  }

  async function scrollTo(y, steps = 28) {
    await page.evaluate(
      async ({ y, steps }) => {
        const start = window.scrollY;
        const dist = y - start;
        for (let i = 1; i <= steps; i++) {
          window.scrollTo(0, start + (dist * i) / steps);
          await new Promise((r) => setTimeout(r, 32));
        }
      },
      { y, steps }
    );
  }

  // 1) Landing hero + product story
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await pause(2800);
  await page.mouse.move(420, 360);
  await pause(900);
  await page.mouse.move(1280, 420);
  await pause(1200);
  await scrollTo(900);
  await pause(1400);
  await scrollTo(1700);
  await pause(1600);
  await scrollTo(2400);
  await pause(1400);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await pause(1200);

  // 2) Sign in
  await page.getByRole("link", { name: /^sign in$/i }).first().click();
  await page.waitForURL(/\/auth/, { timeout: 15000 });
  await pause(1800);

  await page.getByRole("button", { name: /auto-fill demo/i }).click();
  await page.waitForURL(/\/(dashboard|upload)/, { timeout: 20000 });
  await pause(2200);

  // 3) Jobs dashboard
  if (!page.url().includes("/dashboard")) {
    await page.goto(`${BASE}/dashboard`, { waitUntil: "domcontentloaded" });
  }
  await pause(1600);
  await page.getByRole("button", { name: /^completed$/i }).click();
  await pause(1800);

  const viewLink = page.getByRole("link", { name: /^view$/i }).first();
  if (await viewLink.count()) {
    await viewLink.click();
    await page.waitForURL(/\/jobs\//, { timeout: 15000 });
    await pause(2200);

    const play = page.locator(".vjs-big-play-button, video").first();
    if (await play.count()) {
      await play.click({ force: true }).catch(() => {});
      await pause(7000);
    } else {
      await pause(2500);
    }
    await scrollTo(520, 18);
    await pause(1600);
  }

  // 4) Upload / localize
  await page.goto(`${BASE}/upload`, { waitUntil: "domcontentloaded" });
  await pause(2200);
  await page.mouse.move(760, 430);
  await pause(900);

  // 5) Live call lobby
  await page.goto(`${BASE}/call`, { waitUntil: "domcontentloaded" });
  await pause(2400);

  await context.close();
  await browser.close();

  const files = fs.readdirSync(RAW).filter((f) => f.endsWith(".webm"));
  if (!files.length) throw new Error("Playwright did not write a video file");
  const src = path.join(RAW, files[0]);
  const dest = path.join(OUT, "voice-versa-linkedin-demo.webm");
  fs.copyFileSync(src, dest);
  console.log("WEBM=" + dest);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
