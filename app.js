/* Banff Park Map: Leaflet map, places list, live device location, offline shell. */
(function () {
  'use strict';

  // Rough rectangle around the park, used for the opening view and the "are you in the area" check.
  var PARK = L.latLngBounds([50.70, -117.35], [52.30, -115.15]);
  var TOWN = L.latLng(51.1784, -115.5708);

  var CATS = {
    town:  { label: 'Towns & services', color: '#4a4f6a' },
    lake:  { label: 'Lakes',            color: '#1f7fb8' },
    trail: { label: 'Trails',           color: '#2e7d4f' },
    view:  { label: 'Sights',           color: '#c97a10' },
    camp:  { label: 'Campgrounds',      color: '#7a4fa3' },
    ski:   { label: 'Ski areas',        color: '#c2413b' }
  };

  // Coordinates are approximate (good to a few hundred metres). Not for navigation.
  var PLACES = [
    ['Banff townsite', 'town', 51.1784, -115.5708, 'Shops, food, fuel, hospital'],
    ['Banff Visitor Centre', 'town', 51.1777, -115.5712, 'Parks Canada information, 224 Banff Ave'],
    ['Lake Louise village', 'town', 51.4254, -116.1773, 'Fuel, groceries, visitor centre'],
    ['Castle Junction', 'town', 51.2690, -115.9190, 'Hwy 1 / Hwy 93 South / Bow Valley Parkway'],
    ['Saskatchewan River Crossing', 'town', 51.9720, -116.7230, 'Seasonal fuel and food on the Icefields Parkway'],
    ['Park East Gate', 'town', 51.1340, -115.4080, 'Trans-Canada Highway entrance'],

    ['Lake Louise', 'lake', 51.4170, -116.2160, 'Lakeshore at the Chateau'],
    ['Moraine Lake', 'lake', 51.3217, -116.1860, 'Valley of the Ten Peaks. Shuttle access only in season'],
    ['Lake Minnewanka', 'lake', 51.2480, -115.4990, 'Day-use area and boat dock'],
    ['Two Jack Lake', 'lake', 51.2300, -115.4990, 'Picnic area with views of Mount Rundle'],
    ['Vermilion Lakes', 'lake', 51.1790, -115.6000, 'Wetlands just west of town'],
    ['Bow Lake', 'lake', 51.6690, -116.4560, 'Icefields Parkway'],
    ['Peyto Lake viewpoint', 'lake', 51.7170, -116.5070, 'Bow Summit, short uphill walk'],
    ['Waterfowl Lakes', 'lake', 51.8440, -116.6230, 'Icefields Parkway'],
    ['Herbert Lake', 'lake', 51.4600, -116.2230, 'First stop on the Icefields Parkway'],

    ['Johnston Canyon', 'trail', 51.2454, -115.8398, 'Catwalk trail to Lower and Upper Falls'],
    ['Tunnel Mountain trail', 'trail', 51.1790, -115.5560, 'Short summit hike above town'],
    ['Lake Agnes Tea House', 'trail', 51.4160, -116.2440, 'About 3.5 km up from Lake Louise'],
    ['Plain of Six Glaciers', 'trail', 51.3960, -116.2800, 'Teahouse beyond the end of Lake Louise'],
    ['Parker Ridge', 'trail', 52.1170, -117.1300, 'Short climb to a Saskatchewan Glacier view'],
    ['Mistaya Canyon', 'trail', 51.9400, -116.7180, 'Ten-minute walk to a slot canyon'],

    ['Sulphur Mountain gondola', 'view', 51.1489, -115.5550, 'Gondola base. Upper Hot Springs next door'],
    ['Banff Upper Hot Springs', 'view', 51.1508, -115.5610, 'Outdoor mineral pool'],
    ['Bow Falls', 'view', 51.1680, -115.5610, 'Below the Banff Springs Hotel'],
    ['Cave and Basin', 'view', 51.1700, -115.5890, 'National historic site'],
    ['Crowfoot Glacier viewpoint', 'view', 51.6600, -116.4280, 'Roadside pull-out'],
    ['Bankhead', 'view', 51.2290, -115.5230, 'Old coal-mining town site'],
    ['Cascade Ponds', 'view', 51.2050, -115.5350, 'Picnic area'],

    ['Tunnel Mountain campgrounds', 'camp', 51.1900, -115.5300, 'Village I, Village II and Trailer Court'],
    ['Two Jack campgrounds', 'camp', 51.2270, -115.5060, 'Main and Lakeside'],
    ['Lake Louise campground', 'camp', 51.4170, -116.1740, 'Hard-sided and tent loops'],
    ['Waterfowl Lakes campground', 'camp', 51.8420, -116.6200, 'Icefields Parkway, seasonal'],

    ['Mt Norquay', 'ski', 51.2040, -115.6060, 'Ski area and summer via ferrata'],
    ['Banff Sunshine', 'ski', 51.1150, -115.7630, 'Gondola base'],
    ['Lake Louise Ski Resort', 'ski', 51.4420, -116.1620, 'Summer gondola too']
  ].map(function (p, i) {
    return { id: i, name: p[0], cat: p[1], ll: L.latLng(p[2], p[3]), note: p[4] };
  });

  function store(key, val) {
    try {
      if (val === undefined) return JSON.parse(localStorage.getItem('banff.' + key));
      localStorage.setItem('banff.' + key, JSON.stringify(val));
    } catch (e) { return null; }
  }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmtDist(m) {
    if (m < 950) return Math.round(m / 10) * 10 + ' m';
    if (m < 20000) return (m / 1000).toFixed(1) + ' km';
    return Math.round(m / 1000) + ' km';
  }

  // ---------- Map ----------
  var map = L.map('map', {
    zoomControl: false,
    minZoom: 7,
    maxBounds: PARK.pad(0.8),
    maxBoundsViscosity: 0.6
  });
  map.fitBounds(L.latLngBounds([51.05, -116.6], [51.80, -115.35]));

  var layers = {
    street: L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }),
    topo: L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
      maxZoom: 17, subdomains: 'abc',
      attribution: 'Map data &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, SRTM | Style &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)'
    })
  };
  var layerName = store('layer') === 'topo' ? 'topo' : 'street';
  function setLayer(name) {
    Object.keys(layers).forEach(function (k) { map.removeLayer(layers[k]); });
    layers[name].addTo(map);
    layerName = name;
    store('layer', name);
    // The button names the map you would switch to.
    $('layerBtn').textContent = name === 'street' ? 'TOPO' : 'ROAD';
    if (map.getZoom() > layers[name].options.maxZoom) map.setZoom(layers[name].options.maxZoom);
  }
  setLayer(layerName);
  L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map);

  // ---------- Places ----------
  var active = store('cats') || {};
  Object.keys(CATS).forEach(function (k) { if (active[k] === undefined) active[k] = true; });

  var here = null;          // last known position (L.LatLng)
  var selected = null;
  var markers = {};

  function popupHtml(p) {
    var meta = CATS[p.cat].label;
    if (here) meta += ' · ' + fmtDist(here.distanceTo(p.ll)) + ' from you (straight line)';
    return '<b>' + esc(p.name) + '</b><br>' + esc(p.note) + '<div class="meta">' + esc(meta) + '</div>';
  }

  PLACES.forEach(function (p) {
    var m = L.marker(p.ll, {
      icon: L.divIcon({ className: '', html: '<div class="poi" style="--c:' + CATS[p.cat].color + '"></div>', iconSize: [18, 18], iconAnchor: [9, 9], popupAnchor: [0, -8] }),
      title: p.name, keyboard: false
    });
    m.bindPopup(function () { return popupHtml(p); });
    m.on('click', function () { select(p, false); });
    markers[p.id] = m;
  });

  function select(p, fly) {
    selected = p.id;
    if (fly) {
      document.body.classList.remove('panel-open');
      following = false; syncLocateBtn();
      map.flyTo(p.ll, Math.max(map.getZoom(), 13), { duration: 0.8 });
      markers[p.id].openPopup();
    }
    renderList();
  }

  function renderFilters() {
    var box = $('filters');
    box.innerHTML = '';
    Object.keys(CATS).forEach(function (k) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.id = 'chip-' + k;
      b.style.setProperty('--c', CATS[k].color);
      b.setAttribute('aria-pressed', String(!!active[k]));
      b.innerHTML = '<i></i>' + esc(CATS[k].label);
      b.addEventListener('click', function () {
        active[k] = !active[k];
        store('cats', active);
        renderFilters(); renderMarkers(); renderList();
      });
      box.appendChild(b);
    });
  }

  function renderMarkers() {
    PLACES.forEach(function (p) {
      var m = markers[p.id];
      if (active[p.cat]) { if (!map.hasLayer(m)) m.addTo(map); }
      else if (map.hasLayer(m)) map.removeLayer(m);
    });
  }

  function renderList() {
    var rows = PLACES.filter(function (p) { return active[p.cat]; });
    if (here) rows.sort(function (a, b) { return here.distanceTo(a.ll) - here.distanceTo(b.ll); });
    var ul = $('list');
    ul.innerHTML = '';
    if (!rows.length) {
      ul.innerHTML = '<li style="padding:16px;color:var(--muted);font-size:14px">Turn on a category above to see places.</li>';
      return;
    }
    rows.forEach(function (p) {
      var li = document.createElement('li');
      var b = document.createElement('button');
      b.type = 'button';
      if (p.id === selected) b.className = 'sel';
      b.innerHTML = '<span class="dot" style="--c:' + CATS[p.cat].color + '"></span>' +
        '<span><div class="name">' + esc(p.name) + '</div><div class="kind">' + esc(p.note) + '</div></span>' +
        '<span class="dist">' + (here ? fmtDist(here.distanceTo(p.ll)) : '') + '</span>';
      b.addEventListener('click', function () { select(p, true); });
      li.appendChild(b); ul.appendChild(li);
    });
  }

  // ---------- Device location ----------
  var watchId = null, following = false, firstFix = true;
  var hereMarker = null, accCircle = null, lastListAt = 0;

  function setStatus(html, warn) {
    var s = $('status');
    s.innerHTML = html;
    s.className = warn ? 'warn' : '';
  }
  var toastTimer = null;
  function toast(msg, ms) {
    var t = $('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, ms || 6000);
  }
  function syncLocateBtn() {
    $('locateBtn').setAttribute('aria-pressed', String(watchId !== null && following));
  }

  function onPosition(pos) {
    var c = pos.coords;
    here = L.latLng(c.latitude, c.longitude);
    var acc = Math.max(c.accuracy || 0, 5);

    if (!hereMarker) {
      accCircle = L.circle(here, { radius: acc, color: '#1670e8', weight: 1, fillColor: '#1670e8', fillOpacity: 0.12, interactive: false }).addTo(map);
      hereMarker = L.marker(here, {
        icon: L.divIcon({ className: '', html: '<div class="here"></div>', iconSize: [20, 20], iconAnchor: [10, 10] }),
        zIndexOffset: 1000, interactive: false, keyboard: false
      }).addTo(map);
    } else {
      hereMarker.setLatLng(here); accCircle.setLatLng(here); accCircle.setRadius(acc);
    }

    var inArea = PARK.contains(here);
    var line = '<strong>' + c.latitude.toFixed(5) + '°, ' + c.longitude.toFixed(5) + '°</strong> · ±' + Math.round(acc) + ' m';
    if (typeof c.altitude === 'number' && c.altitude !== null) line += ' · ' + Math.round(c.altitude) + ' m elev.';
    if (!inArea) line += '<br>You are about ' + fmtDist(here.distanceTo(TOWN)) + ' from Banff townsite, outside the park area.';
    setStatus(line, false);

    if (firstFix) {
      firstFix = false;
      if (inArea) { following = true; map.flyTo(here, Math.max(map.getZoom(), 14), { duration: 0.8 }); }
      else { following = false; toast('Location found, but you are outside the Banff area, so the map stays on the park. Distances in the list are from where you are.'); }
      syncLocateBtn();
    } else if (following) {
      map.panTo(here, { animate: true });
    }

    var now = Date.now();
    if (now - lastListAt > 4000) { lastListAt = now; renderList(); }
  }

  function onPositionError(err) {
    var msg;
    if (err.code === 1) {
      msg = 'Location is turned off for this app. On iPad: Settings › Privacy & Security › Location Services › Safari Websites › While Using the App, then tap the arrow again.';
      stopWatch();
    } else if (err.code === 2) {
      msg = 'Your position is not available right now. Move to open sky and it will keep trying.';
    } else {
      msg = 'Still waiting for a position fix. It will keep trying.';
    }
    setStatus(esc(msg), true);
    toast(msg, 9000);
  }

  function startWatch() {
    if (!('geolocation' in navigator)) {
      setStatus('This browser does not offer location.', true);
      return;
    }
    if (!window.isSecureContext) {
      setStatus('Location needs a secure (https) address. Open this map from its https link.', true);
      return;
    }
    firstFix = true;
    setStatus('Finding your location…', false);
    watchId = navigator.geolocation.watchPosition(onPosition, onPositionError, {
      enableHighAccuracy: true, maximumAge: 5000, timeout: 30000
    });
    syncLocateBtn();
  }
  function stopWatch() {
    if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    watchId = null; following = false; syncLocateBtn();
  }

  $('locateBtn').addEventListener('click', function () {
    if (watchId === null) { startWatch(); return; }
    if (here) {
      following = true; syncLocateBtn();
      map.flyTo(here, Math.max(map.getZoom(), 14), { duration: 0.6 });
    }
  });
  // Dragging the map stops following until the arrow is tapped again.
  map.on('dragstart', function () { if (following) { following = false; syncLocateBtn(); } });

  // ---------- Other controls ----------
  $('layerBtn').addEventListener('click', function () { setLayer(layerName === 'street' ? 'topo' : 'street'); });
  $('parkBtn').addEventListener('click', function () { following = false; syncLocateBtn(); map.flyToBounds(PARK, { duration: 0.8 }); });
  $('zoomIn').addEventListener('click', function () { map.zoomIn(); });
  $('zoomOut').addEventListener('click', function () { map.zoomOut(); });
  $('panelBtn').addEventListener('click', function () { document.body.classList.toggle('panel-open'); });
  map.on('click', function () { document.body.classList.remove('panel-open'); });

  window.addEventListener('offline', function () { toast('You are offline. Map areas you have already viewed still show; new areas stay blank.'); });
  window.addEventListener('resize', function () { map.invalidateSize(); });

  renderFilters(); renderMarkers(); renderList();

  // Ask for location straight away only if permission was already granted; otherwise wait for a tap.
  if (navigator.permissions && navigator.permissions.query) {
    navigator.permissions.query({ name: 'geolocation' }).then(function (r) {
      if (r.state === 'granted' && watchId === null) startWatch();
    }).catch(function () {});
  }

  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }
})();
