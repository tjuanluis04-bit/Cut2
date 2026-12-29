import { chromium } from "playwright";

const browser = await chromium.launch({ args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const jobs = [
  ["file:///workspace/.grok/og-card.html", 1200, 630, "/workspace/.grok/og-raw.png"],
  ["file:///workspace/.grok/x-banner.html", 1200, 264, "/workspace/.grok/x-banner-raw.png"],
];
for (const [url, width, height, out] of jobs) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  const boxes = await page.evaluate(() => {
    const textBox = (el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const b = range.getBoundingClientRect();
      return {
        x: Math.round(b.x),
        y: Math.round(b.y),
        r: Math.round(b.right),
        b: Math.round(b.bottom),
        w: Math.round(b.width),
        h: Math.round(b.height),
      };
    };
    return {
      ink: textBox(document.querySelector(".ink")),
      ghost: textBox(document.querySelector(".ghost")),
      tag: textBox(document.querySelector(".tag")),
    };
  });
  console.log(out, JSON.stringify(boxes));
  await page.screenshot({ path: out, type: "png" });
  await page.close();
}
await browser.close();
