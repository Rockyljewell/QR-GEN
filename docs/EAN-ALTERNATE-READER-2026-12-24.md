# EAN-13 alternate-reader comparison (2026-12-24)

Contributor: [Kamil Krzywanski (@kamilkrzywanski)](https://github.com/kamilkrzywanski), author of Barleader, reported the comparison and explained the original-pixel scanline conflict-checking approach in [issue #32](https://github.com/Rockyljewell/QR-GEN/issues/32#issuecomment-8038840223). Thanks for the useful evidence. Barleader is Apache-2.0 licensed; this experiment uses its published package rather than importing or modifying its source.

## Reproduce

This is an isolated diagnostic, not a production dependency or SDK behavior change. In a disposable checkout install the locked QRGen dependencies, build, then install the alternate reader without changing the manifest or lockfile:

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

## Next gate

A fail-closed two-reader cross-check suppresses the two observed wrong-bearing outcomes but also rejects the correct candidate in both; it is not correct recovery. Keep issue #32 open. Do not replace the production reader or alter defaults based on these pictures. Replay a broader frozen corpus with label truth, negative and multi-label controls; assess correct, missed, and wrong payloads, then measure actual worker and physical phone latency and offline loading. An underlying scanline-conflict policy must demonstrate physical symbol separation and preserve legitimate multi-symbol results.
