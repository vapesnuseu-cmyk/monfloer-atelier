import json
from pathlib import Path
from html import escape
from bs4 import BeautifulSoup
root=Path(__file__).resolve().parents[1]
public=root/'public'
data=json.loads((root/'content/markets.json').read_text(encoding='utf8'))
base=(public/'index.html').read_text(encoding='utf-8-sig')
soup=BeautifulSoup(base,'html.parser')
header=str(soup.header).replace('src="assets/','src="/assets/').replace('href="#top"','href="/"').replace('href="#collection"','href="/#collection"').replace('href="#studio"','href="/#studio"').replace('href="#information"','href="#delivery"').replace('<button class="contact outline" data-contact="">Get in touch</button>','<a class="contact outline" href="#order">Get in touch</a>').replace('<button data-contact="">Get in touch</button>','<a href="#order">Get in touch</a>')
footer=str(soup.footer).replace('src="assets/','src="/assets/').replace('class="footer-brand" href="#top"','class="footer-brand" href="/"')
social='<div class="social-row"><a href="https://www.instagram.com/monfloerr/">Instagram</a><a href="https://t.me/monfloer">Telegram</a><a href="https://vk.com/monfloer">VK</a></div>'
urls={'international':'/monfloereu/','russia':'/russia/'}
titles={'international':'International catalogue','russia':'Russian catalogue'}
groups={'Candles':'candles','New collection':'new','Previous collections':'previous','Jewellery archive':'archive'}
about='Monfloér makes silver jewellery and natural soy-wax candles by hand from carefully chosen, safe materials. Limited editions allow the maker to give each piece close attention. The studio values comfort, practicality, durability and mindful consumption. Its pieces are made to bring warmth and inspiration and to express the individuality of the person who chooses them.'
shipping={'international':'Worldwide delivery is available. Postage depends on the postal service. In-stock pieces usually dispatch in about one week, plus delivery time. Allow two to four months for individual orders, plus delivery.','russia':'Delivery across Russia is available through Russian Post, 5Post, CDEK and Boxberry. Postage depends on the carrier. Pickup in Obninsk or Moscow is available on request. Candles are made within one to two weeks after ordering. The maker occasionally accepts a limited number of custom jewellery orders, which take one to three months.'}
def layout(title,body):
 return f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#261213"><title>{escape(title)} · monfloér</title><link rel="icon" href="/assets/favicon.png"><link rel="stylesheet" href="/style.css"><script defer src="/language.js"></script><script defer src="/regional.js"></script></head><body id="top"><a class="skip" href="#content">Skip to content</a>{header}<main id="content">{body}</main>{footer}</body></html>'''
def emit(url,text):
 p=public/url.strip('/')/'index.html';p.parent.mkdir(parents=True,exist_ok=True);p.write_text(text,encoding='utf8')
def prices(p,m):
 money='€' if m=='international' else '₽'
 return (f'<span class="amount">{escape(p["price"])} {money}</span>' if p['price'] else '')+(f' <del>{escape(p["previous"])} {money}</del>' if p['previous'] else '')
for market,ps in data.items():
 url=urls[market];other='russia' if market=='international' else 'international'
 order=f'<section class="region-end section-pad" id="delivery"><div><p class="eyebrow"><span class="rule"></span> Delivery and making times</p><p>{shipping[market]}</p></div><div id="order"><h2>Order with the studio</h2><p>Send the name of the piece in a direct message. The studio will confirm availability, payment and delivery.</p>{social}</div></section>'
 categories=list(dict.fromkeys(p['group'] for p in ps))
 nav=''.join(f'<a href="#{groups[g]}">{g}</a>' for g in categories)
 body=f'<section class="regional-intro section-pad"><a class="text-link" href="/">Monfloér studio</a><h1>{titles[market]}</h1><p>{about}</p><div class="catalogue-routes"><a href="{urls[other]}">{titles[other]}</a><a href="#delivery">Delivery and orders</a></div></section><nav class="group-nav" aria-label="Catalogue sections">{nav}</nav>'
 for group in categories:
  subset=[p for p in ps if p['group']==group]
  body+=f'<section id="{groups[group]}" class="regional-section section-pad"><h2>{group}</h2>'
  if group=='Jewellery archive':body+='<p class="archive-note">Past pieces from the studio, collected as inspiration for individual orders.</p>'
  body+='<div class="product-grid">'
  for p in subset:
   pageurl=url+p['key']+'/'
   name=escape(p['name']); stock=escape(p['stock']);mat=escape(p['material']);money=prices(p,market)
   body+=f'<a class="piece" href="{pageurl}"><div class="piece-img"><img loading="lazy" decoding="async" src="{p["images"][0]}" alt="{name}"><span class="piece-plus" aria-hidden="true">+</span></div><div class="piece-text"><h3>{name}</h3><span class="piece-price">{money}</span></div><span class="material">{mat}</span>'
   if stock:body+=f'<span class="stock">{stock}</span>'
   body+='</a>'
   gallery=''.join(f'<a href="{img}" target="_blank" rel="noopener"><img src="{img}" alt="{name}" loading="lazy"></a>' for img in p['images'])
   image_controls='<div class="photo-controls"><button type="button" class="outline" data-photo="-1">Previous photograph</button><button type="button" class="outline" data-photo="1">Next photograph</button></div>' if len(p['images'])>1 else ''
   fields=f'<p class="piece-detail-line">{mat}</p>'
   if p['sku']:fields+=f'<p><span>Studio reference</span> <bdi>{escape(p["sku"])}</bdi></p>'
   if stock:fields+=f'<p class="stock">{stock}</p>'
   if p['detail']:fields+=f'<p class="detail-description">{escape(p["detail"])}</p>'
   product=f'<div class="crumbs"><a href="/">Monfloér</a><span>/</span><a href="{url}">{titles[market]}</a><span>/</span><a href="{url}#{groups[group]}">{group}</a></div><section class="product-page section-pad"><div class="product-gallery"><div class="photo-strip" tabindex="0" aria-label="Product photographs">{gallery}</div>{image_controls}</div><div class="product-description"><p class="eyebrow"><span class="rule"></span>{group}</p><h1>{name}</h1><p class="price-full">{money}</p>{fields}<a class="outline" href="#order">Contact the studio</a></div></section>'
   emit(pageurl,layout(p['name'],product+order))
  body+='</div></section>'
 emit(url,layout(titles[market],body+order))
print('Published static pages for two markets and',sum(map(len,data.values())),'listings.')
