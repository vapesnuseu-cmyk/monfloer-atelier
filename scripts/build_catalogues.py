"""Build the unified static catalogue from the studio's regional source records."""
from collections import defaultdict
from html import escape
import json
from pathlib import Path
import re
from urllib.parse import urljoin

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
CATALOGUE = "/catalogue/"
GROUPS = {
    "New collection": "new",
    "Previous collections": "previous",
    "Candles": "candles",
    "Jewellery archive": "archive",
}
MARKETS = {"international": "International", "russia": "Russia"}
SYMBOLS = {"international": "€", "russia": "₽"}
LEGACY = {"international": "/monfloereu/", "russia": "/russia/"}
OFFER_FIELDS = ("price", "previous", "stock", "detail", "sku", "group")
SHIPPING = {
    "international": "Worldwide delivery is available. Postage depends on the postal service. In-stock pieces usually dispatch in about one week, plus delivery time. Allow two to four months for individual orders, plus delivery.",
    "russia": "Delivery across Russia is available through Russian Post, 5Post, CDEK and Boxberry. Postage depends on the carrier. Pickup in Obninsk or Moscow is available on request. Candles are made within one to two weeks after ordering. The maker occasionally accepts a limited number of custom jewellery orders, which take one to three months.",
}
CATALOGUE_INTRO = "Handmade silver rings and pendants, alongside small-batch soy candles."


def assemble(source):
    designs = {}
    redirects = {old: CATALOGUE for old in LEGACY.values()}
    for market, records in source.items():
        for record in records:
            # Secondary images sometimes feature several designs. The named design
            # and its primary photograph identify the matching regional listing.
            identity = (record["name"], record["images"][0])
            design = designs.setdefault(identity, {
                "name": record["name"], "material": record["material"],
                "images": [], "markets": {}, "old_urls": [],
            })
            if design["material"] != record["material"]:
                raise ValueError(f"Different materials on matching listings: {identity}")
            for image in record["images"]:
                if image not in design["images"]:
                    design["images"].append(image)
            offer = {key: record[key] for key in OFFER_FIELDS}
            if market in design["markets"] and design["markets"][market] != offer:
                raise ValueError(f"Conflicting duplicate listings in {market}: {identity}")
            design["markets"][market] = offer
            design["old_urls"].append(LEGACY[market] + record["key"] + "/")

    used_slugs = set()
    for product in designs.values():
        offers = product["markets"].values()
        # If one market still lists the design, put it with available collections.
        current = [offer for offer in offers if offer["stock"] != "Sold out"]
        group = (current or list(offers))[0]["group"]
        product["group"] = group
        slug = re.sub(r"[^a-z0-9]+", "-", product["name"].lower()).strip("-")
        if group == "Jewellery archive" and any(
            other["name"] == product["name"] and other is not product for other in designs.values()
        ):
            slug += "-archive"
        if slug in used_slugs:
            raise ValueError(f"Set a distinct, descriptive slug for {product['name']}")
        used_slugs.add(slug)
        product["slug"] = slug
        product["url"] = CATALOGUE + slug + "/"
        for old_url in product.pop("old_urls"):
            redirects[old_url] = product["url"]
    return list(designs.values()), redirects


def shared_chrome():
    soup = BeautifulSoup((PUBLIC / "index.html").read_text(encoding="utf-8-sig"), "html.parser")
    for section in (soup.header, soup.footer):
        for img in section.select("img[src]"):
            img["src"] = urljoin("/", img["src"])
        for link in section.select("a[href]"):
            href = link["href"]
            if href == "#top":
                if section is soup.header or "footer-brand" in link.get("class", []):
                    link["href"] = "/"
            elif href in ("#information", "#delivery", "#order"):
                link["href"] = CATALOGUE + ("#order" if href == "#order" else "#delivery")
            else:
                link["href"] = urljoin("/", href)
        for button in section.select("[data-contact]"):
            button.name = "a"
            button.attrs.pop("data-contact")
            button["href"] = CATALOGUE + "#order"
    return str(soup.header), str(soup.footer)


def layout(title, body, chrome, *, product_detail=False):
    header, footer = chrome
    catalogue_script = '<script defer src="/catalogue.js"></script>' if product_detail else ""
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(title)} · monfloér</title><link rel="icon" href="/assets/favicon.png"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/assistant.css">
<script defer src="/silver-flow.js"></script><script defer src="/campaign-flow.js"></script><script defer src="/language.js"></script><script defer src="/assistant.js"></script><script defer src="/regional.js"></script>{catalogue_script}
</head><body id="top"><a class="skip" href="#content">Skip to content</a>{header}<main id="content">{body}</main>{footer}</body></html>"""


def money(offer, market):
    unit = SYMBOLS[market]
    if not offer["price"]:
        return ""
    old = f' <del><bdi>{escape(offer["previous"])} {unit}</bdi></del>' if offer["previous"] else ""
    return f'<bdi class="amount">{escape(offer["price"])} {unit}</bdi>{old}'


def piece_kind(product):
    words = product["name"].lower().split()
    return next(kind for kind in ("ring", "pendant", "candle") if kind in words)


def card(product):
    markets = product["markets"]
    sold_markets = [key for key, offer in markets.items() if offer["stock"] == "Sold out"]
    sold_out = len(sold_markets) == len(markets)
    market = next((key for key in markets if key not in sold_markets), None)
    if market is None:
        market = next((key for key, offer in markets.items() if offer["price"]), next(iter(markets)))
    offer = markets[market]
    name = escape(product["name"])
    amount = money(offer, market)
    status = f'<span class="stock">{escape(offer["stock"])}</span>' if offer["stock"] else ""
    if sold_markets and not sold_out:
        status += "".join(
            f'<span class="stock"><span>{MARKETS[key]}</span> · <span>Sold out</span></span>'
            for key in sold_markets
        )
    kind = piece_kind(product)
    return f"""<a class="piece" href="{product['url']}" data-piece-type="{kind}s" data-sold-out="{str(sold_out).lower()}">
<div class="piece-img"><img loading="lazy" decoding="async" src="{product['images'][0]}" alt="{name}"><span class="piece-plus" aria-hidden="true">+</span></div>
<div class="piece-text"><h3>{name}</h3><span class="piece-price">{amount}</span></div><span class="material">{escape(product['material'])}</span>{status}</a>"""


def order_section():
    destinations = "".join(f'<h3>{MARKETS[key]}</h3><p>{copy}</p>' for key, copy in SHIPPING.items())
    return f"""<section class="region-end section-pad" id="delivery"><div>
<h2>Delivery and making times</h2>{destinations}</div><div id="order">
<h2>Order with the studio</h2><p>Send the name of the piece in a direct message. The studio will confirm availability, payment and delivery.</p>
<div class="social-row"><a href="https://www.instagram.com/monfloerr/">Instagram</a><a href="https://t.me/monfloer">Telegram</a><a href="https://vk.com/monfloer">VK</a></div></div></section>"""


def catalogue_page(products):
    sections = defaultdict(list)
    for product in products:
        sections[product["group"]].append(card(product))
    buttons = "".join(
        f'<button type="button" data-piece-filter="{kind}" aria-pressed="{str(kind == "all").lower()}">{label}</button>'
        for kind, label in (("all", "All pieces"), ("rings", "Rings"), ("pendants", "Pendants"), ("candles", "Candles"))
    )
    page = f"""<section class="regional-intro section-pad"><h1>Catalogue</h1>
<p>{CATALOGUE_INTRO}</p><div class="catalogue-routes"><a href="#delivery">Delivery and orders</a></div></section>
<div class="catalogue-filters" hidden>
  <div class="filters" role="group" aria-label="Filter pieces">{buttons}</div>
  <label class="stock-filter"><input type="checkbox" id="hide-sold-out"> <span>Hide sold-out pieces</span></label>
  <div class="filter-summary"><label for="matching-pieces">Matching pieces</label> <output id="matching-pieces" class="filter-count" aria-live="polite" aria-atomic="true">{len(products)}</output></div>
</div>"""
    for label, anchor in GROUPS.items():
        note = '<p class="archive-note">Past pieces from the studio, collected as inspiration for individual orders.</p>' if anchor == "archive" else ""
        page += f'<section class="regional-section section-pad" id="{anchor}"><h2>{label}</h2>{note}<div class="product-grid">{"".join(sections[label])}</div></section>'
    return page + order_section()


def related_products(product, products):
    def motifs(piece):
        words = re.findall(r"[a-z]+", piece["name"].lower())
        families = {"waves": "wave", "xx": "x"}
        ignored = {"ring", "pendant", "candle", "and", "i", "ii", "iii"}
        return {families.get(word, word) for word in words if word not in ignored}

    kind = piece_kind(product)
    themes = motifs(product)

    def relevance(other):
        same_kind = piece_kind(other) == kind
        available = any(offer["stock"] != "Sold out" for offer in other["markets"].values())
        return (same_kind and available, same_kind, available,
                len(themes & motifs(other)), other["group"] == product["group"])

    # Stable ties retain the studio's catalogue order. Archive versions have
    # distinct URLs but can share a name with an earlier selected design.
    seen_names = {product["name"]}
    seen_photos = {product["images"][0]}
    selected = []
    for other in sorted(products, key=relevance, reverse=True):
        if other["name"] in seen_names or other["images"][0] in seen_photos:
            continue
        selected.append(other)
        seen_names.add(other["name"])
        seen_photos.add(other["images"][0])
        if len(selected) == 4:
            break
    return selected


def product_page(product, products):
    name = escape(product["name"])
    gallery = "".join(
        f'<a href="{image}" target="_blank" rel="noopener"><img src="{image}" alt="{name}" decoding="async" loading="{"lazy" if index else "eager"}"></a>'
        for index, image in enumerate(product["images"])
    )
    controls = ""
    if len(product["images"]) > 1:
        controls = '<div class="photo-controls"><button type="button" class="outline" data-photo="-1">Previous photograph</button><button type="button" class="outline" data-photo="1">Next photograph</button></div>'
    group = product["group"]
    markets = product["markets"]
    common = {}
    for field in ("detail", "sku", "group"):
        values = {offer[field] for offer in markets.values()}
        common[field] = values.pop() if len(values) == 1 else ""
    details = f'<p class="detail-description">{escape(common["detail"])}</p>' if common["detail"] else ""
    if common["sku"]:
        details += f'<p><span>Studio reference</span> <bdi>{escape(common["sku"])}</bdi></p>'
    offers = []
    for key, offer in markets.items():
        region = f'<section class="market-offer"><h3>{MARKETS[key]}</h3>'
        if offer["price"]:
            region += f'<p class="price-full">{money(offer, key)}</p>'
        region += f'<p class="stock">{escape(offer["stock"] or "Enquire about availability")}</p>'
        if not common["detail"] and offer["detail"]:
            region += f'<p class="detail-description">{escape(offer["detail"])}</p>'
        if not common["group"]:
            region += f'<p class="material">{escape(offer["group"])}</p>'
        if not common["sku"] and offer["sku"]:
            region += f'<p><span>Studio reference</span> <bdi>{escape(offer["sku"])}</bdi></p>'
        offers.append(region + "</section>")
    related = "".join(card(piece) for piece in related_products(product, products))
    return f"""<nav class="crumbs" aria-label="Catalogue sections"><a href="/">Monfloér</a><span aria-hidden="true">/</span><a href="{CATALOGUE}">Catalogue</a><span aria-hidden="true">/</span><a href="{CATALOGUE}#{GROUPS[group]}">{group}</a></nav>
<section class="product-page section-pad"><div class="product-gallery"><div class="photo-strip" tabindex="0" aria-label="Product photographs">{gallery}</div>{controls}</div>
<div class="product-description"><p class="eyebrow"><span class="rule"></span>{group}</p><h1>{name}</h1><p class="piece-detail-line">{escape(product['material'])}</p>{details}
<div class="product-offers">{"".join(offers)}</div><a class="outline" href="{CATALOGUE}#order">Contact the studio</a>
<div class="catalogue-routes"><a href="{CATALOGUE}#delivery">Delivery and orders</a></div></div></section>
<section class="related-pieces section-pad" aria-labelledby="related-heading"><div class="section-top"><h2 id="related-heading">Related pieces</h2><a class="text-link" href="{CATALOGUE}">Catalogue</a></div><div class="product-grid">{related}</div></section>
<section class="recent-pieces section-pad" data-product-slug="{product["slug"]}" aria-labelledby="recent-heading" hidden><h2 id="recent-heading">Recently viewed</h2><div class="recent-grid"></div></section>"""


def write_page(url, html):
    directory = PUBLIC / url.strip("/")
    directory.mkdir(exist_ok=True, parents=True)
    (directory / "index.html").write_text(html, encoding="utf-8")


def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main():
    source = json.loads((ROOT / "content/markets.json").read_text(encoding="utf-8"))
    products, redirects = assemble(source)
    chrome = shared_chrome()
    write_page(CATALOGUE, layout("Catalogue", catalogue_page(products), chrome))
    write_page("/about/", layout("About us", (ROOT / "content/about.html").read_text(encoding="utf-8-sig"), chrome))
    for product in products:
        write_page(product["url"], layout(product["name"], product_page(product, products), chrome, product_detail=True))
    write_json(PUBLIC / "catalogue/products.json", products)
    write_json(ROOT / "content/legacy-routes.json", redirects)
    print(f"Built {len(products)} product pages and mapped {len(redirects)} legacy routes.")


if __name__ == "__main__":
    main()
