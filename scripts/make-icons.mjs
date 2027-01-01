// Draws the app icons with Playwright's browser. Run it only when the design changes.
import { chromium } from '@playwright/test';

const icon = (inset) => `
  <style>body { margin: 0 }</style>
  <svg width="100%" height="100%" viewBox="0 0 100 100">
    <rect width="100" height="100" fill="#f8f5ee"/>
    <g transform="translate(${inset} ${inset}) scale(${(100 - 2 * inset) / 100})">
      <path d="M10 92 L38 92 L24 20 Z" fill="#d6ccb9"/>
      <path d="M62 92 L90 92 L76 20 Z" fill="#d6ccb9"/>
      <circle cx="50" cy="38" r="17" fill="#fffdf8" stroke="#1b1915" stroke-width="3"/>
      <circle cx="50" cy="73" r="17" fill="#1b1915" stroke="#1b1915" stroke-width="3"/>
    </g>
  </svg>`;

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
for (const [name, size, inset] of [
  ['icon-192', 192, 6],
  ['icon-512', 512, 6],
  ['icon-maskable-512', 512, 18],
  ['apple-touch-icon', 180, 8],
]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(icon(inset));
  await page.screenshot({ path: `public/${name}.png` });
}
await browser.close();
