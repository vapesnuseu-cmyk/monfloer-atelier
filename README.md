# monfloér

A static, English-language silver jewellery catalogue for monfloér. The campaign uses two generated material studies. The catalogue uses the studio’s photographs, piece names and euro prices from its international Tilda site. Enquiries go directly to the studio on Instagram or Telegram.

## Run locally

From the repository root, run `python -m http.server 4173 --directory public` and open http://localhost:4173.

## Project

- `public/` contains the complete deployable site, local typefaces and optimized photography.
- `public/catalogue.js` contains the catalogue data.
- `docs/Monfloer-Brand-Book.pdf` contains the research, identity system and photographic direction.
- Vercel serves `public/` directly. No build command, account secrets or environment variables are required.

Product and delivery information is a catalogue snapshot. The studio confirms availability and postage before an order.
