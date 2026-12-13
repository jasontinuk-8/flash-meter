# 閃光測光 Flash Meter

A phone-only light meter for screenless cameras (Camp Snap, disposable-style point-and-shoots) that only have **Flash ON / OFF**. Open it in iPhone Safari, snap once with the rear camera, and read whether to flip the flash switch.

Photos stay on the phone. Nothing is uploaded. Readings are not written to storage — only camera profiles are saved in `localStorage`.

## Meter

Exposure value at ISO 100, from the photo’s EXIF:

```
EV100 = log2(N² / t) − log2(ISO / 100)
lux ≈ 2.5 × 2^EV100
```

If shutter, aperture, or ISO is missing but `BrightnessValue` is present, EV₁₀₀ is estimated as `Bv + 5`. If EXIF was stripped, the app says so and falls back to a pixel-brightness warning, including a center-vs-background backlight check.

## Run

```bash
npm install
npm test
npm run dev
npm run build
```

`npm test` covers the EV₁₀₀ formula, lux estimate, flash thresholds, backlight sampling, and EXIF parsing of a synthetic JPEG. Add to Home Screen from Safari for a full-screen meter (`manifest.webmanifest`, touch icon, safe areas).
