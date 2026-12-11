# Rebuilding the logo kit
Scripts that produced `brand/Hare-and-Grouse-Logo-Kit` from `assets/img/logo-original.png`.

1. `python3 trace.py assets/img/logo-original.png <trace dir>` traces the monogram and wordmark into vectors (needs `potrace`).
2. `python3 build_svgs.py <trace dir> <svg dir>` composes the Primary, Horizontal, Monogram and Wordmark versions in Gold, Green, White and Black.
3. `node render.js <svg dir> <kit dir>` exports the PDFs, PNGs, JPGs, social images and favicons (needs Playwright).
4. `node guide.js <svg dir> <kit dir>/Hare-and-Grouse-Brand-Guide.pdf` builds the brand guide.

`busy.jpg` is the sample photo used on the guide's "don't" page.
