<div align="center">

<a href="https://ayzonsmoke.github.io/blurit/"><img src="./logo.svg" width="60" alt="BlurIt"></a>

# BlurIt

Cover private details in screenshots and export a flattened PNG.

**[Open BlurIt ↗](https://ayzonsmoke.github.io/blurit/)**　 • 　[Download ZIP](https://github.com/ayzonsmoke/blurit/archive/refs/heads/main.zip)　 • 　[Report an issue](https://github.com/ayzonsmoke/blurit/issues/new)

[![Open the live BlurIt editor](./preview.png)](https://ayzonsmoke.github.io/blurit/)

<a href="https://ayzonsmoke.github.io/blurit/#scan"><img src="./scan.svg" width="32%" alt="Try a clean sample"></a>
<a href="https://ayzonsmoke.github.io/blurit/#pixel"><img src="./pixel.svg" width="32%" alt="Try pixelation"></a>
<a href="https://ayzonsmoke.github.io/blurit/#blur"><img src="./blur.svg" width="32%" alt="Try blur"></a>

</div>

## How to use it

1. Open, drop or paste a PNG, JPEG or WebP. Drag to create a mask.
2. Choose **Solid** for information you need to hide. Use **Scan image** to add solid masks over likely email and phone lines. Review every region manually.
3. Zoom in for detail. Switch on **Pan** to move around the enlarged image. Undo, redo or remove a specific mask, then save or copy the flattened PNG.

### What to check

The scanner uses English OCR and pattern matching. It can miss text, cover extra words or mistake other numbers for a phone number. It does not detect every name, face, barcode or account number. Blur and pixelation are visual effects. Use opaque Solid boxes over the entire sensitive area, then check the exported image.

### Privacy and limits

Image processing runs in the tab. Tesseract.js, WebAssembly and English data are served by this site on demand. Files can be up to 30 MB, 20 megapixels and 12,000 pixels per side. Scan uses a working copy up to 2,600 pixels per side. Export retains the original pixel dimensions. Browser support for blur and copying images varies.

## Run locally

Extract the ZIP, open a terminal in the project folder and run **python -m http.server 8080 --bind 127.0.0.1**. Visit [localhost:8080](http://localhost:8080/). There is no build step. The app stores only the theme preference in local storage.

## More browser tools

[Repo2Prompt](https://ayzonsmoke.github.io/repo2prompt/) · [LocalDrop](https://ayzonsmoke.github.io/localdrop/)

Third-party notices are in [NOTICE.txt](./NOTICE.txt).
