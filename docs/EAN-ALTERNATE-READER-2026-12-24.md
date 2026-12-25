# EAN-13 alternate-reader comparison (2026-12-24)

Contributor: [Kamil Krzywanski (@kamilkrzywanski)](https://github.com/kamilkrzywanski), author of Barleader, reported the comparison and explained the original-pixel scanline conflict-checking approach in [issue #32](https://github.com/Rockyljewell/QR-GEN/issues/32#issuecomment-8038840223). Thanks for the useful evidence. Barleader is Apache-2.0 licensed; this experiment uses its published package rather than importing or modifying its source.

## Reproduce

This is an opt-in diagnostic and a separate experimental SDK helper; no production dependency or default SDK behavior changes. In a disposable checkout install the locked QRGen dependencies, build, then install the alternate reader without changing the manifest or lockfile:

```sh
npm ci
npm run build:sdk
npm install --no-save --package-lock=false --ignore-scripts barleader-wasm@0.6.1
node --test scripts/compare-ean-readers.test.mjs
```

Retrieve the two exact, historically recorded PNGs from QR-GEN commit `fc54ac2d60f237651985df9a9bef684c02dd1dc2`: `docs/ean-browser-diagnostic-2026-10-11/fixtures/ean13-2-07-full.png` and `docs/ean13-repro/ean13-2-07-original-PNG.png`. The third PNG is upstream ZXing's `core/src/test/resources/blackbox/ean13-1/35.png` at commit `5bdcab8035f6d26107cfad32d1aa2a85455efbc5`. The exact derived 35 raster remains unavailable here.

```sh
node scripts/compare-ean-readers.mjs frame07.png original07.png original35.png
```

The runner prints the raw payload sets, image dimensions and SHA-256 for reproduction, and a conservative single-label consensus result. It reads local PNGs only; the policy never guesses a replacement value. Do not use it to reconcile a multi-label image.

## Observed (Node 24.24.0, QR-GEN public Node scanImage 3.1.6, Barleader WASM 0.6.1)

| Input | SHA-256 | QR-GEN hard max1 | QR-GEN hard max255 | Barleader (each of three profiles) | Single-label consensus |
| --- | --- | --- | --- | --- | --- |
| Actual Chromium 07 | 63783fca63db9e02e42cd905cae39630fd68acdcdb5ba7bb265e5f5a076e7399 | 0798884816632 (wrong) | 0798884816632 (wrong) | 9780804816632 (correct) | rejected |
| Original 07 | 449dc5aeddd91d7223ea63e0ff0380c9ae115771fe13827917895f9e56b30e00 | 9780804816632 | 9780804816632 | 9780804816632 | 9780804816632 |
| Original 35 | 7af8136324f36808b4a6646edd423a4d17a7b7ef19dec8b65950a1bebc57205d | 5030159003930 | 7034759003930 (wrong), 5030159003930 | 5030159003930 (correct) | rejected |

All three Barleader profiles (defaults, EAN-only, aggressive EAN-only with findAll) produced correct results on these inputs. The SDK build and three policy-unit tests passed. The original 35 test is not the same as its locally retained derived raster. These are not independent held-out labels, and there is no error-rate or live-camera performance claim. Since both readers inherit ZXing techniques, agreement is not independent ground truth.

## Additional corpus replay

A bounded follow-up used the available pinned original source PNGs from `ean13-1` (10, 12–15, 18–26, 28–30; 17 images) and `ean13-2` (01–10; 10 images). Each SHA-256 and expected label matched the prior frozen `docs/ean-uniform-policy-study-2026-10-11/photo-manifest.json.gz` at commit `fc54ac2d60f237651985df9a9bef684c02dd1dc2`. This includes the original 07 positive control and repeated physical labels. Some URLs in the original attempted 01–30 slice were missing; only the exact retrieved, manifest-matched PNGs are counted.

| Profile | Exact | Empty | Other |
| --- | ---: | ---: | ---: |
| QR-GEN max1 | 24 | 3 | 0 |
| QR-GEN max255 | 24 | 3 | 0 |
| Barleader defaults | 26 | 1 | 0 |
| Barleader EAN-only | 26 | 1 | 0 |
| Barleader aggressive EAN-only findAll | 27 | 0 | 0 |
| Conservative consensus | 24 | 3 | 0 |

Additional recovery: on `ean13-2/01` and `02`, both QR-GEN profiles are empty and all Barleader profiles return the target. On `ean13-2/10` QR-GEN, Barleader defaults and Barleader EAN-only are empty, while Barleader aggressive returns the target. The consensus policy deliberately does not recover these misses. This sample was not held out from Barleader development and does not establish population accuracy.

## Experimental public SDK helper

`scanVerifiedEan13Image(encoded, verifier)` is separate from the ordinary `scanImage` entry. It takes immutable-in-practice encoded bytes (copies the input), scans at both acquisition budgets, rejects if the primary results are not single and identical, and calls a user-supplied independent verifier only for a surviving candidate. The application installs/configures any alternate reader itself; QR-GEN does not bundle, load or call that dependency unless the caller supplies it. The return is the original primary Barcode (including coordinates and bytes) or null. Verifier failures propagate, so infrastructure failure is not silently reported as a miss.

Example for local PNG files using the optional Barleader verifier:

```js
import { scanVerifiedEan13Image } from 'qrgen-sdk/node';
import { PNG } from 'pngjs';
import { read } from 'barleader-wasm';

const hit = await scanVerifiedEan13Image(encodedPng, async bytes => {
  const png = PNG.sync.read(Buffer.from(bytes));
  const results = await read({ data: png.data, width: png.width, height: png.height }, {
    formats: ['EAN_13'], findAll: true,
  });
  return results.map(result => result.text);
});
```

Actual built Node API check: exact Chromium 07 returned null (the verifier disagreed); original 07 returned 9780804816632; original 35 returned null before calling the alternate because the primary result budget exposed ambiguity. The generated-label API tests cover acceptance, mismatch, miss, multiplicity, unchanged ordinary scanning, caller-buffer protection, and propagating verifier errors. No worker or native-phone changes and no camera performance claim. This is a false-result suppression option, not a decoding fix.

## Next gate

A fail-closed two-reader cross-check suppresses the two observed wrong-bearing outcomes but also rejects the correct candidate in both; it is not correct recovery. Keep issue #32 open. Do not replace the production reader or alter defaults based on these pictures. Replay a broader frozen corpus with label truth, negative and multi-label controls; assess correct, missed, and wrong payloads, then measure actual worker and physical phone latency and offline loading. An underlying scanline-conflict policy must demonstrate physical symbol separation and preserve legitimate multi-symbol results.
