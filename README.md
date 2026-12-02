# monfloér

A multilingual studio and jewellery catalogue, built as a static Vercel site. The brand book in `docs/Monfloer-Brand-Book.pdf` documents the visual research, wordmark, typography, palette and photographic direction.

## Local preview

Run `python -m http.server 4173 --directory public` from the repository root and visit http://localhost:4173.

## Catalogue and studio

The white site background carries animated silver along porcelain fractures. The footer motion switch remembers the visitor’s preference. The studio assistant answers common questions using the published catalogue and delivery information.

The single catalogue at /catalogue/ includes 46 distinct designs. All source photographs, regional prices and availability notes are retained. The original 85 regional listing URLs redirect to their corresponding products. Visitors can filter jewellery and candles by category and hide sold-out designs.

The About Us page at /about/ links the maker’s first-person notes on VK and the three official studio profiles. Primary catalogue sources are https://monfloer.tilda.ws/ and https://monfloer.tilda.ws/monfloereu.

## Languages

The selector offers the ten leading languages by total speakers in Ethnologue’s 2026 ranking, along with Greek and the studio’s original catalogue language, Russian. Translation dictionaries ship with the site. Arabic and Urdu use right-to-left layouts. A shared link can open the Greek storefront with `?lang=el`. A choice made in the selector is remembered on the visitor’s device.

## Maintenance

- `public/` is the deployable directory. No build command, environment variables or external translation service are required at runtime.
- `content/markets.json` holds both market inventories and image references.
- `scripts/build_catalogues.py` regenerates the unified catalogue, About Us and individual product pages using Python and Beautiful Soup. The landing page supplies the shared header and footer.
- `public/catalogue.js` powers the featured selection. Local translation dictionaries are in `public/locales/`.
- Vercel deploys from the connected GitHub repository’s main branch.
