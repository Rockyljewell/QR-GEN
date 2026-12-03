// Renders public/og.png (1200×630) in the house style. Run after changing the brand:
//   node scripts/make-og.mjs
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { generate } from "qrgen-sdk/node";

const site = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const font = (file) => `data:font/woff2;base64,${readFileSync(resolve(site, "public/fonts", file)).toString("base64")}`;
const { svg } = await generate("https://rockyljewell.github.io/QR-GEN/", { symbology: "qr", scale: 1, margin: false, foreground: "#101110", background: "transparent" });

const html = `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Archivo; src: url(${font("archivo-latin-wdth-normal.woff2")}) format("woff2"); font-weight: 100 900; font-stretch: 62% 125%; }
@font-face { font-family: "IBM Plex Mono"; src: url(${font("ibm-plex-mono-latin-500-normal.woff2")}) format("woff2"); font-weight: 500; }
* { box-sizing: border-box; margin: 0; }
body { width: 1200px; height: 630px; overflow: hidden; background: #f6f5f1; color: #101110; display: grid; grid-template-columns: 440px 1fr; gap: 72px; padding: 0 80px; align-items: center; }
.frame { position: relative; width: 440px; height: 440px; display: grid; place-items: center; --c: #101110;
  background: linear-gradient(var(--c) 0 0) left top / 44px 2px no-repeat, linear-gradient(var(--c) 0 0) left top / 2px 44px no-repeat,
    linear-gradient(var(--c) 0 0) right top / 44px 2px no-repeat, linear-gradient(var(--c) 0 0) right top / 2px 44px no-repeat,
    linear-gradient(var(--c) 0 0) left bottom / 44px 2px no-repeat, linear-gradient(var(--c) 0 0) left bottom / 2px 44px no-repeat,
    linear-gradient(var(--c) 0 0) right bottom / 44px 2px no-repeat, linear-gradient(var(--c) 0 0) right bottom / 2px 44px no-repeat; }
.frame svg { width: 300px; height: 300px; }
.line { position: absolute; left: 28px; right: 28px; top: 58%; height: 4px; background: #d4311c; }
.k { font: 500 21px/1.4 "IBM Plex Mono"; letter-spacing: .08em; text-transform: uppercase; }
h1 { font: 800 96px/.88 Archivo; font-stretch: 62%; text-transform: uppercase; margin: 20px 0 26px; }
p { font: 400 28px/1.3 Archivo; max-width: 17em; }
</style>
<div class="frame">${svg.replace(/ width="[\d.]+" height="[\d.]+"/, "")}<div class="line"></div></div>
<div><div class="k">QRGen</div><h1>Open-source barcode, QR and ID scanning.</h1><p>A free SDK for the web, iOS, Android and servers. It decodes on the device.</p></div>`;

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: resolve(site, "public/og.png") });
await browser.close();
console.log("wrote public/og.png");
