// A map of each fracture is built once. Only tiles containing silver are animated.
(() => {
  function mount() {
    if (document.getElementById('silver-flow')) return;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) return;
    canvas.id = 'silver-flow';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.pointerEvents = 'none';
    canvas.style.background = 'radial-gradient(ellipse at 86% 20%, #fafbfc, transparent 56%), linear-gradient(113deg, #f8f7f5, #fff 42%, #fafaf9)';
    document.body.prepend(canvas);

    // The last coordinate is the local radius of molten silver in the fracture.
    // Branches share explicit vertices with their parent seam.
    const fractures = [
      [[.72,-.04,3],[.75,.09,6],[.792,.155,3],[.78,.243,8],[.848,.325,14],[.852,.37,11],[.925,.44,4],[.906,.544,9],[.955,.631,3],[.943,.728,7],[1.03,.82,13]],
      [[.848,.325,5],[.797,.344,3],[.76,.385,2.1],[.70,.397,1.3],[.68,.431,.2]],
      [[.925,.44,3],[.96,.406,1.5],[1.02,.413,2]],
      [[.943,.728,3.8],[.911,.755,2],[.899,.81,1.7],[.849,.867,.35]],
      [[-.035,.445,6],[.035,.518,3],[.052,.604,8],[.093,.638,4],[.085,.704,7],[.13,.77,3],[.111,.831,5],[.152,.921,2],[.14,1.04,8]],
      [[.052,.604,2.4],[.086,.558,1.3],[.124,.551,.7],[.151,.516,.17]],
      [[.085,.704,2.5],[.039,.739,1.9],[-.015,.808,1.3]],
      [[.152,.921,1.7],[.195,.904,1.1],[.226,.919,.4],[.25,.913,.15]]
    ];
    const tileSize = 64;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const preferenceKey = 'monfloer-silver-motion';
    const control = document.getElementById('flow-motion');
    let preference = null;
    try { preference = localStorage.getItem(preferenceKey); } catch { /* Storage is optional. */ }
    let tiles = [];
    let frame = 0;
    let resizeFrame = 0;
    let lastFrame = 0;
    let elapsed = 2.7;
    let density = 1;

    function randomStream(seed) {
      return () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };
    }

    function subdivide(start, end, random, points, depth) {
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const length = Math.hypot(dx, dy);
      if (length < 8 * density || depth === 6) {
        points.push(end);
        return;
      }
      const fraction = .42 + .16 * random();
      const wobble = (random() - .5) * .28;
      const middle = {
        x: start.x + dx * fraction - dy * wobble,
        y: start.y + dy * fraction + dx * wobble,
        r: (start.r + (end.r - start.r) * fraction) * (.8 + .35 * random())
      };
      subdivide(start, middle, random, points, depth + 1);
      subdivide(middle, end, random, points, depth + 1);
    }

    function makeTile(x, y) {
      const image = context.createImageData(tileSize, tileSize);
      return {
        x, y, image,
        field: new Array(tileSize * tileSize),
        active: []
      };
    }

    function buildMap() {
      const box = canvas.getBoundingClientRect();
      density = Math.min(window.devicePixelRatio || 1, 1.5);
      const width = Math.max(1, Math.round(box.width * density));
      const height = Math.max(1, Math.round(box.height * density));
      if (tiles.length && width === canvas.width && height === canvas.height) return;
      canvas.width = width;
      canvas.height = height;
      const byTile = new Map();
      const scale = Math.min(1.48, Math.max(.60, box.width / 1220)) * density;
      const across = Math.ceil(width / tileSize);
      fractures.forEach((anchors, index) => {
        const random = randomStream(1528 + index * 417);
        const vertices = anchors.map(([x, y, r]) => ({x: x * width, y: y * height, r: r * scale}));
        const points = [vertices[0]];
        for (let i = 1; i < vertices.length; i++) {
          subdivide(vertices[i - 1], vertices[i], random, points, 0);
        }
        let length = index * 173;
        for (let i = 1; i < points.length; i++) {
          const a = points[i - 1];
          const b = points[i];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const distance = Math.hypot(dx, dy);
          if (!distance) continue;
          const radius = Math.max(a.r, b.r) + 2.6 * density;
          const left = Math.max(0, Math.floor(Math.min(a.x, b.x) - radius));
          const right = Math.min(width - 1, Math.ceil(Math.max(a.x, b.x) + radius));
          const top = Math.max(0, Math.floor(Math.min(a.y, b.y) - radius));
          const bottom = Math.min(height - 1, Math.ceil(Math.max(a.y, b.y) + radius));
          const direction = Math.atan2(dy, dx);
          for (let y = top; y <= bottom; y++) {
            for (let x = left; x <= right; x++) {
              const along = Math.max(0, Math.min(1, ((x + .5 - a.x) * dx + (y + .5 - a.y) * dy) / (distance * distance)));
              const rx = x + .5 - (a.x + along * dx);
              const ry = y + .5 - (a.y + along * dy);
              const localRadius = a.r + along * (b.r - a.r);
              const gap = Math.hypot(rx, ry);
              if (gap > localRadius + 2.5 * density) continue;
              const tx = Math.floor(x / tileSize);
              const ty = Math.floor(y / tileSize);
              const key = ty * across + tx;
              let tile = byTile.get(key);
              if (!tile) {
                tile = makeTile(tx * tileSize, ty * tileSize);
                byTile.set(key, tile);
              }
              const local = (y % tileSize) * tileSize + (x % tileSize);
              const score = gap / Math.max(.2, localRadius);
              if (tile.field[local] && tile.field[local].score <= score) continue;
              const sign = dx * ry > dy * rx ? 1 : -1;
              const s = (length + along * distance) / density;
              tile.field[local] = { score, side: sign * score, radius: localRadius, s, direction };
            }
          }
          length += distance;
        }
      });
      tiles = [...byTile.values()];
      for (const tile of tiles) {
        tile.field.forEach((p, index) => {
          const at = index * 4;
          const pixels = tile.image.data;
          if (p.score >= 1) {
            const outside = (p.score - 1) * p.radius / density;
            const lip = p.side < 0 ? 240 : 124;
            pixels.set([lip, lip, lip + 1, Math.round(112 * (1 - outside / 2.5) ** 2)], at);
            return;
          }
          const phase = p.s * .019;
          const t = p.side;
          tile.active.push({
            at, t, cap: Math.min(1, (.7 + (1 - p.score) * p.radius) * 1.15),
            angle: Math.asin(t) * 2.15 + .46 * Math.sin(p.direction - .3) + .21 * Math.sin(p.s * .044),
            cosA: Math.cos(phase), sinA: Math.sin(phase),
            cosB: Math.cos(phase * 2.32), sinB: Math.sin(phase * 2.32)
          });
        });
        tile.field = null;
      }
    }

    // A one-dimensional strip light / dark flag reflection, sampled over the
    // curved cross-section. Its sharp transitions give the rivulet a chrome finish.
    const environment = new Uint8Array(1024);
    const lights = [[0,52],[.08,68],[.17,216],[.25,249],[.31,251],[.328,99],[.37,43],[.44,62],[.49,115],[.54,159],[.57,244],[.615,255],[.645,178],[.69,103],[.78,170],[.87,222],[.94,108],[1,52]];
    let stop = 1;
    for (let n = 0; n < environment.length; n++) {
      const f = n / (environment.length - 1);
      while (f > lights[stop][0]) stop++;
      const [x0, v0] = lights[stop - 1];
      const [x1, v1] = lights[stop];
      const blend = (f - x0) / (x1 - x0);
      environment[n] = v0 + (v1 - v0) * blend * blend * (3 - 2 * blend);
    }

    function draw(time) {
      const sinA = Math.sin(time * .86), cosA = Math.cos(time * .86);
      const sinB = Math.sin(time * 1.26), cosB = Math.cos(time * 1.26);
      for (const tile of tiles) {
        const pixels = tile.image.data;
        for (const p of tile.active) {
          const swell = p.sinA * cosA - p.cosA * sinA;
          const ripple = p.sinB * cosB - p.cosB * sinB;
          const bulb = Math.max(0, swell * 1.8 + ripple * .2 - .75);
          const fullness = .69 + .14 * swell + .06 * ripple + .12 * bulb;
          const r = Math.abs(p.t);
          // A moving bulge displaces both the meniscus and the reflected lights.
          const reflection = .48 + p.angle * (.15 + bulb * .042) + swell * .18 + ripple * .09 + bulb * bulb * .14;
          const value = environment[(Math.floor(reflection * 1024) + 1024) & 1023];
          const edge = Math.max(0, Math.min(1, (fullness - r) * 13 + .5));
          const shade = p.t < 0 ? 74 : 102;
          const metal = shade + (value - shade) * edge;
          const at = p.at;
          pixels[at] = metal * .981 + 3;
          pixels[at + 1] = metal;
          pixels[at + 2] = metal * .964 + 8;
          pixels[at + 3] = 255 * p.cap;
        }
        context.putImageData(tile.image, tile.x, tile.y);
      }
    }

    function animate(now) {
      if (!lastFrame || now - lastFrame >= 1000 / 30 - 1) {
        if (lastFrame) elapsed += Math.min(.09, (now - lastFrame) / 1000);
        lastFrame = now;
        draw(elapsed);
      }
      frame = requestAnimationFrame(animate);
    }
    function resume() {
      cancelAnimationFrame(frame);
      lastFrame = 0;
      const moving = preference === 'on' || (preference !== 'off' && !reduced.matches);
      if (control) control.checked = moving;
      if (document.hidden) return;
      draw(elapsed);
      if (moving) frame = requestAnimationFrame(animate);
    }
    function resize() {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => { buildMap(); resume(); });
    }
    if (typeof ResizeObserver === 'function') new ResizeObserver(resize).observe(canvas);
    window.addEventListener('resize', resize, {passive: true});
    document.addEventListener('visibilitychange', resume);
    reduced.addEventListener('change', resume);
    control?.addEventListener('change', () => {
      preference = control.checked ? 'on' : 'off';
      try { localStorage.setItem(preferenceKey, preference); } catch { /* Keep this page's setting. */ }
      resume();
    });
    window.addEventListener('storage', event => {
      if (event.key === preferenceKey || event.key === null) {
        preference = event.newValue;
        resume();
      }
    });
    buildMap();
    resume();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, {once: true});
  else mount();
})();
