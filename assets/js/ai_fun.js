/**
 * BanjirWatch Interactive Flood Simulation & AI Map Tools
 * 1. Flood Rise Simulator: animated rising-water inundation at any picked point or Malaysian town.
 * 2. AI Map Pins: DeepSeek drops labeled custom pins on multiple locations at once.
 * 3. AI Image Studio: free open-source Pollinations.ai image generation in a floating card.
 *
 * Client-side visual effects with zero idle CPU when not running.
 */
(function () {
    'use strict';

    const esc = (s) => (window.BanjirApp ? window.BanjirApp.esc(s) : String(s ?? ''));
    const getMap = () => window.BanjirApp?.getMap?.() || null;
    const shell = document.querySelector('.fullscreen-map-shell');
    if (!shell) return;

    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const smooth = (e0, e1, x) => {
        const t = clamp((x - e0) / (e1 - e0), 0, 1);
        return t * t * (3 - 2 * t);
    };

    // =========================================================================
    // Shared: one-shot mouse target picker (crosshair reticle follows cursor)
    // =========================================================================
    let pickReticle = null;
    let pickBanner = null;
    let pickMoveHandler = null;

    function endPicking() {
        window.__mapClickInterceptor = null;
        const m = getMap();
        if (m) m.getCanvas().style.cursor = '';
        if (pickMoveHandler) shell.removeEventListener('mousemove', pickMoveHandler);
        pickMoveHandler = null;
        pickReticle?.remove();
        pickBanner?.remove();
        pickReticle = null;
        pickBanner = null;
    }

    function startPicking({ label, sub, theme = 'flood', onPick }) {
        const m = getMap();
        if (!m) return;
        endPicking();

        pickBanner = document.createElement('div');
        pickBanner.className = `fun-pick-banner theme-${theme}`;
        pickBanner.innerHTML = `
            <span class="fun-pick-icon">${theme === 'flood' ? '<i class="bi bi-water"></i>' : '<i class="bi bi-cursor-fill"></i>'}</span>
            <span><strong>${esc(label)}</strong>${sub ? ` <span class="fun-pick-sub">${esc(sub)}</span>` : ''}</span>
            <button type="button" class="fun-pick-cancel">Cancel</button>`;
        shell.appendChild(pickBanner);
        pickBanner.querySelector('.fun-pick-cancel').addEventListener('click', endPicking);

        pickReticle = document.createElement('div');
        pickReticle.className = `fun-reticle theme-${theme}`;
        pickReticle.innerHTML = '<span class="fun-reticle-ring"></span><span class="fun-reticle-tag">SELECT AREA</span>';
        pickReticle.hidden = true;
        shell.appendChild(pickReticle);

        pickMoveHandler = (ev) => {
            if (!pickReticle) return;
            const r = shell.getBoundingClientRect();
            pickReticle.hidden = false;
            pickReticle.style.transform = `translate(${ev.clientX - r.left}px, ${ev.clientY - r.top}px)`;
        };
        shell.addEventListener('mousemove', pickMoveHandler);

        m.getCanvas().style.cursor = 'crosshair';
        window.__mapClickInterceptor = (lngLat, stateName) => {
            endPicking();
            onPick(lngLat, stateName);
        };
    }

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && window.__mapClickInterceptor) endPicking();
    });

    // =========================================================================
    // 1. FLOOD RISE SIMULATOR (rising water at a picked point)
    // =========================================================================
    let floodSim = null;

    function clearFloodSim() {
        window.__suspendCameraAlign = false;
        const m = getMap();
        if (floodSim) {
            cancelAnimationFrame(floodSim.raf);
            floodSim.badge?.remove();
            floodSim = null;
        }
        if (!m) return;
        ['sim-flood-fill', 'sim-flood-line'].forEach((id) => { if (m.getLayer(id)) m.removeLayer(id); });
        if (m.getSource('sim-flood-src')) m.removeSource('sim-flood-src');
    }

    function organicRing(lng, lat, rKm, t, seed) {
        const pts = [];
        const latDeg = rKm / 110.574;
        const lngDeg = rKm / (111.32 * Math.cos((lat * Math.PI) / 180));
        for (let i = 0; i <= 72; i++) {
            const a = (i / 72) * Math.PI * 2;
            const lobe = 1 + 0.22 * Math.sin(a * 3 + seed) + 0.12 * Math.cos(a * 5 + seed * 2 + t * 0.6) + 0.06 * Math.sin(a * 9 + t);
            pts.push([lng + Math.cos(a) * lngDeg * lobe, lat + Math.sin(a) * latDeg * lobe]);
        }
        return [pts];
    }

    function runFloodSim(lngLat, depthM = 2, placeName = 'Selected area') {
        const m = getMap();
        if (!m) return;
        clearFloodSim();
        const depth = clamp(Number(depthM) || 2, 0.3, 10);
        const maxKm = 0.7 + depth * 0.85;
        const seed = Math.random() * 6;
        window.__suspendCameraAlign = true;
        const fly = window.__runMapFlyTo || ((o) => m.flyTo(o));
        fly({ center: lngLat, zoom: clamp(13.4 - depth * 0.28, 10.4, 13.6), pitch: 48, bearing: 8, duration: 1500, essential: true });

        m.addSource('sim-flood-src', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'Polygon', coordinates: organicRing(lngLat.lng, lngLat.lat, 0.05, 0, seed) } } });
        m.addLayer({ id: 'sim-flood-fill', type: 'fill', source: 'sim-flood-src', paint: { 'fill-color': '#1D4ED8', 'fill-opacity': 0.38 } });
        m.addLayer({ id: 'sim-flood-line', type: 'line', source: 'sim-flood-src', paint: { 'line-color': '#93C5FD', 'line-width': 2.2, 'line-opacity': 0.95 } });

        const badgeEl = document.createElement('div');
        badgeEl.className = 'sim-flood-badge';
        const badge = new maplibregl.Marker({ element: badgeEl, subpixelPositioning: true }).setLngLat(lngLat).addTo(m);

        window.BanjirPowers?.speakAndSfx?.({ sfx: 'flood_siren' });
        const start = performance.now();
        const DUR = 7.5;
        floodSim = { raf: 0, badge };
        const tick = (ts) => {
            if (!floodSim) return;
            const t = (ts - start) / 1000;
            const k = smooth(0.6, DUR, t);
            const src = m.getSource('sim-flood-src');
            if (src) src.setData({ type: 'Feature', geometry: { type: 'Polygon', coordinates: organicRing(lngLat.lng, lngLat.lat, 0.05 + maxKm * k, t, seed) } });
            const lvl = depth * k;
            const tone = lvl >= 1.2 ? 'Impassable · evacuate to PPS' : (lvl >= 0.5 ? 'Cars stall · avoid roads' : 'Ankle-deep · caution');
            badgeEl.innerHTML = `<i class="bi bi-water"></i><strong class="mono">${lvl.toFixed(2)} m</strong><span>${esc(tone)}</span>`;
            if (m.getLayer('sim-flood-fill')) m.setPaintProperty('sim-flood-fill', 'fill-opacity', 0.25 + k * 0.22);
            if (t < DUR + 0.2) {
                floodSim.raf = requestAnimationFrame(tick);
            } else {
                window.__suspendCameraAlign = false;
                window.BanjirPowers?.showHudText?.(`Flood simulation · ${placeName} · ${depth.toFixed(1)} m · ~${maxKm.toFixed(1)} km spread`);
            }
        };
        floodSim.raf = requestAnimationFrame(tick);
    }

    function launchFloodSim(opts = {}) {
        const depth = Number(opts.depth_m) || 2;
        if (opts.target && Number.isFinite(Number(opts.target.lat)) && !opts.pick) {
            runFloodSim(new maplibregl.LngLat(Number(opts.target.lng), Number(opts.target.lat)), depth, opts.target.name || 'Target');
            return;
        }
        startPicking({
            label: 'Click a spot to simulate rising floodwater',
            sub: `${depth.toFixed(1)} m water level · Esc to cancel`,
            theme: 'flood',
            onPick: (lngLat, stateName) => runFloodSim(lngLat, depth, stateName || 'Selected area'),
        });
    }

    // =========================================================================
    // 2. AI MAP PINS (DeepSeek drops many labeled pins at once)
    // =========================================================================
    let aiPins = [];

    function clearAiPins() {
        aiPins.forEach((p) => p.remove());
        aiPins = [];
    }

    function dropAiPins(pins, title = '') {
        const m = getMap();
        if (!m || !Array.isArray(pins) || !pins.length) return;
        clearAiPins();
        const bounds = new maplibregl.LngLatBounds();
        pins.forEach((p, i) => {
            const lng = Number(p.lng), lat = Number(p.lat);
            if (!Number.isFinite(lng) || !Number.isFinite(lat)) return;
            const el = document.createElement('div');
            el.className = 'ai-pin';
            el.style.animationDelay = `${i * 90}ms`;
            el.innerHTML = `<span class="ai-pin-emoji">${esc(p.emoji || '📍')}</span><span class="ai-pin-label">${esc(p.label || p.name)}</span>`;
            el.title = p.note ? `${p.label || p.name}: ${p.note}` : (p.label || p.name);
            const popup = new maplibregl.Popup({ offset: 22, maxWidth: '260px' }).setHTML(
                `<strong>${esc(p.label || p.name)}</strong>${p.note ? `<div style="font-size:12px;color:#3F5B73;margin-top:2px;">${esc(p.note)}</div>` : ''}<div style="font-size:11px;color:#647F96;margin-top:3px;">${esc(p.resolved || '')}</div>`
            );
            const mk = new maplibregl.Marker({ element: el, anchor: 'bottom', subpixelPositioning: true })
                .setLngLat([lng, lat])
                .setPopup(popup)
                .addTo(m);
            aiPins.push(mk);
            bounds.extend([lng, lat]);
        });
        if (!aiPins.length) return;
        if (aiPins.length === 1) {
            (window.__runMapFlyTo || ((o) => m.flyTo(o)))({ center: bounds.getCenter(), zoom: 12.5, pitch: 0, bearing: 0, duration: 1300, essential: true });
        } else {
            m.fitBounds(bounds, { padding: { top: 150, bottom: 190, left: 90, right: 90 }, maxZoom: 12.5, pitch: 0, bearing: 0, duration: 1300 });
        }
        window.BanjirPowers?.showHudText?.(`${title || 'AI pins'} · ${aiPins.length} places`);
    }

    // =========================================================================
    // 3. AI IMAGE STUDIO (Pollinations.ai — free, open-source, no key)
    // =========================================================================
    let imageCard = null;

    function closeImageCard() {
        imageCard?.remove();
        imageCard = null;
    }

    function showAiImage(prompt, opts = {}) {
        closeImageCard();
        const clean = String(prompt || '').trim().slice(0, 400);
        if (!clean) return;
        const seed = Number(opts.seed) || Math.floor(Math.random() * 1e6);
        const wide = opts.aspect !== 'square';
        const wpx = wide ? 960 : 768;
        const hpx = wide ? 540 : 768;
        const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(clean)}?width=${wpx}&height=${hpx}&seed=${seed}&nologo=true&model=flux`;

        imageCard = document.createElement('section');
        imageCard.className = 'ai-image-card';
        imageCard.innerHTML = `
            <header class="ai-image-head">
                <span class="video-mode-badge is-mp4">AI IMG</span>
                <div class="ai-image-title text-truncate" title="${esc(clean)}">${esc(clean)}</div>
                <button type="button" class="vid-ctrl-btn" data-img-redo title="New variation"><i class="bi bi-shuffle"></i></button>
                <button type="button" class="vid-ctrl-btn vid-close" data-img-close title="Close"><i class="bi bi-x-lg"></i></button>
            </header>
            <div class="ai-image-stage" style="aspect-ratio:${wpx} / ${hpx};">
                <div class="ai-image-loading"><span class="spinner-border spinner-border-sm"></span><span>Generating image… (10–40s)</span></div>
                <img alt="${esc(clean)}" hidden>
            </div>
            <footer class="ai-image-foot">
                <span class="text-muted">Generated free with Pollinations.ai (FLUX)</span>
                <a href="${esc(url)}" target="_blank" rel="noopener" class="vid-foot-btn text-decoration-none"><i class="bi bi-box-arrow-up-right"></i><span>Open</span></a>
            </footer>`;
        shell.appendChild(imageCard);

        const img = imageCard.querySelector('img');
        const loading = imageCard.querySelector('.ai-image-loading');
        img.onload = () => { loading.remove(); img.hidden = false; };
        img.onerror = () => { loading.innerHTML = '<i class="bi bi-exclamation-triangle"></i><span>Image service is busy, try the shuffle button.</span>'; };
        img.src = url;

        imageCard.querySelector('[data-img-close]').addEventListener('click', closeImageCard);
        imageCard.querySelector('[data-img-redo]').addEventListener('click', () => showAiImage(clean, { ...opts, seed: 0 }));
    }

    window.BanjirFun = {
        launchFloodSim,
        clearFloodSim,
        dropAiPins,
        clearAiPins,
        showAiImage,
        closeImageCard,
        clearAll() {
            endPicking();
            clearFloodSim();
            clearAiPins();
            closeImageCard();
        },
    };
})();
