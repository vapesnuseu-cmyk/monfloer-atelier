// Animate reflections along the registered silver seams in each photograph.
(() => {
  const tileSize = 64;
  const cache = new Map();
  const unavailable = new Set();
  // A softbox face, a narrow bright lip and the adjoining dark flag pass over
  // the existing photographed surface as one continuous travelling reflection.
  const tableSize = 512;
  const light = new Float32Array(tableSize);
  const displacement = new Float32Array(tableSize);
  const stops = [[0,.09],[.10,.04],[.18,-.21],[.25,-.60],[.32,-.45],[.43,-.04],
    [.50,.15],[.565,.80],[.61,.91],[.67,.37],[.72,-.06],[.81,-.32],[.92,.025],[1,.09]];
  let stop = 1;
  for (let i = 0; i < tableSize; i++) {
    const phase = i / tableSize;
    while (phase > stops[stop][0]) stop++;
    const [start, a] = stops[stop - 1], [end, b] = stops[stop];
    const blend = (phase - start) / (end - start);
    light[i] = a + (b - a) * blend * blend * (3 - 2 * blend);
    displacement[i] = .66 * Math.sin(2 * Math.PI * phase) + .27 * Math.sin(4 * Math.PI * phase + .6);
  }

  async function prepare(shot, src) {
    const path = new URL(src);
    if (!/\/assets\/(?:campaign-[a-z0-9-]+|footer-stone(?:-mobile)?)\.webp$/.test(path.pathname)) return null;
    path.pathname = path.pathname.replace(/\.webp$/, '-flow.png');
    const map = new Image();
    map.src = path.href;
    await map.decode();
    if (shot.currentSrc !== src || !shot.complete) return null;
    const w = shot.naturalWidth, h = shot.naturalHeight;
    const scratch = document.createElement('canvas');
    scratch.width = w;
    scratch.height = h;
    const read = scratch.getContext('2d', {willReadFrequently:true});
    if (!read) return null;
    read.drawImage(shot, 0, 0, w, h);
    const photo = read.getImageData(0, 0, w, h).data;
    read.clearRect(0, 0, w, h);
    read.imageSmoothingEnabled = false;
    read.drawImage(map, 0, 0, w, h);
    const mask = read.getImageData(0, 0, w, h).data;
    scratch.width = scratch.height = 1;
    const buckets = new Map(), across = Math.ceil(w / tileSize);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (mask[i + 3] < 6) continue;
        const tx = Math.floor(x / tileSize), ty = Math.floor(y / tileSize);
        const key = ty * across + tx;
        let tile = buckets.get(key);
        if (!tile) {
          tile = {x:tx * tileSize, y:ty * tileSize, image:new ImageData(tileSize,tileSize), points:[]};
          buckets.set(key, tile);
        }
        const at = ((y % tileSize) * tileSize + (x % tileSize)) * 4;
        const crest = mask[i + 1] / 255;
        const r = photo[i], g = photo[i + 1], b = photo[i + 2];
        const luminance = (.22 * r + .71 * g + .07 * b) / 255;
        // Pre-sample the original metal across its local normal. Surface motion
        // bends the photographic reflections without moving the seam's silhouette.
        const left = x > 0 ? i - 4 : i, right = x < w - 1 ? i + 4 : i;
        const top = y > 0 ? i - 4 * w : i, bottom = y < h - 1 ? i + 4 * w : i;
        const gx = mask[right + 1] - mask[left + 1], gy = mask[bottom + 1] - mask[top + 1];
        const length = Math.hypot(gx, gy) || 1;
        const bend = .8 + 3.2 * crest;
        const dx = Math.round(bend * gx / length), dy = Math.round(bend * gy / length);
        function neighbour(sign) {
          const px = x + sign * dx, py = y + sign * dy, k = (py * w + px) * 4;
          return px >= 0 && px < w && py >= 0 && py < h && mask[k + 3] > 100 ? k : i;
        }
        const plus = neighbour(1), minus = neighbour(-1);
        tile.points.push({
          at, r, g, b, sweep: Math.round(tableSize * (mask[i] / 255 + .16 * crest + .12 * luminance)),
          phase: Math.round(tableSize * (mask[i] / 255 + .07 * crest)),
          dr: (photo[plus] - photo[minus]) * .48, dg: (photo[plus + 1] - photo[minus + 1]) * .48,
          db: (photo[plus + 2] - photo[minus + 2]) * .48, strength: .64 + .32 * crest
        });
        tile.image.data[at + 3] = mask[i + 3];
      }
    }
    return {src,w,h,tiles:[...buckets.values()]};
  }

  function paint(active, context, travel) {
    const shift = Math.floor(travel * tableSize);
    for (const tile of active.tiles) {
      const data = tile.image.data;
      for (const p of tile.points) {
        const amount = light[(p.sweep - shift) & 511] * p.strength;
        const warp = displacement[(p.phase - shift) & 511];
        const add = Math.max(amount, 0), shade = Math.max(-amount, 0);
        const keep = 1 - add - shade;
        data[p.at] = (p.r + warp * p.dr) * keep + 252 * add + 39 * shade;
        data[p.at + 1] = (p.g + warp * p.dg) * keep + 251 * add + 29 * shade;
        data[p.at + 2] = (p.b + warp * p.db) * keep + 248 * add + 37 * shade;
      }
      context.putImageData(tile.image, tile.x, tile.y);
    }
  }

  function mount(picture) {
    const shot = picture.querySelector('img');
    if (!shot) return;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) return;
    canvas.id = picture.id === 'campaign-image' ? 'campaign-flow' : 'footer-flow';
    canvas.setAttribute('aria-hidden', 'true');
    Object.assign(canvas.style, {
      position:'absolute', display:'none', pointerEvents:'none', maxWidth:'none', margin:'0'
    });
    picture.append(canvas);

    let active = null;
    let loading = '';
    let visible = false;
    let pageActive = true;
    let frame = 0;
    let previousTime = 0;
    let travel = 0;

    function align() {
      // Let the browser use the same replaced-element sizing as the responsive img.
      // Crop the photograph and its reflections together, including cover fitted footer art.
      const host = picture.getBoundingClientRect();
      const rect = shot.getBoundingClientRect();
      const style = getComputedStyle(shot);
      // DOM rectangles include ancestor CSS zoom. Absolute positioning uses the
      // picture's local CSS pixels, independently of the display's pixel ratio.
      const zoom = picture.currentCSSZoom || host.width / parseFloat(getComputedStyle(picture).width) || 1;
      Object.assign(canvas.style, {
        left:((rect.left - host.left) / zoom - picture.clientLeft) + 'px',
        top:((rect.top - host.top) / zoom - picture.clientTop) + 'px',
        width:(rect.width / zoom) + 'px', height:(rect.height / zoom) + 'px',
        objectFit:style.objectFit, objectPosition:style.objectPosition
      });
    }

    function advanceCampaign(now) {
      if (!previousTime || now - previousTime >= 1000 / 30 - 1) {
        if (previousTime) travel = (travel + Math.min(.09, (now - previousTime) / 1000) * .32) % 1;
        previousTime = now;
        paint(active, context, travel);
      }
      frame = requestAnimationFrame(advanceCampaign);
    }
    function halt() {
      cancelAnimationFrame(frame);
      frame = 0;
      previousTime = 0;
      canvas.style.display = 'none';
    }
    function refresh() {
      const src = shot.currentSrc;
      if (!visible || !pageActive || document.hidden || !window.monfloerMotionEnabled ||
          !src || !shot.complete || !shot.naturalWidth || unavailable.has(src)) {
        halt();
        return;
      }
      if (active?.src !== src) {
        halt();
        active = cache.get(src) || null;
        if (!active) {
          if (loading === src) return;
          loading = src;
          prepare(shot, src).then(result => {
            if (loading === src) loading = '';
            if (!result) return;
            cache.set(src,result);
            if (cache.size > 2) cache.delete(cache.keys().next().value);
            if (shot.currentSrc === src) refresh();
          }).catch(() => {
            unavailable.add(src);
            if (loading === src) loading = '';
          });
          return;
        }
        canvas.width = active.w;
        canvas.height = active.h;
      }
      if (!frame) {
        align();
        paint(active, context, travel);
        canvas.style.display = 'block';
        frame = requestAnimationFrame(advanceCampaign);
      }
    }
    shot.addEventListener('load', () => { align(); refresh(); });
    new MutationObserver(() => { halt(); refresh(); }).observe(picture, {
      subtree:true, attributes:true, attributeFilter:['src','srcset','media','sizes']
    });
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(() => { align(); refresh(); });
      observer.observe(shot);
      observer.observe(picture);
    }
    if (typeof IntersectionObserver === 'function') {
      new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; refresh(); }).observe(shot);
    } else {
      const check = () => {
        const rect = shot.getBoundingClientRect();
        visible = rect.bottom > 0 && rect.top < innerHeight;
        refresh();
      };
      window.addEventListener('scroll', check, {passive:true});
      check();
    }
    window.addEventListener('resize', () => { align(); refresh(); }, {passive:true});
    window.addEventListener('monfloer-motion-change', refresh);
    window.addEventListener('pagehide', () => { pageActive = false; halt(); });
    window.addEventListener('pageshow', () => { pageActive = true; refresh(); });
    document.addEventListener('visibilitychange', refresh);
  }

  document.querySelectorAll('#campaign-image, picture.footer-art').forEach(mount);
})();
