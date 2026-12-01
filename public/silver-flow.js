// The reference stone and its traced vein map share one cover transform. Only occupied tiles animate.
(() => {
  function mount() {
    if (document.getElementById('silver-flow')) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const preferenceKey = 'monfloer-silver-motion';
    const control = document.getElementById('flow-motion');
    let preference = null;
    try { preference = localStorage.getItem(preferenceKey); } catch { /* Storage is optional. */ }
    // Both the page stone and campaign artwork follow this one motion preference.
    function syncMotion() {
      const enabled = preference === 'on' || (preference !== 'off' && !reduced.matches);
      if (control) control.checked = enabled;
      if (window.monfloerMotionEnabled === enabled) return;
      window.monfloerMotionEnabled = enabled;
      window.dispatchEvent(new Event('monfloer-motion-change'));
    }
    reduced.addEventListener('change', syncMotion);
    control?.addEventListener('change', () => {
      preference = control.checked ? 'on' : 'off';
      try { localStorage.setItem(preferenceKey, preference); } catch { /* Keep this page's setting. */ }
      syncMotion();
    });
    window.addEventListener('storage', event => {
      if (event.key === preferenceKey || event.key === null) {
        preference = event.newValue;
        syncMotion();
      }
    });
    syncMotion();
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) return;
    canvas.id = 'silver-flow';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.pointerEvents = 'none';
    canvas.style.background = '#f7f5f0 url(/assets/mineral-stone.webp) center / cover no-repeat';
    document.body.prepend(canvas);

    const tileSize = 64;
    let tiles = [];
    let frame = 0;
    let resizeFrame = 0;
    let lastFrame = 0;
    let elapsed = 2.7;
    let density = 1;

    // The source is a photograph of the user's 508 × 382 stone reference. Its
    // registered 3× map stores cross-section, tangent, flow phase, and coverage.
    // Coverage comes from the actual dark mineral veins in the photograph.
    let veinMap = null;
    function buildMap() {
      if (!veinMap) return;
      const box = canvas.getBoundingClientRect();
      density = Math.min(window.devicePixelRatio || 1, 1.5);
      const width = Math.max(1, Math.round(box.width * density));
      const height = Math.max(1, Math.round(box.height * density));
      if (tiles.length && width === canvas.width && height === canvas.height) return;
      canvas.width = width;
      canvas.height = height;
      const scale = Math.max(width / veinMap.width, height / veinMap.height);
      const x0 = (width - veinMap.width * scale) / 2;
      const y0 = (height - veinMap.height * scale) / 2;
      const samplesX = Array.from({length: width}, (_, x) =>
        Math.min(veinMap.width - 1, Math.max(0, Math.floor((x + .5 - x0) / scale))));
      const byTile = new Map(), across = Math.ceil(width / tileSize);
      const src = veinMap.data;
      for (let y = 0; y < height; y++) {
        const sy = Math.min(veinMap.height - 1, Math.max(0, Math.floor((y + .5 - y0) / scale)));
        const row = sy * veinMap.width;
        for (let x = 0; x < width; x++) {
          const pixel = (row + samplesX[x]) * 4;
          const cover = src[pixel + 3] / 255;
          if (cover < .045) continue;
          const tx = Math.floor(x / tileSize), ty = Math.floor(y / tileSize);
          const key = ty * across + tx;
          let tile = byTile.get(key);
          if (!tile) {
            tile = {x:tx * tileSize, y:ty * tileSize, image:context.createImageData(tileSize,tileSize), active:[]};
            byTile.set(key, tile);
          }
          const side = src[pixel] * (2 / 255) - 1;
          const tangent = (src[pixel + 1] / 255 - .5) * 2 * Math.PI;
          const phase = src[pixel + 2] / 255 * 2 * Math.PI;
          const tangentX = Math.cos(tangent), tangentY = Math.sin(tangent);
          tile.active.push({
            at: ((y % tileSize) * tileSize + (x % tileSize)) * 4,
            t:side, tx:tangentX, ty:tangentY, radius:Math.max(1, 3.8 * scale), cap:cover,
            wall:120 + 20 * Math.sign(side) * (tangentY * .82 + tangentX * .56),
            lean:.06 * Math.sin(phase), slope:.22,
            cosA:Math.cos(phase), sinA:Math.sin(phase),
            cosB:Math.cos(phase * 2), sinB:Math.sin(phase * 2)
          });
        }
      }
      tiles = [...byTile.values()];
    }
    function smoothstep(low, high, value) {
      const t = Math.max(0, Math.min(1, (value - low) / (high - low)));
      return t * t * (3 - 2 * t);
    }

    // Rectangular studio lights and dark flags remain stationary. The moving
    // surface normal determines which part of this environment each pixel sees.
    function studioPanel(axis, width, height, rotation, softness, colour) {
      const length = Math.hypot(...axis);
      const n = axis.map(component => component / length);
      const sideLength = Math.hypot(n[0], n[2]) || 1;
      const u = [n[2] / sideLength, 0, -n[0] / sideLength];
      const v = [n[1] * u[2], n[2] * u[0] - n[0] * u[2], -n[1] * u[0]];
      const c = Math.cos(rotation), s = Math.sin(rotation);
      return {
        n, width, height, softness, colour,
        u: u.map((value, i) => value * c + v[i] * s),
        v: v.map((value, i) => value * c - u[i] * s)
      };
    }

    const probeSize = 192;
    const probe = new Uint8ClampedArray(probeSize * probeSize * 3);
    const panels = [
      studioPanel([-.54, .31, .76], .68, 1.18, -.35, .065, [44, 49, 58]),
      studioPanel([.70, .31, .59], .44, 1.01, .53, .048, [66, 65, 69]),
      studioPanel([-.48, -.57, .72], 1.0, .48, -.27, .075, [253, 252, 248]),
      studioPanel([.38, -.43, .81], .16, 1.08, .43, .033, [247, 251, 255]),
      studioPanel([-.80, -.02, -.59], .18, 1.4, .10, .055, [230, 238, 245])
    ];
    // The lookup texture is indexed by the x/y components of the surface normal.
    // For a head-on camera the reflected view is 2 * N.z * N - (0, 0, 1).
    for (let y = 0; y < probeSize; y++) {
      for (let x = 0; x < probeSize; x++) {
        const nx = x * 2 / (probeSize - 1) - 1;
        const ny = y * 2 / (probeSize - 1) - 1;
        const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        const rx = 2 * nx * nz, ry = 2 * ny * nz, rz = 2 * nz * nz - 1;
        const porcelain = 1 - smoothstep(-.86, -.03, rz);
        const horizon = 1 - smoothstep(.015, .35, Math.abs(ry - .23 * rx + .18));
        const ambient = 150 - 29 * ry + 61 * porcelain - 46 * horizon;
        let red = ambient - 7 + porcelain * 10;
        let green = ambient - 1;
        let blue = ambient + 9 - porcelain * 14;
        for (const panel of panels) {
          const facing = rx * panel.n[0] + ry * panel.n[1] + rz * panel.n[2];
          if (facing <= 0) continue;
          const horizontal = (rx * panel.u[0] + ry * panel.u[1] + rz * panel.u[2]) / facing;
          const vertical = (rx * panel.v[0] + ry * panel.v[1] + rz * panel.v[2]) / facing;
          const boundary = Math.max(Math.abs(horizontal) - panel.width, Math.abs(vertical) - panel.height);
          const fill = 1 - smoothstep(-panel.softness, panel.softness, boundary);
          const falloff = Math.min(1, horizontal * horizontal / (panel.width * panel.width) * .28 + vertical * vertical / (panel.height * panel.height) * .18);
          const bounce = panel.colour[1] > 180 ? -22 * falloff : 42 * falloff;
          red += (panel.colour[0] + bounce - red) * fill;
          green += (panel.colour[1] + bounce - green) * fill;
          blue += (panel.colour[2] + bounce - blue) * fill;
        }
        const i = (y * probeSize + x) * 3;
        probe[i] = red; probe[i + 1] = green; probe[i + 2] = blue;
      }
    }

    function draw(time) {
      const sinA = Math.sin(time * .82), cosA = Math.cos(time * .82);
      const sinB = Math.sin(time * 1.73), cosB = Math.cos(time * 1.73);
      const lookupScale = (probeSize - 1) * .5;
      for (const tile of tiles) {
        const pixels = tile.image.data;
        for (const p of tile.active) {
          const swell = p.sinA * cosA - p.cosA * sinA;
          const ripple = p.sinB * cosB - p.cosB * sinB;
          const crest = Math.max(0, swell + .24 * ripple);
          const fullness = .77 + .095 * swell + .032 * ripple + .063 * crest * crest;
          const tilt = p.lean + .058 * swell + .029 * ripple;
          const side = Math.max(-.99, Math.min(.99, (p.t - tilt * (1 - p.t * p.t)) / fullness));
          const centre = 1 - side * side;
          const gradient = (p.cosA * cosA + p.sinA * sinA) + .43 * (p.cosB * cosB + p.sinB * sinB);
          const along = p.slope * gradient * centre;
          const nx = -p.ty * side + p.tx * along;
          const ny = p.tx * side + p.ty * along;
          const px = Math.max(0, Math.min(probeSize - 1, Math.round((1 + nx) * lookupScale)));
          const py = Math.max(0, Math.min(probeSize - 1, Math.round((1 + ny) * lookupScale)));
          const sample = (py * probeSize + px) * 3;
          const edge = Math.max(0, Math.min(1, (fullness - Math.abs(p.t)) * p.radius + .5));
          // Nearby ceramic occludes part of the reflected room at the contact line.
          const contact = 1 - .27 * (1 - centre) ** 3;
          const wall = p.wall * (1 - edge), metal = edge * contact;
          const at = p.at;
          pixels[at] = wall * 1.025 + probe[sample] * metal;
          pixels[at + 1] = wall + probe[sample + 1] * metal;
          pixels[at + 2] = wall * .98 + probe[sample + 2] * metal;
          pixels[at + 3] = 255 * p.cap * (.36 + .57 * edge);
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
      if (document.hidden) return;
      draw(elapsed);
      if (window.monfloerMotionEnabled && tiles.length) frame = requestAnimationFrame(animate);
    }
    function resize() {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => { buildMap(); resume(); });
    }
    if (typeof ResizeObserver === 'function') new ResizeObserver(resize).observe(canvas);
    window.addEventListener('resize', resize, {passive: true});
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('monfloer-motion-change', resume);
    const mapImage = new Image();
    mapImage.onload = () => {
      const field = document.createElement('canvas');
      field.width = mapImage.naturalWidth;
      field.height = mapImage.naturalHeight;
      const reader = field.getContext('2d', {willReadFrequently:true});
      if (!reader) return;
      reader.drawImage(mapImage, 0, 0);
      veinMap = reader.getImageData(0, 0, field.width, field.height);
      buildMap();
      resume();
    };
    mapImage.src = '/assets/mineral-veins.png';
    resume();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, {once: true});
  else mount();
})();
