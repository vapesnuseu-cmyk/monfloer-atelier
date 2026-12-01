# monfloér

A multilingual studio and jewellery catalogue, built as a static Vercel site. The brand book in `docs/Monfloer-Brand-Book.pdf` documents the visual research, wordmark, typography, palette and photographic direction.

## Local preview

Run `python -m http.server 4173 --directory public` from the repository root and visit http://localhost:4173.

## Catalogues

The landing page features two generated silver material studies and selected pieces. Product photographs come from the studio. The international catalogue at `/monfloereu/` has 39 entries. The domestic catalogue at `/russia/` has 46, including candles, scent notes, archived jewellery, regional prices and delivery information. Each entry has a direct URL. The studio confirms current availability and postage by direct message.

The two original public pages are https://monfloer.tilda.ws/ and https://monfloer.tilda.ws/monfloereu. The source sitemap is https://monfloer.tilda.ws/sitemap.xml. Both listings of archive ring No. 3 are preserved as separate pages because the international source lists the name twice. Ring measurements on the seven international product descriptions that specify both numbers are presented as inner diameter and circumference.

## Languages

The selector offers the ten leading languages by total speakers in Ethnologue’s 2026 ranking, plus Russian, the studio’s original catalogue language. Translation dictionaries ship with the site. Arabic and Urdu use right-to-left layouts. A shared link can specify a language with `?lang=fr`. A choice made in the selector is remembered on the visitor’s device.

## Maintenance

- `public/` is the deployable directory. No build command, environment variables or external translation service are required at runtime.
- `content/markets.json` holds both market inventories and image references.
- `scripts/build_catalogues.py` regenerates the regional and individual product pages using Python and Beautiful Soup. The landing page supplies the shared header and footer.
- `public/catalogue.js` powers the featured selection. Local translation dictionaries are in `public/locales/`.
- Vercel deploys from the connected GitHub repository’s main branch.
