// Geometry APIs report viewport pixels. Layout and transforms use local CSS pixels.
function scaleOf(el) {
  return el.getBoundingClientRect().width / el.offsetWidth || 1;
}

const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const number = new Intl.NumberFormat('en-GB', {maximumFractionDigits: 1});
const clockFormat = new Intl.DateTimeFormat('en-GB', {timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
const dayFormat = new Intl.DateTimeFormat('en-GB', {timeZone: zone, weekday: 'short', month: 'short', day: 'numeric'});
const dateFormat = new Intl.DateTimeFormat('en-GB', {timeZone: zone, month: 'short', day: 'numeric', year: 'numeric'});
const dateTime = new Intl.DateTimeFormat('en-GB', {timeZone: zone, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'});
const preferenceKey = 'home-ops.preferences.v1';

function preferences() {
  try {
    const existing = localStorage.getItem(preferenceKey);
    return JSON.parse(existing ?? '{}') ?? {};
  } catch {
    return {};
  }
}

const iconShapes = [['original','Original'], ['circle','Circle'], ['square','Square'], ['rounded','Rounded'], ['galaxy','Galaxy'], ['ios','iOS']];

function appArtwork(app, shape = state.shape) {
  const mark = Object.hasOwn(icons,app.icon) ? app.icon : 'boxes';
  const hue = [...app.id].reduce((h,letter)=>(h*33+letter.charCodeAt(0))%360,13);
  return `<span class="adaptive" data-mask="${shape}" data-brand="symbol" style="--hue:${hue}" aria-hidden="true">${icon(mark,22)}</span>`;
}

const saved = profile.preferences?.value ?? (options.setup ? {} : preferences());
const accents = {
  Lemon:'#f4ea80', Gold:'#ffc541', Honey:'#edbd82', Tangerine:'#ff944d', Coral:'#ff9989', Poppy:'#ff6868', Raspberry:'#fb6496',
  Rose:'#f3a1c8', Orchid:'#ef89ed', Lilac:'#e2c5ff', Iris:'#bba6ff', Violet:'#a17bff', Periwinkle:'#869eff', Sky:'#89caff',
  Cyan:'#55e3fa', Turquoise:'#45d3bf', Mint:'#85dabe', Lime:'#c0e76b', Sand:'#c9b6a1', Silver:'#d5d6da', Pearl:'#fff8ef',
};
const typefaces = [['apple','System UI'],['system','Device default'],['serif','Serif'],['mono','Monospace']];
const themes = [['dark','Dark'],['light','Light'],['paper','Paper']];
const palettes = {
  dark: accents,
  light: {
    Ochre:'#705d00', Bronze:'#905014', Amber:'#994100', Clay:'#ac3618', Coral:'#bb273b', Crimson:'#ac0036', Berry:'#a61258',
    Rose:'#9a2869', Orchid:'#932386', Plum:'#762b90', Iris:'#6534b5', Violet:'#5526c0', Indigo:'#3b41ae', Cobalt:'#1553b7',
    Ocean:'#005c95', Teal:'#006366', Jade:'#026247', Forest:'#49620b', Olive:'#665039', Slate:'#43556c', Ink:'#202833',
  },
  paper: {
    Umber:'#685700', Ochre:'#764d08', Sienna:'#893c13', Rust:'#953218', Brick:'#992121', Carmine:'#941b3a', Wine:'#721a36',
    Mulberry:'#802253', Plum:'#702852', Heather:'#673675', Aubergine:'#562d68', Iris:'#503c87', Indigo:'#2f417f', Denim:'#254e7b',
    Petrol:'#145362', Pine:'#09584e', Moss:'#255637', Olive:'#465913', Sepia:'#56402f', Graphite:'#464647', Ink:'#24221d',
  },
};
// Each column in the three palettes represents the same color family.
// Migrate the active theme's old shade name without changing its position.
const families = ['Lemon','Gold','Honey','Tangerine','Coral','Poppy','Raspberry',
  'Rose','Orchid','Lilac','Iris','Violet','Indigo','Blue',
  'Cyan','Teal','Mint','Lime','Sand','Slate','Neutral'];
// The saved family identifies a swatch position. Display the active palette's shade name.
function accentName() {
  return Object.keys(palettes[state.theme])[families.indexOf(state.accent)];
}
const dotTypes = [['good','Up'], ['warn','Degraded'], ['bad','Offline'], ['muted','Unknown']];
const categoryLabels = [['icons','Icons'], ['short','Short'], ['full','Full'], ['hidden','Hidden']];
const shortLabels = {media:'Media', storage:'Storage', admin:'Admin', tools:'Tools'};
const layouts = [['shelves', 'Shelves'], ['dock', 'Dock'], ['grid', 'Grid'], ['list', 'List']];
const visibility = [['summary','Summary'],['hosts','Hosts'],['reports','Operations'],['memory','Top RAM'],['services','Services']];
const panelIds=visibility.map(([id])=>id);

// Preserve the previous spacing on both axes until adjusted.
const photoModes = [['daily','Daily'], ['fixed','Fixed'], ['off','Off']];
const dimensions = {
  windowTransparency: ['Window transparency', 0, 100, 5, 50, '%'],
  windowPhoto: ['Photo strength', 10, 100, 5, 100, '%'],
  strength: ['Photo strength', 10, 100, 5, 65, '%'],
  blur: ['Blur', 0, 24, 1, 0, 'px'],
  spacingX: ['Horizontal', 0, 200, 5, 100, '%'],
  spacingY: ['Vertical', 0, 200, 5, 100, '%'],
  contentWidth: ['Content width', 1100, 1900, 10, 1680, 'px'],
};
function appearance(saved) {
  const theme = typeof saved.theme === 'string' && Object.hasOwn(palettes, saved.theme) ? saved.theme : 'dark';
  const legacyIndex = Object.keys(palettes[theme]).indexOf(saved.accentByTheme?.[theme] ?? saved.accent);
  const selectedAccent = families.includes(saved.accentFamily) ? saved.accentFamily : families[legacyIndex] ?? 'Honey';
  const oldSpacing = Number.isInteger(saved.spacing) && saved.spacing >= 0 && saved.spacing <= 200 ? saved.spacing : 100;
  const defaultGap = saved.density === 'compact' ? Math.round(oldSpacing * 0.6 / 5) * 5 : oldSpacing;
  return {
    // Older profiles stored the default even when the slider was never touched.
    manualTransparency: saved.manualTransparency === true ||
      (saved.manualTransparency == null && Number.isInteger(saved.windowTransparency) &&
       saved.windowTransparency >= 0 && saved.windowTransparency <= 100 &&
       saved.windowTransparency !== dimensions.windowTransparency[4]),
    shape: iconShapes.some(([id]) => id === saved.shape) ? saved.shape : 'original',
    ...Object.fromEntries(Object.entries(dimensions).map(([key, [, min, max, , fallback, unit]]) => {
      const value = saved[key];
      const valid = Number.isInteger(value) && value >= min && value <= max;
      return [key, valid ? value : (key.startsWith('spacing') ? defaultGap : fallback)];
    })),
    iconSize: Number.isInteger(saved.iconSize) && saved.iconSize >= 75 && saved.iconSize <= 200 ? saved.iconSize : 100,
    labels: categoryLabels.some(([id]) => id === saved.labels) ? saved.labels : 'icons',
    layout: layouts.some(([id]) => id === saved.launcher) ? saved.launcher : 'shelves',
    theme, accent: selectedAccent,
    surface: saved.surface === 'tint' ? 'tint' : 'windows',
    photoMode: photoModes.some(([mode]) => mode === saved.photoMode) ? saved.photoMode : 'fixed',
    monochrome: saved.monochrome === true,
    typeface: typefaces.some(([key]) => key === saved.typeface) ? saved.typeface : 'apple',
    dots: Object.fromEntries(dotTypes.map(([tone]) => [tone, saved.dots?.[tone] ?? (tone !== 'good' || saved.showUp === true || options.setup)])),
    showWeather: saved.showWeather !== false,
    newTabs: saved.newTabs === true,
    panelOrder: [...new Set([...(Array.isArray(saved.panelOrder)?saved.panelOrder:[]),...panelIds])].filter(id=>panelIds.includes(id)),
    panelWidths: {...saved.panelWidths},
    hidden: new Set(Array.isArray(saved.hidden) ? saved.hidden : []),
    start: sections.some(([id]) => id === saved.start) ? saved.start : 'overview',
  };
}
const state = {
  ...appearance(saved),
  page: sections.some(([id]) => id === saved.start) ? saved.start : 'overview',
  filter: 'all', eventFilter: 'all', paletteQuery: '', paletteIndex: 0,
  apps: [],
  data: emptyTelemetry(), loading: true, refreshing: false, catalogProblem: false, catalogSource: '',
  modal: null, lastFocus: null, problem: '',
};

function save() {
  try {
    saveSection('preferences',{
      panelOrder:state.panelOrder, panelWidths:state.panelWidths,
      manualTransparency: state.manualTransparency,
      windowTransparency: state.windowTransparency, windowPhoto: state.windowPhoto,
      surface: state.surface, photoMode: state.photoMode, monochrome: state.monochrome, strength: state.strength, blur: state.blur,
      theme: state.theme, typeface: state.typeface, accentFamily: state.accent, shape: state.shape, iconSize: state.iconSize, spacingX: state.spacingX, spacingY: state.spacingY, contentWidth: state.contentWidth, dots: state.dots, start: state.start, launcher: state.layout, labels: state.labels, hidden: [...state.hidden], newTabs: state.newTabs, showWeather:state.showWeather,
    });
  } catch {
    announce('Browser storage is unavailable. Changes apply to this session.');
  }
}

function escapeHTML(value = '') {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function icon(name, size = 19) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] ?? icons.boxes}</svg>`;
}

function labelFor(key) {
  return sections.find(([id]) => key === id)?.[1] ?? 'Overview';
}

function chip(text, tone = 'muted') {
  return `<span class="ho-chip tone-${tone}"><i></i>${escapeHTML(text)}</span>`;
}

function buttonIcon(action, name, label, size = 18) {
  return `<button type="button" class="ho-icon-btn" data-action="${action}" aria-label="${label}" data-tip="${label}">${icon(name, size)}</button>`;
}

function formatDate(value, formatter = dateFormat) {
  const at = value ? new Date(value) : null;
  return at && Number.isFinite(at.valueOf()) ? formatter.format(at) : 'Unavailable';
}

function relativeDate(value) {
  if (!value) return 'Current';
  const elapsed = Math.max(0, (Date.now() - new Date(value)) / 1000);
  if (elapsed < 60) return 'Just now';
  if (elapsed < 3600) return `${Math.floor(elapsed / 60)}m ago`;
  if (elapsed < 86400) return `${Math.floor(elapsed / 3600)}h ago`;
  if (elapsed < 604800) return `${Math.floor(elapsed / 86400)}d ago`;
  return formatDate(value, dateTime);
}

function readableUptime(seconds) {
  if (!Number.isFinite(seconds)) return 'Unavailable';
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor(seconds / 3600) % 24;
  return days ? `${days}d ${hours}h` : `${hours}h ${Math.floor(seconds / 60) % 60}m`;
}

function bytes(value) {
  if (!Number.isFinite(value)) return 'Unavailable';
  const units = [['TiB', 2 ** 40], ['GiB', 2 ** 30], ['MiB', 2 ** 20], ['KiB', 2 ** 10]];
  for (const [unit, divisor] of units) {
    if (value >= divisor) return `${number.format(value / divisor)} ${unit}`;
  }
  return `${number.format(value)} B`;
}

function rate(value) {
  if (!Number.isFinite(value)) return '—';
  const kb = value * 8 / 1000;
  return kb >= 1000 ? `${number.format(kb / 1000)} Mb/s` : `${number.format(kb)} kb/s`;
}

function metric(value) {
  return Number.isFinite(value) ? `${number.format(value)}%` : '—';
}

function hostPercent(value) {
  return Number.isFinite(value) ? Math.round(value) + '%' : '—';
}

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// Keep the compositor layers, focus, scroll and in-progress meter transitions
// intact when a live reading changes. Reconcile only the inert template data.
function updateReadings(current, incoming) {
  const children = Array.from(incoming.childNodes);
  children.forEach((next, i) => {
    const old = current.childNodes[i];
    if (!old) { current.append(next); return; }
    if (old.isEqualNode(next)) return;
    if (old.nodeName !== next.nodeName || old.namespaceURI !== next.namespaceURI) {
      old.replaceWith(next);
    } else if (old.nodeType === Node.TEXT_NODE) {
      old.data = next.data;
    } else if (old.nodeType === Node.ELEMENT_NODE) {
      for (const key of old.getAttributeNames()) {
        if (!next.hasAttribute(key)) old.removeAttribute(key);
      }
      for (const attr of next.attributes) {
        if (old.getAttribute(attr.name) !== attr.value) old.setAttribute(attr.name, attr.value);
      }
      updateReadings(old, next);
    }
  });
  while (current.childNodes.length > children.length) current.lastChild.remove();
}

function usage(value, key) {
  const width = Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;
  const tone = width >= 95 ? 'bad' : width >= 85 ? 'warn' : 'aqua';
  const id = key && Number.isFinite(value) ? `data-meter="${escapeHTML(key)}"` : '';
  return `<span ${id} class="ho-meter tone-${tone}" aria-hidden="true"><span style="width:${width}%"></span></span>`;
}

function appStatus(app) {
  return appStatuses[state.data.apps[app.id]?.status] ?? appStatuses[state.loading ? 'loading' : 'unknown'];
}

function activeEvents() {
  const events = state.data.events;
  const backup = events.find(event => event.type === 'backup');
  return [...(state.data.backup.status === 'bad' && backup ? [backup] : []),
    ...events.filter(event => event.current || (!event.at && ['bad', 'warn'].includes(event.level)))];
}

function health() {
  if(options.demo)return ['Demo workspace','info'];
  const hosts = Object.values(state.data.hosts);
  const alerts = activeEvents();
  if (state.loading) return ['Checking systems', 'muted'];
  if (hosts.some(host=>host.status==='offline'))return ['Host offline','bad'];
  if (state.problem) return ['Telemetry unavailable', 'muted'];
  if (sources().some(s=>!['reachable','loading'].includes(s.status)))return ['Service needs attention','warn'];
  if (Object.values(state.data.apps).some(app=>['down','offline','degraded'].includes(app.status)) || ['bad','warn'].includes(state.data.backup.status))return ['Attention needed','warn'];
  if (options.setup && !nodes.length && !state.data.collectedAt) {
    const checked=state.apps.filter(a=>['healthy','reachable'].includes(state.data.apps[a.id]?.status));
    if (!state.apps.length && sources().length)return [sources().every(s=>s.status==='reachable')?'Services reachable':'Checking services','info'];
    if (checked.length) return [checked.length+' of '+state.apps.length+' apps reachable',checked.length===state.apps.length?'good':'info'];
    return ['No app results yet','muted'];
  }
  if (!state.data.collectedAt && nodes.length){
    const active=hosts.filter(h=>h.status==='running').length;
    return [active+' of '+nodes.length+' hosts reporting',active===nodes.length?'good':'info'];
  }
  if (alerts.length || hosts.some(host => host.status === 'degraded') ||
      Object.values(state.data.network).some(check => check?.status === 'degraded')) return ['Attention needed', 'warn'];
  const checks = [state.data.backup, ...Object.values(state.data.network)].filter(check=>check?.status);
  if(hosts.length<nodes.length||hosts.some(host=>!['healthy','running'].includes(host.status))||
      checks.some(check=>!['healthy','reachable'].includes(check.status)))return ['Partial visibility','info'];
  return hosts.length||checks.length ? ['Reporting normally','good'] : ['No checks configured','muted'];
}

function statusText() {
  if (state.refreshing && !state.loading) return 'Refreshing';
  if (state.loading) return 'Connecting to telemetry';
  if (state.problem && state.data.lastSeenAt) return 'Last sample ' + relativeDate(state.data.lastSeenAt);
  if (state.problem) return 'Telemetry unavailable';
  if (state.data.collectedAt) return (state.data.liveContainers ? 'Containers live · Metrics updated ' : 'Updated ') + relativeDate(state.data.collectedAt).toLowerCase();
  return options.setup?health()[0]:'Awaiting telemetry';
}

function announce(text) {
  const region = document.getElementById('ho-announcer');
  if (region) region.textContent = text;
}

function intro(title, description) {
  return `<div class="ho-intro"><div><h1>${title}</h1><p>${description}</p></div>
    <button class="ho-button ho-refresh" data-tip="Refresh telemetry" type="button" data-action="refresh" aria-label="Refresh telemetry" ${state.refreshing ? 'aria-busy="true"' : ''}>${icon('refresh', 15)}<span>Refresh</span></button></div>`;
}

function sectionHead(title, description = '', link = '') {
  return `<div class="ho-section-head"><div><h2>${title}</h2>${description ? `<p>${description}</p>` : ''}</div>${link}</div>`;
}

function pageLink(page, label) {
  return `<a class="ho-text-link" href="#${page}" data-nav="${page}">${label}${icon('arrow', 15)}</a>`;
}

function hostMetrics(host, id) {
  return [['CPU', host.cpu], ['Memory', host.ram], ['Storage', host.disk]].map(([name, value]) =>
    `<div class="ho-metric"><span>${name}</span>${usage(value, id + '-' + name)}<strong data-percent ${!Number.isFinite(value) ? 'aria-label="Unavailable"' : ''}>${hostPercent(value)}</strong></div>`).join('');
}

function hostCards() {
  return `<div class="ho-hosts">${nodes.map(([id, name, desc, mark, role]) => {
    const host = state.data.hosts[id] ?? {};
    const [status, tone] = appStatuses[host.status] ?? appStatuses[state.loading?'loading':'unknown'];
    return `<article class="ho-host ho-card tone-${tone}"><div class="ho-host-head">
      <span class="ho-host-icon">${icon(mark, 22)}</span><div class="ho-host-identity"><h3>${name}</h3><p>${desc}</p></div>
      ${chip(status, tone)}</div>
      <div class="ho-host-metrics">${hostMetrics(host, id)}</div>
      <div class="ho-host-footer"><span data-tip="Uptime">${icon('clock', 13)} ${readableUptime(host.uptime)}</span>
        <span class="ho-host-role">${role}</span><span class="ho-host-traffic" data-tip="Receive ${rate(host.rx)} · Transmit ${rate(host.tx)}">${icon('down', 11)}${rate(host.rx)} ${icon('up', 11)}${rate(host.tx)}</span><span class="ho-host-arrow" aria-hidden="true">${icon('external', 16)}</span></div>
      <button type="button" class="ho-host-hit" data-tip="${desc} · ${status}" data-action="host" data-value="${id}" data-focus="host-${id}" aria-label="View ${name} details"></button>
    </article>`;
  }).join('')}</div>`;
}

function empty(text, detail = '', mark = 'circle') {
  return `<div class="ho-empty">${icon(mark, 22)}<div><strong>${text}</strong>${detail ? `<p>${detail}</p>` : ''}</div></div>`;
}

function detailRow(name, value, hint = '') {
  return `<div class="ho-detail-row"><span>${name}${hint ? `<small>${hint}</small>` : ''}</span><strong>${value}</strong></div>`;
}

function opsHeader(name, mark, route, tag = 'View details') {
  return `<header class="ho-panel-heading"><span class="ho-panel-icon">${icon(mark, 19)}</span><h2>${name}</h2>
    ${route ? `<a class="ho-panel-link" href="#${route}" data-nav="${route}" aria-label="${tag}" data-tip="${tag}">${icon('external', 17)}</a>` : ''}</header>`;
}

function traffic(large = false) {
  const net = state.data.network;
  const rows = Array.isArray(net.history) ? net.history : [];
  const usable = rows.filter(point => Number.isFinite(point.rx) && Number.isFinite(point.tx));
  let chart = '<span class="ho-chart-empty">Waiting for traffic samples</span>';
  if (usable.length > 1) {
    const height = 46;
    const width = 304;
    const ceiling = Math.max(1, ...usable.flatMap(point => [point.rx, point.tx]));
    const line = key => usable.map((point, index) =>
      `${Math.round(index * width / (usable.length - 1))},${Math.round(height - 5 - (point[key] / ceiling) * (height - 11))}`).join(' ');
    chart = `<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img" aria-label="Recent receive and transmit rates">
      <path d="M0 14h304M0 30h304M0 45h304" class="ho-chart-grid"/><polyline class="ho-chart-tx" points="${line('tx')}"/>
      <polyline class="ho-chart-rx" points="${line('rx')}"/></svg>`;
  }
  return `<div class="ho-traffic ${large ? 'large' : ''}"><div class="ho-traffic-values">
    <div><span>${icon('down', 13)} Receive</span><strong>${rate(net.rx)}</strong></div>
    <div><span>${icon('up', 13)} Transmit</span><strong>${rate(net.tx)}</strong></div>
    ${large ? '<small>Interface traffic</small>' : ''}</div>
    ${large ? `<div class="ho-chart">${chart}</div>` : ''}</div>`;
}

function networkChecks(verbose = false) {
  const net = state.data.network;
  const checks = [
    ['globe', 'Internet', net.wan],
    ['network', 'DNS', net.dns],
    ['shield', 'VPN', net.vpn],
    ['lock', 'VPN routing', net.routing],
  ];
  return `<div class="ho-checks">${checks.filter(([, ,check])=>check).map(([mark, name, check]) => {
    const tone = appStatuses[check?.status]?.[1] ?? 'muted';
    let label = check?.label ?? (state.loading ? 'Checking' : 'Unavailable');
    if (check === net.wan && Number.isFinite(check?.latency)) label += ` · ${number.format(check.latency)} ms`;
    return `<div class="ho-check"><span class="ho-check-icon">${icon(mark, 15)}</span><span>${name}${verbose && check?.source ? `<small>${escapeHTML(check.source)}</small>` : ''}</span>
      ${chip(label, tone)}</div>`;
  }).join('')}</div>`;
}

function backupStatus() {
  const data = state.data.backup;
  if (data.status === 'bad') return ['Backup failed', 'bad'];
  if (data.status === 'healthy') return ['Backup verified', 'good'];
  if (data.status === 'warn') return ['Incomplete backup', 'warn'];
  return [state.loading ? 'Checking backup' : 'Backup unavailable', 'muted'];
}

function volumeRow(volume) {
  return `<div class="ho-volume"><div><strong>${escapeHTML(volume.name)}</strong><span>${bytes(volume.used)} used <i>·</i> ${bytes(volume.free)} free</span></div>
    ${usage(volume.percent, 'volume-' + volume.name)}<div><small>${escapeHTML(volume.type)}${volume.health ? ' · ' + escapeHTML(volume.health) : ''}</small><strong data-percent>${metric(volume.percent)}</strong></div></div>`;
}

function eventRows(events, compact = false) {
  if (!events.length) {
    const available = Boolean(state.data.sources.activity);
    return empty(state.loading ? 'Loading events' : available ? 'No recent events' : 'Activity unavailable',
      available ? 'No matching events in the available history.' : '', 'activity');
  }
  return `<div class="ho-events">${events.map(event => {
    const mark = event.type === 'backup' ? 'archive' : event.type === 'container' ? 'boxes' : 'warning';
    return `<div class="ho-event"><span class="ho-event-mark tone-${['bad','warn','good','info'].includes(event.level)?event.level:'muted'}">${icon(mark, 15)}</span>
      <div><strong>${escapeHTML(event.title)}</strong><small>${escapeHTML(event.detail)}</small></div>
      <time ${event.at ? `datetime="${escapeHTML(event.at)}" data-tip="${formatDate(event.at, dateTime)}"` : ''}>${compact && event.at ? relativeDate(event.at) : event.at ? formatDate(event.at, dateTime) : 'Current'}</time></div>`;
  }).join('')}</div>`;
}

function appCard(app) {
  const [status, tone] = appStatus(app);
  const key = escapeHTML(app.id);
  const check = state.data.apps[app.id];
  const hint = escapeHTML([app.description, status, check?.source, check?.probe].filter(Boolean).join(' · '));
  const dot = state.dots[tone] ? `<i class="lamp tone-${tone}" aria-hidden="true" data-action="app-info" data-value="${key}"></i>` : '';
  const text = `<span class="ho-app-icon">${appArtwork(app)}${dot}</span>
    <span class="ho-app-body"><strong>${escapeHTML(app.name)}</strong><small>${escapeHTML(app.description)}</small></span>
    `;
  const action = app.href ?
    `<a class="ho-app-link" draggable="false" aria-label="${escapeHTML(app.name)}" href="${escapeHTML(app.href)}" target="${state.newTabs ? '_blank' : app.target}" rel="noreferrer" data-focus="app-${key}">${text}</a>` :
    `<button class="ho-app-link" type="button" data-action="app-info" data-value="${key}" aria-label="${escapeHTML(app.name)}" data-focus="app-${key}">${text}</button>`;
  return `<article class="ho-app" data-name="${escapeHTML(app.name)}" aria-label="${hint}" ${state.layout === 'dock' ? '' : `data-tip="${escapeHTML(app.name)} · ${hint}"`}>${action}</article>`;
}

function filterButton(value, label, mark, selected, action = 'filter') {
  return `<button class="ho-tab ${selected ? 'selected' : ''}" type="button" data-action="${action}" data-value="${value}" data-focus="${action}-${value}" aria-pressed="${selected}">${mark ? icon(mark, 14) : ''}${label}</button>`;
}

function filteredApps() {
  if (state.filter === 'all') return state.apps;
  if (state.filter === 'issues') return state.apps.filter(app => ['bad', 'warn'].includes(appStatus(app)[1]));
  return state.apps.filter(app => app.category === state.filter);
}

function ramPanel() {
  const rows = state.data.topRam ?? [];
  const table = `<table aria-label="Top five processes by resident memory">
    <thead><tr><th>Process</th><th data-tip="CPU sample, 100% per core">CPU</th><th data-tip="Resident memory">RAM</th></tr></thead>
    <tbody>${rows.map(proc => `<tr><th scope="row" data-tip="${escapeHTML(proc.name)}">${escapeHTML(proc.name)}</th>
      <td>${metric(proc.cpu)}</td><td>${bytes(proc.rss)}</td></tr>`).join('')}</tbody>
  </table>`;
  return `<section class="ram-panel"><h2>Top RAM processes <small>${escapeHTML(state.data.processHost)}</small></h2>
    ${rows.length ? table : empty(state.loading ? 'Loading processes' : 'Process data unavailable', '', 'cpu')}</section>`;
}

function appResults() {
  if (appEditor.editing) return appEditor.rows();
  if (!state.apps.length) {
    if(boardNow()?.widgets.length || (options.setup && (nodes.length || sources().length)))return '';
    if (catalogChecked) return empty('No apps yet', 'Choose Edit apps from All apps to add a shortcut.');
    return empty(state.loading && !state.catalogProblem ? 'Loading applications' : 'Application catalog unavailable',
      state.catalogProblem ? 'Refresh to reload the app catalog.' : '', 'boxes');
  }
  const board=boardNow();
  const apps = filteredApps().filter(a=>!board || board.apps.includes(a.id));
  if (!apps.length) {
    if (state.filter === 'issues') return empty(state.problem || (state.loading ? 'Checking services' : 'No reported app failures'));
    if(board && !board.apps.length && board.widgets.length) return '';
    return empty('No matching apps');
  }
  const grid = list => `<div class="ho-app-grid ${state.layout === 'list' ? 'as-list' : ''}">${list.map(appCard).join('')}</div>`;
  if (board) {
    const byId=new Map(apps.map(app=>[app.id,app]));
    return grid(board.apps.map(id=>byId.get(id)).filter(Boolean));
  }
  if (state.filter !== 'all') return grid(apps);
  const group = ([key, label, mark]) => {
    const list = apps.filter(app => app.category === key);
    if (!list.length) return '';
    const name = escapeHTML(label);
    const content = state.labels === 'icons' ? icon(mark,16) : state.labels === 'short' ? escapeHTML(categories.some(([k,n])=>key===k&&label===n) ? shortLabels[key] : label.split(' ')[0]) : name;
    const heading = state.labels === 'hidden' ? '' : `<h2><button type="button" class="category-mark" data-name="${name}" data-action="category" data-value="${key}" aria-label="Filter by ${name}">${content}</button></h2>`;
    return `<section class="ho-app-category" aria-label="${name}">${heading}${grid(list)}</section>`;
  };
  if (state.layout === 'list') return appEditor.groups.map(group).join('');
  return `<div class="directory">${appEditor.groups.map(group).join('')}</div>`;
}

function appTools() {
  if (appEditor.editing) return appEditor.toolbar();
  const filters = [['all', 'All apps'], ['issues', 'Needs attention'], ...appEditor.groups];
  return `<div class="app-tools">
    <select id="scope" data-focus="scope" aria-label="Application category">${filters.map(([id, label]) =>
      `<option value="${id}" ${state.filter === id ? 'selected' : ''}>${escapeHTML(label)}</option>`).join('')}<hr><option value=":edit" ${state.loading?'disabled':''}>Edit apps</option>${options.workspace?'<option value=":workspace">Workspace…</option>':''}</select>
    ${boardPicker()}
    ${options.workspace?'<button class="ws-open" type="button" data-action="workspace">'+icon('grid',14)+' Workspace</button>':''}
  </div>`;
}

function appsSection() {
  return `<section class="launcher" data-labels="${state.labels}" data-layout="${state.layout}" aria-label="Applications">${appTools()}${state.page!=='overview'||boardNow()?widgetMarkup():''}<div id="ho-app-results">${appResults()}</div></section>`;
}

function detailInfrastructure() {
  return `${intro('Infrastructure', 'Resource use and availability across configured hosts.')}
    ${hostCards()}
    <section class="ho-section">${sectionHead('Host connectivity')}
      <div class="ho-card ho-wide-card"><div class="ho-data-table">
        <div class="ho-data-row ho-table-head"><span>Host</span><span>Availability check</span><span>Receive</span><span>Transmit</span></div>
        ${nodes.map(([id, name]) => {
          const host = state.data.hosts[id] ?? {};
          return `<div class="ho-data-row"><button class="ho-text-button" type="button" data-action="host" data-value="${id}">${name}</button><span>${escapeHTML(host.availability ?? 'Unavailable')}</span><span>${rate(host.rx)}</span><span>${rate(host.tx)}</span></div>`;
        }).join('')}</div></div></section>`;
}

function detailNetwork() {
  const net=state.data.network;
  const checks=['wan','dns','vpn','routing'].some(key=>net[key]);
  const trafficAvailable=Number.isFinite(net.rx)||Number.isFinite(net.tx)||net.history?.length;
  return `${intro('Network & connectivity','Connection checks and interface traffic.')}
    <div class="ho-detail-grid">
      ${checks?`<article class="ho-card ho-panel">${opsHeader('Connectivity','network')}<div class="ho-panel-body">${networkChecks(true)}</div></article>`:''}
      ${trafficAvailable?`<article class="ho-card ho-panel">${opsHeader('Network activity','activity')}<div class="ho-panel-body">${traffic(true)}</div></article>`:''}
    </div>`;
}

function detailStorage() {
  const data = state.data.backup;
  const [label, tone] = backupStatus();
  return `${intro('Storage & backups', 'Volume capacity, disk health and backup results.')}
    <div class="ho-detail-grid">${data.status?`<article class="ho-card ho-panel">${opsHeader('Backup coordinator', 'archive')}<div class="ho-panel-body ho-detailed-backup">
      <div class="ho-detail-row"><span>Latest result</span>${chip(label, tone)}</div>
      ${detailRow('Last run', formatDate(data.lastRun, dateTime))}
      ${detailRow('Last verified backup', formatDate(data.lastSuccess, dateTime))}
      ${detailRow('Latest failure', data.lastFailure ? `${formatDate(data.lastFailure.at, dateTime)} · ${escapeHTML(data.lastFailure.stage ?? 'Unknown stage')}` : 'Unavailable')}
      ${detailRow('Retention policy', Number.isFinite(data.retention) ? `Keep ${data.retention} sets` : 'Unavailable',
        Number.isFinite(data.retained) && data.retentionAt ? `${data.retained} recorded on ${formatDate(data.retentionAt)}` : '')}
      <p class="ho-panel-note">${data.source ? escapeHTML(data.source) : 'Backup coordinator telemetry unavailable.'}</p>
      ${data.monitorNote ? `<p class="ho-panel-note">${escapeHTML(data.monitorNote)}</p>` : ''}</div></article>
    `:''}${state.data.disks.length?`<article class="ho-card ho-panel">${opsHeader('Disk health', 'shield')}<div class="ho-panel-body">
      ${state.data.disks.map(disk => `<div class="ho-check"><span class="ho-check-icon">${icon('drive', 16)}</span><span>${escapeHTML(disk.name)}<small>${escapeHTML(disk.source)}</small></span>${chip(disk.status === 'bad' ? 'Failed' : disk.status === 'healthy' ? 'Passed' : 'Unavailable', appStatuses[disk.status === 'bad' ? 'down' : disk.status]?.[1] ?? 'muted')}</div>`).join('')}
      <p class="ho-panel-note">Only drives reported by your collector appear here.</p></div></article>`:''}</div>
    ${state.data.storage.length?`<section class="ho-section">${sectionHead('Pools & volumes')}
      <div class="ho-volume-grid">${state.data.storage.map(volume => `<article class="ho-card ho-volume-card">${volumeRow(volume)}</article>`).join('')}</div></section>`:''}`;
}

function detailActivity() {
  const events = state.eventFilter === 'all' ? state.data.events : state.data.events.filter(event => event.type === state.eventFilter);
  const list = [['all', 'All events'], ['service', 'Services'], ['container', 'Containers'], ['host', 'Hosts'], ['backup', 'Backups']];
  const timeline=state.data.events.length?`<article class="ho-card ho-panel">${opsHeader('Event timeline', 'activity')}<div class="ho-panel-body">
    <div class="ho-tabs ho-event-tabs">${list.map(([id, label]) => filterButton(id, label, null, id === state.eventFilter, 'events')).join('')}</div>
    ${eventRows(events)}</div></article>`:'';
  const memory=state.data.topRam?.length?ramPanel():'';
  const processes=state.data.processes.length?`<article class="ho-card ho-panel">${opsHeader('Resource-intensive processes', 'cpu')}<div class="ho-panel-body">
    <div class="ho-processes"><div class="ho-process-row ho-table-head"><span>Process</span><span>CPU</span><span>RAM</span></div>
      ${state.data.processes.map(proc => `<div class="ho-process-row"><strong data-tip="${escapeHTML(proc.name)}">${escapeHTML(proc.name)}</strong><span>${metric(proc.cpu)}</span><span>${metric(proc.ram)}</span></div>`).join('')}</div>
    <p class="ho-panel-note">CPU values come from the reporting host.</p></div></article>`:'';
  return `${intro('System activity', 'Service alerts, container events and resource usage.')}
    <div class="ho-detail-grid ho-activity-grid">${timeline}
      ${memory||processes?`<div class="process-stack">${memory}${processes}</div>`:''}
    </div>`;
}

function operations(){
  return (state.data.reports || []).map((report,index)=>({
    id:String(index), name:report.name, label:report.label, at:report.at,
    mark:Object.hasOwn(icons,report.icon)?report.icon:'journal',
    tone:['good','warn','bad','info'].includes(report.tone)?report.tone:'muted',
    details:()=>Object.entries(report.details || {}).map(([k,v])=>detailRow(escapeHTML(k),escapeHTML(v)))
  }));
}

function reportsSection() {
  if(!operations().length)return `<section class="reports"><h2>Operations</h2>${empty('No reports yet','Add reports to your telemetry feed.')}</section>`;
  return `<section class="reports"><h2>Operations</h2><div class="report-grid">${operations().map(report => {
    const description = escapeHTML(report.name + ' · ' + report.label);
    return `<button data-action="report" data-value="${report.id}" data-focus="report-${report.id}"
      data-tip="${description}" aria-label="${description}">
      ${icon(report.mark, 15)}<span>${escapeHTML(report.name)}</span>
      <span class="report-result tone-${report.tone}">${escapeHTML(report.compact ?? report.label)}</span>
    </button>`;
  }).join('')}</div></section>`;
}

function reportDialog(id) {
  const report = operations().find(item => item.id === id);
  if(!report)return dialogTitle('Report unavailable','journal');
  return `${dialogTitle(escapeHTML(report.name), report.mark)}<div class="ho-dialog-body report-body">
    ${chip(report.dialogLabel ?? report.label, report.tone)}
    ${report.at ? detailRow('Report time', formatDate(report.at, dateTime)) : ''}
    ${report.details().join('')}
  </div>`;
}


function summaryPanel(pool) {
  const {network,events}=state.data;
  const entries=[];
  function link(page,mark,label,value) {
    entries.push(`<a href="#${page}" data-nav="${page}">${icon(mark)}<span>${escapeHTML(label)}</span><b>${escapeHTML(value)}</b></a>`);
  }
  for(const [key,mark,label] of [['wan','globe','Internet'],['vpn','shield','VPN'],['dns','network','DNS']]){
    const check=network[key];
    if(check && (key!=='dns'||!network.wan))link('network',mark,label,(check.label||check.status||'Unknown')+
      (Number.isFinite(check.latency)?' · '+number.format(check.latency)+' ms':''));
  }
  if(pool)link('storage','drive',pool.name||'Storage',bytes(pool.free)+' free');
  if(events.length){
    const alerts=activeEvents().length;
    link('activity','activity','Activity',alerts+(alerts===1?' alert':' alerts'));
  }
  return entries.length?`<section class="summary-wrap"><nav class="summary" aria-label="System details">${entries.join('')}</nav></section>`:'';
}

function availablePages(){
  const d=state.data;
  const visible={overview:true,applications:true,infrastructure:nodes.length,
    network:Object.keys(d.network).length,storage:d.storage.length||d.disks.length||d.backup.status,
    activity:d.events.length||d.processes.length||d.topRam?.length};
  return sections.filter(([id])=>visible[id]||state.page===id);
}

function layoutControls(){
  return state.panelOrder.map((id,i)=>{
    const label=visibility.find(item=>item[0]===id)[1];
    return `<div class="panel-row">
      <label><input type="checkbox" data-panel="${id}" ${state.hidden.has(id)?'':'checked'}>${label}</label>
      <select data-width="${id}" aria-label="${label} width">
        ${[['auto','Auto'],['half','Half'],['full','Full']].map(([value,text])=>
          `<option value="${value}" ${(state.panelWidths[id]||'auto')===value?'selected':''}>${text}</option>`).join('')}
      </select>
      ${[-1,1].map(step=>{
        const direction=step<0?'up':'down';
        return `<button type="button" data-move="${id}" data-step="${step}" aria-label="Move ${label} ${direction}"
          ${state.panelOrder[i+step]?'':'disabled'}>${icon(direction,15)}</button>`;
      }).join('')}
    </div>`;
  }).join('');
}

function overview() {
  if (boardNow()) return appsSection();
  const {storage} = state.data;
  const pool = storage.find(volume => volume.type?.includes('pool')) ?? storage[0];
  const hosts = nodes.map(([id, name, desc, mark]) => {
    const host = state.data.hosts[id] ?? {};
    const [status, color] = appStatuses[host.status] ?? appStatuses[state.loading ? 'loading' : 'unknown'];
    const readings = [['CPU', host.cpu], ['RAM', host.ram], ['Disk', host.disk]];
    return `<button class="node" data-action="host" data-value="${id}" data-focus="host-${id}" data-tip="${desc} · ${status}" aria-label="View ${name} details, ${status}, ${readings.map(([key,value]) => key + ' ' + hostPercent(value)).join(', ')}">
      <span class="node-id">${icon(mark, 15)}${name}<i class="tone-${color}" aria-hidden="true"></i></span>
      ${readings.map(([key, value]) =>
        `<span class="node-reading"><span class="ho-sr">${key}</span><span data-percent>${hostPercent(value)}</span>${usage(value, id + '-' + key)}</span>`).join('')}
    </button>`;
  }).join('');
  const panels={
    summary:()=>summaryPanel(pool),
    hosts:()=>hosts?`<section class="machines"><h2>Hosts</h2>
      <div class="node-head" aria-hidden="true"><span>Host</span><span>CPU</span><span>RAM</span><span>Disk</span></div>
      ${hosts}</section>`:'',
    reports:()=>operations().length?reportsSection():'',
    memory:()=>state.data.topRam?.length?ramPanel():'',
    services:()=>sources().length?`<section class="service-panel"><h2>Services</h2>${widgetMarkup()}</section>`:''
  };
  const content=state.panelOrder.filter(id=>!state.hidden.has(id)).map(id=>{
    const width=['half','full'].includes(state.panelWidths[id])?state.panelWidths[id]:'auto';
    return panels[id]().replace('<section ',`<section data-panel-id="${id}" data-size="${width}" `);
  }).join('');
  return `<h1 class="ho-sr">Home Ops</h1>${appsSection()}<div class="system-lower modular">${content}</div>`;
}

function currentPage() {
  const hash = location.hash.slice(1);
  return sections.some(([id]) => id === hash) ? hash : state.start;
}

function pageContent() {
  switch (state.page) {
    case 'infrastructure': return detailInfrastructure();
    case 'applications': return intro('Applications', `${state.apps.length || '—'} configured apps across ${appEditor.groups.length} categories.`) + appsSection();
    case 'network': return detailNetwork();
    case 'storage': return detailStorage();
    case 'activity': return detailActivity();
    default: return overview();
  }
}

// Use the local calendar in the browser so DST and browser time zones don't shift the rotation.
const photoCalendar = new Intl.DateTimeFormat('en-GB', {timeZone:options.shared?'UTC':zone,year:'numeric',month:'numeric',day:'numeric'});
function photoDay() {
  const date = Object.fromEntries(photoCalendar.formatToParts(new Date()).map(p=>[p.type,p.value]));
  return Date.UTC(+date.year, date.month-1, +date.day) / 86400000;
}

let lastPhotoDay, displayedPhoto, photoMessage = '', photoRequest = 0;
let photoUrl, photoBusy = false, retryPhotoAt = 0;
const photoCache = 'home-ops-background-v1-'+(options.photos?'online':'local');
const photoKey = '/current-wallpaper';

let temporaryArtwork=false;
let wallpaperSource=profile.photo?.source||(options.photos?'online':'studio');
function photoControls() {
  const panel = document.getElementById('prefs-background');
  if (!panel) return;
  const off = state.photoMode === 'off';
  const link = panel.querySelector('#photo-source');
  if (!temporaryArtwork && wallpaperSource==='online' && displayedPhoto && !off) link.href = 'https://picsum.photos/id/' + displayedPhoto + '/2560/1440.jpg';
  else link.removeAttribute('href');
  const picker=panel.querySelector('#wallpaper-picker');
  if(picker){picker.disabled=photoBusy||off;picker.value=wallpaperSource;}
  link.hidden=temporaryArtwork||wallpaperSource!=='online';
  if(!link.hidden)link.textContent='Picsum';
  panel.querySelector('.photo-status').textContent = off ? '' : photoMessage;
  panel.querySelectorAll('input,button:not([data-action=preference])').forEach(el => el.disabled = off);
  const shuffle = panel.querySelector('[data-action=shuffle]');
  shuffle.disabled = off || photoBusy;
  shuffle.setAttribute('aria-busy',String(photoBusy));
  panel.classList.toggle('photo-off', off);
}

// Sample the fixed, cover-sized wallpaper locally. Only keep a tiny working copy.
let photoSource, field, materialFrame;
const reduceTransparency=matchMedia('(prefers-reduced-transparency: reduce)');
function scheduleMaterial() {
  if (!materialFrame) materialFrame = requestAnimationFrame(updateMaterial);
}
function preparePhoto(img) {
  const thumb = document.createElement('canvas');
  thumb.width = 384;
  thumb.height = Math.round(384 * img.height / img.width);
  thumb.getContext('2d').drawImage(img,0,0,thumb.width,thumb.height);
  photoSource = thumb;
  if(field) field.key=null;
  scheduleMaterial();
}

const toLinear=Array.from({length:256},(_,v)=>v<=10?v/3294.6:((v/255+.055)/1.055)**2.4);
const toByte=Array.from({length:4097},(_,v)=>Math.round(255*(v/4096<=.0031308 ?
  12.92*v/4096 : 1.055*(v/4096)**(1/2.4)-.055)));
function brightness(rgb,i=0){
  return .2126*toLinear[rgb[i]]+.7152*toLinear[rgb[i+1]]+.0722*toLinear[rgb[i+2]];
}
function readableAccent(hex,background){
  const dark=state.theme==='dark';
  const rgb=hex.slice(1).match(/../g).map(v=>parseInt(v,16));
  for(let step=0;step<=64;step++){
    const tint=rgb.map(v=>Math.round(v+((dark?255:0)-v)*step/64));
    const ratio=(brightness(tint)+.05)/(background+.05);
    if((dark?ratio:1/ratio)>=4.55)
      return '#'+tint.map(v=>v.toString(16).padStart(2,'0')).join('');
  }
  return hex;
}

// The slider spans 0–90% physical transparency. Keep the stored UI scale.
function displayedDimension(key) {
  if (key === 'windowTransparency' && reduceTransparency.matches && !state.manualTransparency) return 0;
  return state[key];
}

function panelTransparency(){
  return displayedDimension('windowTransparency') * .9;
}

function wallpaperField(root, width, height) {
  const zoom = Math.round(scaleOf(root)*100)/100;
  const {theme, blur, monochrome, windowPhoto} = state;
  const windowTransparency=panelTransparency();
  const key = [width,height,zoom,theme,blur,monochrome,windowPhoto,windowTransparency].join('/');
  if (field?.key === key) return field;
  const unit = Math.max(4,Math.max(width,height)/320);
  const pad = 16;
  const w = Math.ceil(width/unit)+2*pad, h = Math.ceil(height/unit)+2*pad;
  const canvas = document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  const ctx = canvas.getContext('2d');
  const scale = Math.max((width+4*blur*zoom)/photoSource.width,(height+4*blur*zoom)/photoSource.height);
  const dw=photoSource.width*scale/unit, dh=photoSource.height*scale/unit;
  ctx.drawImage(photoSource,pad+(width/unit-dw)/2,pad+(height/unit-dh)/2,dw,dh);
  const pixels=ctx.getImageData(0,0,w,h), rgb=pixels.data;
  // Extend the edge pixels, then approximate the glass blur with three box passes.
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const sx=Math.max(pad,Math.min(w-pad-2,x)), sy=Math.max(pad,Math.min(h-pad-2,y));
    if(x!==sx || y!==sy) rgb.copyWithin(4*(y*w+x),4*(sy*w+sx),4*(sy*w+sx+1));
  }
  // At the clear end of the slider, preserve structure in the photo.
  const frost=12-9*(windowTransparency/100)**3;
  const radius=Math.max(1,Math.round(Math.hypot(frost,blur)*zoom/unit));
  const temp=new Uint8ClampedArray(rgb.length);
  function smooth(src,dst,lines,length,step,stride) {
    for(let l=0;l<lines;l++) for(let c=0;c<3;c++){
      const start=l*stride+c;
      let sum=src[start]*radius;
      for(let k=0;k<=radius;k++) sum+=src[start+k*step];
      for(let i=0;i<length;i++){
        dst[start+i*step]=sum/(2*radius+1);
        sum+=src[start+Math.min(length-1,i+radius+1)*step]-src[start+Math.max(0,i-radius)*step];
      }
    }
  }
  for(let pass=0;pass<3;pass++){
    smooth(rgb,temp,h,w,4,4*w);
    smooth(temp,rgb,w,h,4*w,4);
  }
  const colors=getComputedStyle(root);
  const base=colors.getPropertyValue('--bg').trim(), matte=theme==='dark'?'#0d1118':colors.getPropertyValue('--card').trim();
  const dark=theme==='dark';
  let worst=dark?0:1;
  const backdrop=[], coating=[];
  for(let c=0;c<3;c++){
    const bg=parseInt(base.slice(1+2*c,3+2*c),16);
    const coat=matte==='#fff'?255:parseInt(matte.slice(1+2*c,3+2*c),16);
    backdrop.push(bg); coating.push(coat);
  }
  const clear=Math.max(0,(windowTransparency-65)/35);
  const corrected=new Uint8ClampedArray(3);
  const coatLight=brightness(coating);
  const coatRGB=coating.map(v=>toLinear[v]);
  for(let i=0;i<rgb.length;i+=4){
    const gray=.2126*rgb[i]+.7152*rgb[i+1]+.0722*rgb[i+2];
    for(let c=0;c<3;c++){
      const photo=monochrome?gray:gray+(1.1-windowTransparency/1000)*(rgb[i+c]-gray);
      const mixed=backdrop[c]+(photo-backdrop[c])*windowPhoto/100;
      rgb[i+c]=coating[c]+(mixed-coating[c])*windowTransparency/100;
    }
    rgb[i+3]=255;
    // Smoothly compress highlights in Dark and shadows in Light/Paper.
    // Mix in linear light so colored wallpapers keep their hue and detail.
    const light=brightness(rgb,i);
    // Keep compatible tones untouched. At the opposite extreme, reserve
    // just enough luminance separation for the secondary text palette.

    const target=dark ? .135*light**.28 : (.365-.08*clear)+(.23-.065*clear)*Math.sqrt(light);
    let value=light;
    if(dark ? light>target : light<target){
      const blend=(target-light)/(coatLight-light);
      for(let c=0;c<3;c++){
        const v=toLinear[rgb[i+c]];
        // Match the open areas of the glass everywhere, independent of content.
        corrected[c]=toByte[Math.round(4096*(v+(coatRGB[c]-v)*blend))];
        rgb[i+c]=corrected[c]+clear*(rgb[i+c]-corrected[c]);
      }
      value=brightness(corrected);
    }
    worst=dark?Math.max(worst,value):Math.min(worst,value);
  }
  ctx.putImageData(pixels,0,0);
  return field={key,canvas,worst,unit,pad,w,h};
}

function updateMaterial(){
  materialFrame=0;
  const root=document.getElementById('home-ops');
  const active=photoSource && state.surface==='windows' && panelTransparency()>0;
  root.toggleAttribute('data-panel-photo',!!active);
  const clear=active && panelTransparency()>65;
  root.toggleAttribute('data-clear-glass',!!clear);
  const view=root.querySelector('.wallpaper').getBoundingClientRect();
  const map=active && wallpaperField(root,view.width,view.height);
  // Share one viewport-aligned texture. Window clips scroll with the page;
  // their fixed contents never depend on scroll events or per-panel geometry.
  if(map && !map.ready){
    const zoom=scaleOf(root);
    root.style.setProperty('--panel-photo','url('+map.canvas.toDataURL()+')');
    root.style.setProperty('--panel-size',map.w*map.unit/zoom+'px '+map.h*map.unit/zoom+'px');
    root.style.setProperty('--panel-bleed',-map.pad*map.unit/zoom+'px');
    map.ready=true;
  }else if(!map && root.style.getPropertyValue('--panel-photo')){
    for(const prop of ['--panel-photo','--panel-size','--panel-bleed'])root.style.removeProperty(prop);
    field=null;
  }
  // Use one accent shade across all windows, leaving the saved swatch intact.
  const accent=palettes[state.theme][accentName()];
  const adjusted=state.surface==='tint' ? readableAccent(accent,state.theme==='dark' ? .105 : .55)
    : map ? readableAccent(accent,map.worst) : accent;
  if(root.style.getPropertyValue('--panel-accent')!==adjusted)
    root.style.setProperty('--panel-accent',adjusted);
}

// Only the latest successful download is kept, including across reloads and outages.
async function showPhoto(response, request) {
  const id = response.headers.get('X-Photo-Id');
  if (!/^[0-9]{1,6}$/.test(id)) throw Error('Invalid photo');
  const src = URL.createObjectURL(await response.blob());
  const img = new Image();
  img.src = src;
  try {
    await img.decode();
    if (request !== photoRequest) return;
    const root = document.getElementById('home-ops');
    root.style.setProperty('--wallpaper', 'url("' + src + '")');
    root.dataset.photo = id;
    preparePhoto(img);
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    photoUrl = src;
    displayedPhoto = id;
  } finally {
    if (photoUrl !== src) URL.revokeObjectURL(src);
  }
}

async function loadPhoto(shuffle = false, source = '') {
  const request = ++photoRequest;
  const root = document.getElementById('home-ops');
  const today = photoDay();
  lastPhotoDay = today;
  photoMessage = '';
  retryPhotoAt = 0;
  if (state.photoMode === 'off') {
    photoSource=null; scheduleMaterial();
    root.removeAttribute('data-photo');
    root.style.removeProperty('--wallpaper');
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    photoUrl = displayedPhoto = null;
    photoBusy = false;
    photoControls();
    return;
  }
  photoBusy = true;
  photoMessage = 'Loading photo…';
  photoControls();
  try {
    let cache;
    try { if (!options.protected || !options.shared) cache = await window.caches.open(photoCache); } catch {}
    let preferred='';
    if (!options.shared && !shuffle) {
      try {
        const last=JSON.parse(localStorage.getItem(photoCache));
        if (last && (state.photoMode==='fixed' || last.day===today)) preferred=last.id;
      } catch {}
    }
    if (!shuffle) {
      try {
        const cached = await cache?.match(photoKey);
        if (cached && request === photoRequest) {
          if (options.shared && profile.migrate && !profile.photo?.id &&
              (state.photoMode==='fixed' || Number(cached.headers.get('X-Photo-Day'))===today))
            preferred=cached.headers.get('X-Photo-Id') || '';
          if (cached.headers.get('X-Photo-Id') !== displayedPhoto && (!options.shared ||
              !profile.photo?.id || cached.headers.get('X-Photo-Id')===profile.photo.id)) await showPhoto(cached, request);
          if (!options.shared && (state.photoMode === 'fixed' || Number(cached.headers.get('X-Photo-Day')) === today)) {
            photoMessage = '';
            return;
          }
        }
      } catch { /* Fetch again if the browser discarded a cached image. */ }
      if (!options.shared && state.photoMode === 'fixed' && displayedPhoto) { photoMessage = ''; return; }
    }
    if (request !== photoRequest) return;
    const response = await fetch('/api/background', {cache:'no-store',signal:AbortSignal.timeout(22000),
      method:options.shared?'POST':'GET',
      headers:{'X-Home-Ops':'photo','X-Previous-Photo':displayedPhoto || '',
        'X-Wallpaper-Source':source,'X-Photo-Mode':shuffle?'shuffle':state.photoMode,'X-Photo-Day':String(today),'X-Preferred-Photo':preferred}});
    if (!response.ok) throw Error('Provider unavailable');
    const stored = response.clone();
    await showPhoto(response, request);
    if(request===photoRequest){
      wallpaperSource=source||profile.photo?.source||wallpaperSource;
      temporaryArtwork=wallpaperSource==='online' && response.headers.get('Content-Type')?.startsWith('image/svg');
      if(temporaryArtwork){
        photoMessage='Photos offline. Showing artwork until the next retry.';
        retryPhotoAt=Date.now()+15*60000;
        return;
      }
      if(options.shared)profile.photo={...profile.photo,id:displayedPhoto,source:wallpaperSource};
    }
    if (request !== photoRequest) return;
    photoMessage = '';
    let remembered=false;
    if (!options.shared) {
      try {
        localStorage.setItem(photoCache,JSON.stringify({id:displayedPhoto,day:today}));
        remembered=true;
      } catch {}
    }
    try {
      await cache?.put(photoKey, new Response(stored.body, {headers:{
        'Content-Type':stored.headers.get('Content-Type'),'X-Photo-Id':displayedPhoto,'X-Photo-Day':String(today)}}));
    } catch { if (!options.shared && !remembered) photoMessage = 'Photo storage unavailable. This photo is temporary.'; }
  } catch {
    if (request !== photoRequest) return;
    photoMessage = displayedPhoto ? 'Couldn’t fetch a new photo. Keeping the current one.' : 'Photo unavailable. Try Shuffle.';
    if (!shuffle || temporaryArtwork) retryPhotoAt = Date.now() + 15 * 60000;
  } finally {
    if (request === photoRequest) {
      photoBusy = false;
      photoControls();
    }
  }
}

function checkPhotoDay() {
  if (document.hidden || photoBusy || state.photoMode === 'off') return;
  if ((state.photoMode === 'daily' && photoDay() !== lastPhotoDay) ||
      (retryPhotoAt && Date.now() >= retryPhotoAt)) loadPhoto();
}


function sectionLinks(){
  return availablePages().map(([id,label,mark])=>{
    const symbol=id==='overview'
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M3 10 12 2.8 21 10v9.5a1.5 1.5 0 0 1-1.5 1.5H15v-7H9v7H4.5A1.5 1.5 0 0 1 3 19.5Z"/></svg>'
      : icon(id==='applications'?'grid':mark,18);
    return `<a href="#${id}" data-nav="${id}" aria-label="${label}" ${state.page===id?'aria-current="page"':''}>${symbol}<span aria-hidden="true">${({storage:'Storage',applications:'Apps',infrastructure:'Hosts'}[id] || label)}</span></a>`;
  }).join('');
}

function markup() {
  return `<div class="wallpaper" aria-hidden="true"></div><a class="ho-skip" href="#ho-main">Skip to content</a>
    <header class="bar"><i class="panel-glass" aria-hidden="true"></i><div class="bar-inner">
      <a class="wordmark" href="#overview" data-nav="overview"><svg width="33" height="33" viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 16 18 4l14 12v14H4z"/><path d="M11 18h14M11 24h14" stroke-dasharray="1 5 9"/></svg><span>HOME <b>OPS</b></span></a>
      <button class="ho-menu-btn" type="button" data-action="menu" aria-haspopup="dialog" aria-label="Show sections">${icon('grid',18)}</button>
      ${options.demo?'<span class="demo-tag">Demo</span>':''}
      <button ${options.weather?'':'hidden'} id="wx-header" data-action="weather" aria-label="Weather" aria-haspopup="dialog"></button>
      <time id="ho-time"></time>
      <div class="actions">
        <button class="command-trigger" data-tip="Search" data-action="palette" aria-label="Search apps or commands (Ctrl+K)">${icon('search', 17)}</button>
        <button class="alerts" data-action="notifications" aria-label="Notifications">${icon('bell', 17)}<span id="ho-global-status"></span></button>
        ${buttonIcon('settings', 'settings', 'Settings')}
      </div>
    </div></header>
    <main class="ho-main" id="ho-main" tabindex="-1" aria-busy="true"></main>
    <footer class="ho-credit">
      <a href="https://github.com/afshinsb" target="_blank" rel="noopener noreferrer" aria-label="By Afshin Saberi on GitHub" title="Afshin Saberi on GitHub">
        by <svg aria-hidden="true" width="13" height="13" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82A7.65 7.65 0 0 1 8 3.86c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg> @afshinsb
      </a>
    </footer>
    <dialog class="ho-dialog" id="ho-dialog" aria-labelledby="ho-dialog-title"><div id="ho-dialog-inner"></div></dialog>
    <span class="ho-sr" id="ho-announcer" aria-live="polite"></span>`;
}

function clock() {
  const time = document.getElementById('ho-time');
  if (!time) return;
  const date = new Date();
  const minute = date.toISOString().slice(0,16);
  if (time.dateTime !== minute + 'Z') {
    time.dateTime = minute + 'Z';
    time.innerHTML = `<span>${dayFormat.format(date)}</span><strong>${clockFormat.format(date)}</strong>`;
  }
  time.dataset.tip = 'Local time · ' + statusText();
}

function paint({preserveFocus = true, live = false} = {}) {
  if (live && appEditor.dragging) return;
  const main = document.getElementById('ho-main');
  const prior = document.activeElement;
  const focus = preserveFocus && main.contains(prior) ? prior.dataset.focus : null;

  if (main.ariaBusy !== String(state.loading)) main.setAttribute('aria-busy', String(state.loading));
  const frame = document.createElement('template');
  frame.innerHTML = `${state.problem ? `<div class="ho-connection-note" role="status">${icon('circle', 17)}<span>${escapeHTML(state.problem)}. The app launcher is still available.</span></div>` : ''}${pageContent()}`;
  for(const panel of frame.content.querySelectorAll('.launcher,.summary,.system-lower>section,.ho-card,.ho-intro,.process-stack>.ram-panel,.ho-connection-note,.ho-section-head')){
    const glass=document.createElement('i');
    glass.className='panel-glass';
    glass.setAttribute('aria-hidden','true');
    panel.append(glass);
  }
  if (live && preserveFocus) updateReadings(main, frame.content);
  else main.replaceChildren(frame.content);
  if (focus && !prior.isConnected) {
    const replacement = [...main.querySelectorAll('[data-focus]')].find(element => element.dataset.focus === focus);
    replacement?.focus({preventScroll: true});

  }
  const [healthLabel, healthTone] = health();
  const status = document.getElementById('ho-global-status');
  const count = activeEvents().length;
  const badge = String(count || (healthTone === 'good' ? '✓' : '–'));
  if (status.textContent !== badge) status.textContent = badge;
  if (status.className !== 'tone-' + healthTone) status.className = 'tone-' + healthTone;
  const notifications = document.querySelector('[data-action="notifications"]');
  const labelText = count ? `Notifications (${count} active)` : 'Notifications, ' + healthLabel;
  if (notifications.dataset.tip !== healthLabel) notifications.dataset.tip = healthLabel;
  if (notifications.getAttribute('aria-label') !== labelText) notifications.setAttribute('aria-label', labelText);
  if (live) return;
  const pageLabel = sections.find(([key]) => key === state.page)?.[1] ?? 'Overview';
  const trigger = document.querySelector('.ho-menu-btn');
  trigger.setAttribute('aria-label','Show sections, current page ' + pageLabel);
  trigger.dataset.tip='Sections · ' + pageLabel;
  const root = document.getElementById('home-ops');
  root.querySelector('#wx-header').hidden=!options.weather||!state.showWeather;
  if (root.dataset.surface !== state.surface) root.dataset.surface = state.surface;
  if (root.dataset.typeface !== state.typeface) root.dataset.typeface = state.typeface;
  applyIconSize(root);
  applySpacing(root);
  const accent = palettes[state.theme][accentName()];
  if (root.dataset.theme !== state.theme) {
    root.dataset.theme = state.theme;
    document.documentElement.dataset.opsTheme = state.theme;
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = getComputedStyle(root).getPropertyValue('--bg').trim();
  }
  root.style.setProperty('--aqua', accent);
  {
    const favicon = document.querySelector('link[rel="icon"]');
    const path = '/mark.svg?accent=' + accent.slice(1) + '&theme=' + state.theme;
    if (favicon && favicon.getAttribute('href') !== path) favicon.href = path;
  }
  const label = root.querySelector('#accent-name');
  if (label) label.textContent = accentName();
  clock();
}

function navigate(page, {focus = true} = {}) {
  if (!sections.some(([id]) => page === id)) return;
  appEditor.leave();
  const different = state.page !== page;
  state.page = page;
  if (location.hash !== '#' + page) history.pushState(null, '', '#' + page);
  paint({preserveFocus: !different});
  if(state.modal==='sections')closeDialog();
  if (different) window.scrollTo({top: 0, behavior: 'instant'});
  if (focus) document.getElementById('ho-main').focus({preventScroll: true});
}

function aboutWindow() {
  const release='https://github.com/afshinsb/home-ops/releases/latest';
  return `<div class="about-body">
      <div class="about-mark" aria-hidden="true"></div>
      <h2 id="about-title">HOME OPS</h2>
      <p class="about-author">by <strong>Afshin Saberi</strong></p>
      <div class="about-links"><a class="about-profile" href="https://github.com/afshinsb" target="_blank" rel="noopener noreferrer">@afshinsb</a>
        <a class="about-site" href="https://theafshin.com/" target="_blank" rel="noopener noreferrer">${icon('globe',14)}theafshin.com</a></div>
      <div class="about-release">
        <div><span>Installed</span><strong>v${escapeHTML(options.version)}</strong></div>
        <div><span>Latest</span><a href="${release}" target="_blank" rel="noopener noreferrer"><strong>${options.updates?'Checking…':'View releases'}</strong>${icon('external',13)}</a></div>
      </div>
      <div class="release-tools"><span role="status">${options.updates?'':'Check for updates'}</span>
        <button type="button" data-action="check-now" aria-label="Check for updates" title="Check for updates">${icon('refresh',15)}</button></div>
    </div>
  `;
}

async function checkRelease(dialog, manual=false) {
  const button=dialog.querySelector('[data-action=check-now]');
  if (button.disabled) return;
  button.disabled=true;
  const stamp=dialog.querySelector('.release-tools span');
  stamp.textContent='Checking…';
  const row=dialog.querySelector('.about-release');
  const link=row.querySelector('a');
  row.dataset.status='checking';
  const version=link.querySelector('strong');
  try {
    const response=await fetch('/api/release',{headers:{'X-Home-Ops':manual?'release-now':'release'},signal:AbortSignal.timeout(6500)});
    if (!response.ok) throw Error();
    const {latest,newer,checkedAt}=await response.json();
    if (!/^v\d+\.\d+\.\d+$/.test(latest) || typeof newer!=='boolean') throw Error();
    row.dataset.status=newer?'new':'current';
    version.textContent=latest;
    stamp.textContent=newer?'Update available':'Up to date';
    stamp.title=checkedAt?'Checked '+new Date(checkedAt).toLocaleString():'';
    link.href='https://github.com/afshinsb/home-ops/releases/tag/'+latest;
    link.title='View latest release on GitHub';
  } catch {
    row.dataset.status='unknown';
    version.textContent='View releases';
    link.href='https://github.com/afshinsb/home-ops/releases/latest';
    stamp.textContent='Check unavailable';
    stamp.title='';
  } finally { button.disabled=false; }
}

function dialogTitle(title, mark, tabs = '') {
  return `<div class="ho-dialog-head"><div><span class="ho-panel-icon">${icon(mark, 20)}</span><h2 id="ho-dialog-title">${title}</h2></div>${tabs}${buttonIcon('close', 'close', 'Close', 19)}</div>`;
}

function choices(key, options) {
  return options.map(([value, name]) =>
    `<button type="button" data-action="preference" data-focus="${key}-${value}" data-value="${key}/${value}" aria-pressed="${state[key] === value}">${key === 'theme' ? icon(value,14) : ''}${name}</button>`).join('');
}

function dimensionControl(key) {
  const [label,min,max,step,,unit] = dimensions[key];
  return `<div class="ho-setting icon-adjust"><label for="${key}"><strong>${label}</strong></label>
    <div class="icon-controls"><input type="range" id="${key}" min="${min}" max="${max}" step="${step}" value="${displayedDimension(key)}">
    <output for="${key}">${displayedDimension(key)}${unit}</output>
    <button type="button" data-action="reset-dimension" data-value="${key}" aria-label="Reset ${label}">${icon('reset',14)}</button></div></div>`;
}

function tintRanges(root) {
  for (const input of root.querySelectorAll('.icon-controls input[type=range]')) {
    const value = (input.valueAsNumber - Number(input.min)) / (input.max - input.min);
    input.style.setProperty('--fill', (value * 100) + '%');
    input.setAttribute('aria-valuetext', input.value + (dimensions[input.id]?.[5] === 'px' ? ' pixels' : '%'));
  }
}

function applySpacing(root) {
  scheduleMaterial();
  tintRanges(root);
  root.style.setProperty('--window-alpha', (100 - panelTransparency()) / 100);
  // Popovers float above text and icons, so keep a little more tint at the clear end.
  const amount = displayedDimension('windowTransparency') / 100;
  root.toggleAttribute('data-solid-popovers', amount === 0);
  root.style.setProperty('--popover-alpha', 1 - amount ** .5 * (state.theme === 'dark' ? .67 : .58));
  root.style.setProperty('--photo-strength', (state.surface === 'windows' ? state.windowPhoto : state.strength) / 100);
  root.style.setProperty('--photo-blur', state.blur + 'px');
  root.style.setProperty('--spacing-x', state.spacingX / 100);
  root.style.setProperty('--spacing-y', state.spacingY / 100);
  root.style.setProperty('--content-width', (state.contentWidth / 1.25) + 'px');
  for (const [key, spec] of Object.entries(dimensions)) {
    const output = root.querySelector(`output[for="${key}"]`);
    if (output) output.textContent = displayedDimension(key) + spec[5];
  }
  if (state.modal === 'settings') scheduleIconPreview();
}

// Use the actual icon centers, including label widths, controls and wrapping.
let previewFrame;
function scheduleIconPreview() {
  cancelAnimationFrame(previewFrame);
  previewFrame = requestAnimationFrame(updateIconPreview);
}

function updateIconPreview() {
  const preview = document.querySelector('#ho-dialog[open] .size-preview');
  if (!preview?.offsetWidth) return;
  const main = document.getElementById('ho-main');
  if (!state.apps.length) return;
  // Measure the actual launcher, including category gutters, wrapping and label widths.
  let launcher = main.querySelector('.launcher .directory')?.closest('.launcher');
  let sample;
  if (!launcher) {
    sample = document.createElement('div');
    sample.className = 'launcher preview-measure';
    sample.dataset.layout = state.layout;
    sample.dataset.labels = state.labels;
    sample.style.width = main.clientWidth + 'px';
    sample.inert = true;
    const filter = state.filter;
    state.filter = 'all';
    sample.innerHTML = appResults();
    state.filter = filter;
    preview.closest('.settings-body').append(sample);
    launcher = sample;
  }
  const scale = scaleOf(preview);
  const points = [...launcher.querySelectorAll('.ho-app')].map(card => {
    const el = card.querySelector('.ho-app-icon');
    const rect = el.getBoundingClientRect();
    const label = card.querySelector('strong').getBoundingClientRect();
    return {x:rect.x / scale, y:rect.y / scale, size:rect.width / scale, name:card.dataset.name, art:el.firstElementChild.outerHTML,
      gap:(label.x - rect.right) / scale, width:label.width / scale};
  });
  sample?.remove();
  const first = points[0];
  if (!first) return;
  const next = points.find(p => p.y > first.y + first.size * .7);
  const rows = [first, next].filter(Boolean);
  const limit = state.layout === 'dock' ? 4 : state.layout === 'list' ? 1 : 2;
  const shown = rows.flatMap(row => points.filter(p => Math.abs(p.y-row.y) < first.size * .45).slice(0, limit));
  const width = Math.max(...shown.map(p => p.x - first.x + p.size + (p.width ? p.gap + p.width : 0)));
  const height = Math.max(...shown.map(p => p.y - first.y + p.size));
  const ratio = Math.min(1,(preview.clientWidth-12)/width,(preview.clientHeight-10)/height);
  preview.innerHTML = `<div class="preview-plane" style="width:${width}px;height:${height}px;transform:translate(-50%,-50%) scale(${ratio})">` +
    shown.map(point => `<span class="preview-item" style="left:${point.x-first.x}px;top:${point.y-first.y}px;gap:${Math.max(0,point.gap)}px">
      ${point.art}${point.width ? escapeHTML(point.name) : ''}</span>`).join('') + '</div>';
}

function applyIconSize(root) {
  scheduleMaterial();
  tintRanges(root);
  root.style.setProperty('--icon-scale', state.iconSize / 100);
  root.toggleAttribute("data-large-icons", state.iconSize > 150);
  const output = root.querySelector('#icon-percent');
  if (output) output.textContent = state.iconSize + '%';
  const preview = root.querySelector('.size-preview');
  if (preview) preview.dataset.layout = state.layout;
  if (state.modal === 'settings') scheduleIconPreview();
}

function accentButtons() {
  return Object.entries(palettes[state.theme]).map(([name, color], index) =>
        `<button type="button" style="--swatch:${color}" data-tip="${name}" aria-label="${name}" aria-pressed="${state.accent === families[index]}" data-action="preference" data-value="accent/${families[index]}">${icon('check', 14)}</button>`).join('');
}

const settingsGroups=[
  ['Personalization',[
    ['appearance','Appearance','shapes','#8257d7','theme light dark paper accent color font typeface '+families.join(' ')],
    ['background','Wallpaper','film','#268ab4','background online photos picsum studio artwork upload personal blur rotation daily shuffle monochrome windows transparency tint'],
    ['icons','App Icons','grid','#d66b33','shape spacing horizontal vertical size scale']
  ]],
  ['Dashboard',[
    ['apps','Launcher','boxes','#4878d8','setup wizard discover import apps layout category labels open links tabs width start page shelves dock grid list'+(options.weather?' weather city cities locations forecast temperature':'')],
    ['overview','Overview & Status','activity','#178c73','panels show hide widgets health dots indicators']
  ]],
  ['Administration',[
    ['account','Account & Security','shield','#566dd2','admin password sign out login logout credentials'],
    ['guests','Guest Permissions','globe','#168c92','admin sharing permissions links preview access private'],
    ['sessions','Sessions','clock','#7866ba','admin browser device expiry revoke sign out activity']
  ]],
  ['General',[['about','About','circle','#707886','home ops credits version github update release afshin']]]
].filter(([group])=>options.protected || group!=='Administration');
const settingsPages=settingsGroups.flatMap(([,pages])=>pages);
const narrowSettings=matchMedia('(max-width:700px) and (orientation:portrait), (max-width:560px)');
function settingsDialog(){
  const navigation=settingsGroups.map(([name,items])=>`<section><h3>${name}</h3><div>
    ${items.map(([key,label,mark,color])=>`<button type="button" data-pref="${key}"><i style="--badge:${color}">${key==='about'?'<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"/><path d="M12 10v7m0-11v2"/></svg>':icon(mark,16)}</i><span>${label}</span><b aria-hidden="true">›</b></button>`).join('')}
    </div></section>`).join('');
  return `<div class="pref-frame settings-body">
    <aside><header><h2 id="ho-dialog-title">Settings</h2>${buttonIcon('close','close','Close settings',18)}</header>
      <label class="pref-find">${icon('search',16)}<input type="search" placeholder="Search settings" aria-label="Search settings" autocomplete="off"></label>
      <nav aria-label="Settings categories">${navigation}<p hidden>No matching settings</p></nav>
    </aside>
    <div class="pref-detail">
      <header><button type="button" class="pref-back" aria-label="Back to Settings">‹ <span>Settings</span></button>
        <h2 tabindex="-1"></h2>${buttonIcon('close','close','Close settings',18)}</header>
      <div class="pref-content">
    <div class="pref-page" id="prefs-appearance" hidden>
    <div class="ho-setting"><strong>Theme</strong><div class="ho-segment" role="group" aria-label="Theme">${choices('theme',themes)}</div></div>
    <div class="pref-colors"><div><strong>Accent color</strong><span id="accent-name">${accentName()}</span></div>
      <div class="swatches" role="group" aria-label="Accent color">${accentButtons()}</div></div>
    <label class="ho-setting typeface-setting"><strong>Font</strong>
      <select id="ho-typeface" aria-label="Dashboard font">${typefaces.map(([id, name]) =>
        `<option value="${id}" data-typeface="${id}" ${state.typeface === id ? 'selected' : ''}>${name}</option>`).join('')}</select>
    </label>
    </div><div class="pref-page" id="prefs-icons" hidden>
    <div class="ho-setting shape-setting"><strong>Icon shape</strong>
      <div class="shape-options" role="group" aria-label="Icon shape">${iconShapes.map(([id, name]) =>
        `<button type="button" data-action="preference" data-value="shape/${id}" aria-pressed="${id === state.shape}"><span>${id === 'original' ? icon('shapes',21) : `<i class="adaptive" data-mask="${id}" aria-hidden="true"></i>`}</span>${name}</button>`).join('')}</div>
    </div>
    <div class="spacing-preview" role="group" aria-label="Icon spacing">
      <div aria-hidden="true" class="size-preview" data-layout="${state.layout}"></div>
      ${dimensionControl('spacingX')}${dimensionControl('spacingY')}
    <div class="ho-setting icon-adjust"><label for="icon-size"><strong>Icon size</strong></label>
      <div class="icon-controls">
      <input type="range" id="icon-size" min="75" max="200" step="5" value="${state.iconSize}">
      <output id="icon-percent" for="icon-size">${state.iconSize}%</output>
      <button type="button" data-action="reset-size" aria-label="Reset app icon size" data-tip="Reset size">${icon('reset',14)}</button></div></div>
    </div></div>
    <div class="pref-page" id="prefs-apps" hidden>
      ${options.workspace?'<div class="ho-setting"><strong>Setup</strong><button type="button" class="extra-control" id="run-setup">Open setup wizard ›</button></div>':''}
    ${dimensionControl('contentWidth')}
    <div class="ho-setting"><strong>Layout</strong>
    <div class="ho-segment">${choices('layout', layouts)}</div></div>
    <div class="ho-setting"><strong>Category labels</strong>
    <div class="ho-segment" role="group" aria-label="Category labels">${choices('labels', categoryLabels)}</div></div>
    <label class="ho-setting"><strong>Open apps in a new tab</strong><input type="checkbox" id="open-tabs" role="switch" ${state.newTabs ? 'checked' : ''}></label>
    <label class="ho-setting"><strong>Start page</strong>
    <select id="ho-start-page">${sections.map(([id, label]) => `<option value="${id}" ${id === state.start ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
    ${options.weather?`<div class="ho-setting launcher-weather">
      <label for="weather-switch"><strong>Weather</strong></label>
      <button type="button" class="extra-control" id="weather-open" ${state.showWeather?'':'disabled'}>Manage cities ›</button>
      <input id="weather-switch" type="checkbox" role="switch" ${state.showWeather?'checked':''}>
    </div>`:''}
    </div><div class="pref-page" id="prefs-overview" hidden>
    <fieldset class="dot-settings"><legend>App status dots</legend>
      <label><input type="checkbox" id="all-dots">All</label>
      ${dotTypes.map(([tone, label]) => `<label><input type="checkbox" data-dot="${tone}" ${state.dots[tone] ? 'checked' : ''}><i class="lamp tone-${tone}"></i>${label}</label>`).join('')}
    </fieldset>
    <div class="panel-editor">
      <div class="layout-heading"><strong>Overview layout</strong>
        <button type="button" id="panel-reset">Reset layout</button>
      </div>
      <div id="panel-list">${layoutControls()}</div>
    </div>
    </div>
    <div class="pref-page" id="prefs-background" hidden>
      <div class="photo-preview">
        <div class="photo-sample"></div>
        <div class="photo-caption">
          ${options.workspace?`<select id="wallpaper-picker" aria-label="Wallpaper source">
            <option value="online">Online photos</option><option value="studio">Studio artwork</option>
            <option value="personal">Personal</option><option value="add">Add photos…</option>
            <option value="clear">Clear collection…</option></select>
            <input hidden id="wallpaper-files" type="file" multiple accept="image/jpeg,image/png,image/webp">`:''}
          <a id="photo-source" target="_blank" rel="noreferrer">${options.photos?'Picsum '+icon('external',13):'Studio'}</a>
          <button type="button" data-action="shuffle">${icon('shuffle',15)} Shuffle</button></div>
      </div>
      <div class="ho-setting"><strong>Style</strong>
        <div class="ho-segment" role="group" aria-label="Background style">${choices('surface',[['windows','Windows'],['tint','Tint']])}</div></div>
      <div class="ho-setting"><strong>Rotation</strong>
        <div class="ho-segment" role="group" aria-label="Background">${choices('photoMode',photoModes)}</div></div>
      <label class="ho-setting"><strong>Monochrome</strong>
        <input type="checkbox" id="photo-mono" role="switch" ${state.monochrome ? 'checked' : ''}></label>
      ${dimensionControl('windowTransparency')}${dimensionControl('windowPhoto')}
      ${dimensionControl('strength')}${dimensionControl('blur')}
      <p class="photo-status" role="status"></p>
    </div>
    <div class="pref-page" id="prefs-admin" hidden></div>
    <div class="pref-page" id="prefs-about" hidden>${aboutWindow()}</div>
      </div>
    </div>
  </div>`;
}

function setupPreferences(dialog){
  const frame=dialog.querySelector('.pref-frame'),nav=frame.querySelector('nav'),heading=frame.querySelector('.pref-detail h2');
  const search=frame.querySelector('.pref-find input'),admin=frame.querySelector('#prefs-admin');
  setupExtras(frame);
  const back=frame.querySelector('.pref-back');
  const list=frame.querySelector('#panel-list');
  list.onchange=e=>{
    const id=e.target.dataset.width;
    if(id){state.panelWidths[id]=e.target.value;save();paint();}
  };
  list.onclick=e=>{
    const btn=e.target.closest('[data-move]');
    if(!btn)return;
    const {move,step}=btn.dataset, i=state.panelOrder.indexOf(move), j=i+Number(step);
    if(!state.panelOrder[j])return;
    [state.panelOrder[i],state.panelOrder[j]]=[state.panelOrder[j],state.panelOrder[i]];
    list.innerHTML=layoutControls();
    list.querySelector('[data-width="'+move+'"]').focus();
    save();paint();
  };
  frame.querySelector('#panel-reset').onclick=()=>{
    state.hidden.clear();state.panelWidths={};state.panelOrder=panelIds.slice();
    list.innerHTML=layoutControls();save();paint();
  };
  let active='';
  const filtered=()=>[...nav.querySelectorAll('button:not([hidden])')];
  function go(key,focus=true){
    const passwordPage=key==='password';
    const item=settingsPages.find(p=>p[0]===(passwordPage?'account':key));
    if(!item&&!narrowSettings.matches)return;
    const old=active;
    if(admin.leave?.(key,()=>go(key,focus)))return;
    active=key;
    frame.dataset.current=key;
    heading.textContent=passwordPage?'Change Password':item?.[1]||'';
    back.querySelector('span').textContent=passwordPage?'Account':'Settings';
    back.setAttribute('aria-label',passwordPage?'Back to Account & Security':'Back to Settings');
    nav.querySelectorAll('button').forEach(btn=>{
      if(btn.dataset.pref===item?.[0])btn.setAttribute('aria-current','page');
      else btn.removeAttribute('aria-current');
    });
    const privileged=['account','password','guests','sessions'].includes(key);
    for(const el of frame.querySelectorAll('.pref-content>.pref-page'))el.hidden=el.id!=='prefs-'+(privileged?'admin':key);
    if(privileged){
      if(!admin.showPage)mountAdmin(admin);
      admin.showPage(key,old);
    }
    if(key==='icons')scheduleIconPreview();
    if(key==='about'&&options.updates&&old!==key)checkRelease(frame.querySelector('#prefs-about'));
    if(focus){
      if(old==='password'&&key==='account')admin.querySelector('[data-adm=password]')?.focus({preventScroll:true});
      else if(key&&!passwordPage)heading.focus({preventScroll:true});
      else nav.querySelector('[data-pref="'+old+'"]:not([hidden])')?.focus({preventScroll:true});
    }
    fitSettings();
  }
  function filter(){
    const words=search.value.toLowerCase().trim().split(/\s+/);
    settingsGroups.forEach(([name,pages],i)=>{
      const group=nav.querySelectorAll('section')[i];
      for(const [key,label,,,keywords] of pages){
        const page=frame.querySelector('#prefs-'+key);
        const text=[name,label,keywords,page?.textContent||''].join(' ').toLowerCase();
        const button=group.querySelector('[data-pref="'+key+'"]');
        button.hidden=!words.every(w=>text.includes(w));
      }
      group.hidden=!group.querySelector('button:not([hidden])');
    });
    nav.querySelector('p').hidden=!!filtered().length;
    fitSettings();
  }
  search.oninput=filter;
  nav.onclick=e=>{const button=e.target.closest('[data-pref]');if(button)go(button.dataset.pref);};
  admin.navigate=go;
  back.onclick=()=>go(active==='password'?'account':'');
  frame.onkeydown=e=>{
    if(e.target===search&&e.key==='Enter'){e.preventDefault();filtered()[0]?.click();}
    if(e.target===search&&e.key==='Escape'&&search.value){e.preventDefault();search.value='';filter();return;}
    if(e.key==='Escape'&&(active==='password'||narrowSettings.matches&&active)&&!admin.isConfirming?.()){
      e.preventDefault();back.click();return;
    }
    if(!nav.contains(e.target)&&e.target!==search)return;
    if(['ArrowDown','ArrowUp'].includes(e.key)){
      e.preventDefault();const nodes=filtered(),i=nodes.indexOf(e.target);
      nodes[(i+(e.key==='ArrowDown'?1:-1)+nodes.length)%nodes.length]?.focus();
    }
  };
  const resize=()=>{if(!narrowSettings.matches&&!active)go('appearance',false);fitSettings();};
  narrowSettings.addEventListener('change',resize);
  frame.dispose=()=>{narrowSettings.removeEventListener('change',resize);admin.dispose?.();};
  go(narrowSettings.matches?'':'appearance',false);
}

function hostDialog(id) {
  const [, name, desc, mark] = nodes.find(([key]) => key === id) ?? ['', 'Host unavailable', '', 'server'];
  const host = state.data.hosts[id] ?? {};
  const [label, tone] = appStatuses[host.status] ?? appStatuses.unknown;
  return `${dialogTitle(name, mark)}<div class="ho-dialog-body">
    <div class="ho-host-detail-intro"><p>${desc}</p>${chip(label, tone)}</div>
    <div class="ho-host-metrics">${hostMetrics(host, id)}</div>
    ${detailRow('Availability', escapeHTML(host.availability ?? 'Unavailable'))}
    ${host.lastSeen?detailRow('Last report',formatDate(host.lastSeen,dateTime)):''}
    ${detailRow('Uptime', readableUptime(host.uptime))}
    ${detailRow('Received', rate(host.rx))}
    ${detailRow('Transmitted', rate(host.tx))}
    <p class="ho-panel-note">${escapeHTML(host.healthNote ?? 'Resource health checks are incomplete.')}</p>
    ${host.source ? `<p class="ho-panel-note">${escapeHTML(host.source)}</p>` : ''}</div>`;
}

function appDialog(id) {
  const app = state.apps.find(candidate => candidate.id === id);
  if (!app) return '';
  const [label, tone] = appStatus(app);
  const {source, probe} = state.data.apps[id] ?? {};
  return `${dialogTitle(escapeHTML(app.name), 'boxes')}<div class="ho-dialog-body">
    <div class="ho-host-detail-intro"><p>${escapeHTML(app.description)}</p>${chip(label, tone)}</div>
    ${detailRow('Health source', escapeHTML(source ?? 'Unavailable'))}
    ${probe ? detailRow('Service response', escapeHTML(probe)) : ''}
    ${app.href ? `<a class="ho-text-link" href="${escapeHTML(app.href)}" target="${state.newTabs ? '_blank' : app.target}" rel="noreferrer">Open ${escapeHTML(app.name)} ${icon('external', 16)}</a>` : detailRow('Launch URL', 'No URL configured')}
</div>`;
}

function notificationsDialog() {
  const list = activeEvents();
  return `${dialogTitle('Notifications', 'bell')}<div class="ho-dialog-body">${list.length ? eventRows(list) :
    empty(state.loading ? 'Checking alerts' : state.data.collectedAt ? 'No active alerts' : 'Alert data unavailable', '', 'bell')}
    <div class="ho-dialog-foot">${pageLink('activity', 'Open system activity')}</div></div>`;
}

function paletteItems() {
  const query = state.paletteQuery.trim().toLowerCase();
  const pages = availablePages().map(([id, name, mark]) => ({id, name, mark, kind: 'Page'}));
  const apps = state.apps.map(app => ({id: app.id, name: app.name, app, kind: 'Application',
    keywords: [appStatus(app)[0], appEditor.groups.find(g=>g[0]===app.category)?.[1], app.category, app.container, app.server].join(' ')}));
  const actions = [
    {id: 'settings', name: 'Settings', mark: 'settings', kind: 'Action'},
    {id: 'notifications', name: 'Notifications', mark: 'bell', kind: 'Action'},
    {id: 'refresh', name: 'Refresh telemetry', mark: 'refresh', kind: 'Action'},
  ];
  if (!query) return [...pages, ...actions, ...apps];
  const reports = operations().map(report => ({...report, kind: 'Operation'}));
  const hosts = nodes.map(([id, name, description, mark]) => ({id, name, mark, kind: 'Host', keywords: description}));
  const items = [...apps, ...reports, ...hosts, ...pages, ...actions].filter(item => {
    const text = [item.name, item.id, item.app?.description, item.kind, item.keywords].join(' ').toLowerCase();
    return query.split(/\s+/).every(word => text.includes(word));
  });
  items.sort((a, b) => Number(b.name.toLowerCase().startsWith(query)) - Number(a.name.toLowerCase().startsWith(query)));
  return items;
}

function paintPalette() {
  const list = document.getElementById('ho-palette-results');
  if (!list) return;
  const items = paletteItems();
  state.paletteIndex = Math.max(0, Math.min(state.paletteIndex, items.length - 1));
  list.innerHTML = items.length ? items.map((item, index) =>
    `<button type="button" id="ho-result-${index}" class="ho-command-item ${index === state.paletteIndex ? 'selected' : ''}"
      role="option" aria-selected="${index === state.paletteIndex}" tabindex="-1" data-action="palette-item" data-value="${index}">
      <span class="ho-command-icon">${item.app ? appArtwork(item.app, state.shape, 19) : icon(item.mark, 18)}</span>${escapeHTML(item.name)}
      <small>${item.app ? appStatus(item.app)[0] : item.kind}</small></button>`).join('') : empty('No matching commands', 'Try a service name or page.', 'search');
  const input = document.getElementById('ho-palette-input');
  if (items.length) input.setAttribute('aria-activedescendant', 'ho-result-' + state.paletteIndex);
  else input.removeAttribute('aria-activedescendant');
}

function dialogContents(type, value) {
  if (type.startsWith('layout-')) return appEditor.editor(value,type.endsWith('group'),type.startsWith('layout-new-'));
  if(type==='sections')return '<h2 id="ho-dialog-title" class="ho-sr">Sections</h2>'+`<nav class="section-sheet" aria-label="Main navigation">${sectionLinks()}</nav>`;
  if(type==='weather') return weatherUI.dialog();
  if (type === 'palette') {
    return `<label class="ho-palette-field">${icon('search', 21)}<span id="ho-dialog-title" class="ho-sr">Command palette</span>
      <input id="ho-palette-input" role="combobox" aria-label="Search apps or commands" aria-autocomplete="list" aria-expanded="true" aria-controls="ho-palette-results"
      type="text" autocomplete="off" spellcheck="false" placeholder="Search apps or commands…" value="${escapeHTML(state.paletteQuery)}"></label>
      <div class="ho-palette-results" id="ho-palette-results" role="listbox" aria-label="Commands"></div>
      <div class="ho-palette-hints"><span><kbd>↑</kbd> <kbd>↓</kbd> Navigate</span><span><kbd>Enter</kbd> Open</span><span><kbd>Esc</kbd> Close</span></div>`;
  }

  if (type === 'settings') return settingsDialog();
  if (type === 'notifications') return notificationsDialog();
  if (type === 'report') return reportDialog(value);
  if (type === 'host') return hostDialog(value);
  return appDialog(value);
}

function syncDots() {
  const toggle = document.getElementById('all-dots');
  if (!toggle) return;
  const values = Object.values(state.dots);
  toggle.checked = values.every(Boolean);
  toggle.indeterminate = !toggle.checked && values.some(Boolean);
}

// Dialog coordinates use CSS pixels, while the anchor rect includes page zoom.
function placeSections(){
  const dialog=document.getElementById('ho-dialog');
  if(state.modal!=='sections' || !dialog.open)return;
  const root=document.getElementById('home-ops');
  const button=root.querySelector('.ho-menu-btn').getBoundingClientRect();
  const scale=scaleOf(root);
  const x=(button.left+button.width/2)/scale;
  const width=dialog.offsetWidth, height=dialog.offsetHeight;
  const left=Math.max(8,Math.min(x-width/2,document.documentElement.clientWidth/scale-width-8));
  const top=Math.max(8,Math.min(button.bottom/scale+5,innerHeight/scale-height-8));
  dialog.style.setProperty('--section-x',left+'px');
  dialog.style.setProperty('--section-y',top+'px');
  dialog.style.setProperty('--anchor-x',(x-left)+'px');
}

function openDialog(type, value) {
  const dialog = document.getElementById('ho-dialog');
  if(dialog.open && dialog.querySelector('#prefs-admin')?.guard?.(()=>openDialog(type,value)))return;
  dialog.querySelector('.pref-frame')?.dispose?.();
  if (!dialog.open) state.lastFocus = document.activeElement;
  state.modal = type;
  state.modalValue = value;
  dialog.classList.toggle('as-palette', type === 'palette');
  document.getElementById('ho-dialog-inner').innerHTML = dialogContents(type, value);
  if (type === 'settings') {
    setupPreferences(dialog);
    dialog.querySelector('.about-mark').append(document.querySelector('#home-ops .wordmark svg').cloneNode(true));
    dialog.querySelector('.about-profile').prepend(document.querySelector('#home-ops .ho-credit svg').cloneNode(true));
    syncDots();
    tintRanges(dialog);
    photoControls();
  }
  if (!dialog.open) dialog.showModal();
  if(type==='sections'){
    placeSections();
    dialog.querySelector('[aria-current]')?.focus({preventScroll:true});
    return;
  }
  if (type === 'settings') {fitSettings();dialog.querySelector(narrowSettings.matches?'aside header button':'.pref-find input').focus({preventScroll:true});return;}
  if (type === 'palette') {
    paintPalette();
    document.getElementById('ho-palette-input').focus();
  } else {
    dialog.querySelector('[data-action="close"]')?.focus();
  }
}

function fitSettings(){
  const dialog=document.getElementById('ho-dialog');
  if(!dialog?.open || !dialog.querySelector('.pref-frame'))return;
  const normal=narrowSettings.matches ? .8 : .9;
  const zoom=parseFloat(getComputedStyle(document.getElementById('home-ops')).zoom)||1;
  const fit=Math.min(normal,(innerHeight-12)/(zoom*dialog.offsetHeight),(innerWidth-10)/(zoom*dialog.offsetWidth));
  const previous=Number(dialog.style.getPropertyValue('--settings-fit'));
  const next=Math.max(0.1,Math.floor(fit*100)/100);
  // Ignore small rounding differences between rendered and CSS dimensions.
  if(next<previous||next-previous>.025||next===normal&&next!==previous&&fit>previous+.015)
    dialog.style.setProperty('--settings-fit',String(next));
}

function closeDialog() {
  const dialog = document.getElementById('ho-dialog');
  if (dialog.open && !dialog.querySelector('#prefs-admin')?.guard?.(()=>dialog.close())) dialog.close();
}

function runCommand(index) {
  const item = paletteItems()[index];
  if (!item) return;
  if (item.kind === 'Host') return openDialog('host', item.id);
  if (item.kind === 'Operation') return openDialog('report', item.id);
  if (item.kind === 'Action' && item.id !== 'refresh') {
    openDialog(item.id);
    return;
  }
  if (item.app && !item.app.href) {
    openDialog('app-info', item.app.id);
    return;
  }
  closeDialog();
  if (item.kind === 'Page') {
    navigate(item.id);
  } else if (item.kind === 'Action') {
    refresh(true);
  } else if (state.newTabs || item.app.target === '_blank') {
    window.open(item.app.href, '_blank', 'noopener,noreferrer');
  } else {
    location.assign(item.app.href);
  }
}

function updateOpenDialog() {
  if (!['notifications', 'host', 'report', 'app-info'].includes(state.modal)) return;
  const body = document.querySelector('#ho-dialog .ho-dialog-body');
  if (!body) return;
  const template = document.createElement('template');
  template.innerHTML = dialogContents(state.modal, state.modalValue);
  const next = template.content.querySelector('.ho-dialog-body');
  if (!next || next.innerHTML === body.innerHTML) return;
  const focus = body.contains(document.activeElement) ? document.activeElement.getAttribute('href') : null;
  updateReadings(body, next);
  if (focus && !body.contains(document.activeElement)) [...body.querySelectorAll('a')].find(link => link.getAttribute('href') === focus)?.focus({preventScroll: true});
}

let catalogChecked = 0;

let catalogHosts=[];
async function refresh(manual = false) {
  if (state.refreshing) return;
  const previous = state.data;
  let changed = manual || state.loading;
  state.refreshing = true;
  if (manual) {
    const button = document.querySelector('.ho-refresh');
    button?.setAttribute('aria-busy', 'true');
    clock();
  }
  try {
    if (manual || state.loading || !catalogChecked) {
      const catalog=await read('/api/catalog');
      if(!catalog)throw Error('Catalog unavailable');
      appEditor.catalog(serviceList(catalog.groups));
      catalogHosts=catalog.hosts;
      state.catalogProblem=false;
      catalogChecked=Date.now();
    }
    const payload=await read('/api/telemetry',{includeErrors:true});
    state.data={...emptyTelemetry(),...payload};
    nodes=[...catalogHosts,...(state.data.managedHosts||[])].map(h=>
      [h.id,escapeHTML(h.name),escapeHTML(h.description),h.icon,escapeHTML(h.role)]);
    for (const source of sources()) {
      if (!source.link) continue;
      for (const app of state.apps) {
        if (app.href!==safeUrl(source.link) || Object.hasOwn(state.data.apps,app.id)) continue;
        const status=['unauthorized','invalid'].includes(source.status)?'degraded':source.status;
        state.data.apps[app.id]={status,source:source.name,probe:'Integration · '+source.status};
      }
    }
    state.problem=state.data.collectedAt || options.demo || (options.setup && !catalogHosts.length) ? '' : 'Waiting for a fresh telemetry snapshot';
  } catch {
    state.problem = 'The telemetry feed is unavailable';
    state.data = emptyTelemetry();
  } finally {
    state.loading = false;
    state.refreshing = false;
    if (changed || JSON.stringify(previous) !== JSON.stringify(state.data)) {
      paint({live:true});
      updateOpenDialog();
      const changes = Object.entries(state.data.apps).filter(([name, app]) =>
        previous.apps[name] && previous.apps[name].status !== app.status);
      if (changes.length) announce(changes.map(([name, app]) => name + ' ' + app.status).join(', '));
    }
    if (manual) announce(state.problem || 'Telemetry refreshed.');
  }
}

function click(event) {
  const control = event.target.closest('[data-nav], [data-action]');
  if (!control) {
    if (event.target.id === 'ho-dialog') closeDialog();
    return;
  }
  if (control.dataset.nav) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    closeDialog();
    navigate(control.dataset.nav);
    return;
  }
  const {action, value} = control.dataset;
  if(action==='weather'||action?.startsWith('wx-')) return weatherUI.action(action,value);
  switch (action) {

    case 'workspace': showWorkspace(); break;
    case 'menu': openDialog('sections'); break;
    case 'palette':
      state.paletteQuery = '';
      state.paletteIndex = 0;
      openDialog(action);
      break;
    case 'check-now': checkRelease(document.getElementById('prefs-about'),true); break;
    case 'settings':
    case 'notifications':
    case 'report':
    case 'host':
    case 'app-info': event.preventDefault(); openDialog(action, value); break;
    case 'close': closeDialog(); break;
    case 'refresh': refresh(true); break;

    case 'category':
      state.filter = value;
      paint();
      document.getElementById('scope')?.focus({preventScroll:true});
      break;
    case 'events': state.eventFilter = value; paint(); break;
    case 'palette-item': runCommand(Number(value)); break;

    case 'shuffle': loadPhoto(true); break;
    case 'reset-dimension':
      state[value] = dimensions[value][4];
      if (value === 'windowTransparency') state.manualTransparency = false;
      document.getElementById(value).value = displayedDimension(value);
      applySpacing(document.getElementById('home-ops'));
      save();
      break;
    case 'reset-size':
      state.iconSize = 100;
      document.getElementById('icon-size').value = 100;
      applyIconSize(document.getElementById('home-ops'));
      save();
      break;
    case 'preference': {
      const [key, option] = value.split('/');
      if (key === 'photoMode') {
        state.photoMode = option;
        loadPhoto();
      } else state[key] = option;
      if (key === 'theme') {
        document.querySelector('.swatches').innerHTML = accentButtons();
      }
      save();
      paint();
      for (const button of document.querySelectorAll('[data-action="preference"]')) {
        const [candidate, candidateOption] = button.dataset.value.split('/');
        button.setAttribute('aria-pressed', String(state[candidate] === candidateOption));
      }

      break;
    }
    default: break;
  }
}

function keydown(event) {
  if(event.defaultPrevented)return;
  if (document.querySelector('#ws-panel[open],#ac-confirm[open],#ho-setup[open]')) return;
  const navItem=event.target.closest?.('.section-sheet a');
  if(navItem){
    const links=[...navItem.parentNode.children], i=links.indexOf(navItem), n=links.length;
    const step=3;
    const next={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:n-1, ArrowDown:i+step,ArrowUp:i-step}[event.key];
    if(Number.isInteger(next)){
      event.preventDefault();
      links[(next+n)%n].focus();
      return;
    }
  }
  const shortcut = event.key === '/' && !state.modal && !event.target.matches('input, select, textarea');
  if (shortcut || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k')) {
    event.preventDefault();
    event.stopPropagation();
    if (state.modal === 'palette') closeDialog();
    else {
      state.paletteQuery = '';
      state.paletteIndex = 0;
      openDialog('palette');
    }
    return;
  }
  if (state.modal !== 'palette') return;
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    const total = paletteItems().length;
    if (!total) return;
    state.paletteIndex = (state.paletteIndex + (event.key === 'ArrowDown' ? 1 : -1) + total) % total;
    paintPalette();
    document.getElementById('ho-result-' + state.paletteIndex)?.scrollIntoView({block: 'nearest'});
  } else if (event.key === 'Enter' && event.target.id === 'ho-palette-input') {
    event.preventDefault();
    runCommand(state.paletteIndex);
  }
}

// Keep the label outside the launcher so live telemetry redraws don't restart its delay.
function installGlassLabels(root) {
  const label = document.createElement('div');
  label.className = 'dock-label';
  label.setAttribute('aria-hidden', 'true');
  // Manual popovers can sit above a modal dialog without stealing focus.
  if(label.showPopover) label.popover='manual';
  root.append(label);
  let hideTimer;
  let active = '', timer, pointer;
  const selector = '[data-tip], [data-layout=dock] .ho-app, [data-labels=icons] .category-mark, [data-labels=short] .category-mark';
  const textFor=el=>el?.dataset.tip || el?.dataset.name || '';
  function hide() {
    clearTimeout(timer);
    if(!active)return;
    clearTimeout(hideTimer);
    hideTimer=setTimeout(()=>{if(label.hidePopover && label.matches(':popover-open'))label.hidePopover();},160);
    active = '';
    label.classList.remove('visible');
  }
  function current() {
    const target = pointer ? document.elementFromPoint(pointer.x, pointer.y) : document.activeElement;
    return target?.closest(selector);
  }
  function position(card) {
    const icon = (card.querySelector('.ho-app-icon') ?? card).getBoundingClientRect();
    const scale = scaleOf(root);
    const x = icon.left / scale + (icon.width / scale - label.offsetWidth) / 2;
    const above = icon.top / scale - label.offsetHeight - 10;
    label.style.left = Math.max(8, Math.min(x, innerWidth / scale - label.offsetWidth - 8)) + 'px';
    label.style.top = (above < 8 ? icon.bottom / scale + 10 : above) + 'px';
  }
  function track(card) {
    if (!card) return hide();
    if (active === textFor(card)) return;
    hide();
    active = textFor(card);
    timer = setTimeout(() => {
      const anchor = current();
      if (textFor(anchor) !== active) return hide();
      clearTimeout(hideTimer);
      label.textContent = active;
      if(label.showPopover && !label.matches(':popover-open')) label.showPopover();
      position(anchor);
      label.classList.add('visible');
    }, pointer ? 1000 : 180);
  }
  root.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    pointer = {x:e.clientX, y:e.clientY};
    track(e.target.closest(selector));
  });
  root.addEventListener('focusin', e => {
    if (!e.target.matches(':focus-visible') || e.target.dataset.action==='close') return;
    pointer = null;
    track(e.target.closest(selector));
  });
  root.addEventListener('focusout', () => { if (!pointer) queueMicrotask(() => track(current())); });
  for (const event of ['pointerleave', 'pointerdown']) root.addEventListener(event, hide);
  for (const event of ['resize', 'scroll', 'blur']) window.addEventListener(event, hide, true);
  root.querySelector('dialog').addEventListener('close',hide);
  window.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
  new MutationObserver(() => {
    if (!active) return;
    const card = current();
    if (textFor(card) !== active) hide();
    else if (label.classList.contains('visible')) position(card);
  }).observe(root.querySelector('#ho-main'), {childList:true});
}

// A rounded lens bends only the scene behind the panel, never its text.
function installLenses(root) {
  const selector = '#ho-dialog,.swatches';
  const defs = document.createElementNS('http://www.w3.org/2000/svg','svg');
  defs.setAttribute('aria-hidden','true');
  defs.style.cssText='width:0;height:0;position:absolute;pointer-events:none';
  root.append(defs);
  const ids = new WeakMap();
  let serial = 0;
  const resize = new ResizeObserver(entries => {
    for (const {target:el} of entries) {
      if (!el.offsetWidth || !el.offsetHeight) continue;
      const id = ids.get(el);
      const w = Math.ceil(el.offsetWidth/2), h = Math.ceil(el.offsetHeight/2);
      const radius = Math.min(parseFloat(getComputedStyle(el).borderRadius)/2,w/2,h/2);
      const canvas = document.createElement('canvas');
      canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext('2d');
      const map=ctx.createImageData(w,h);
      for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
        const dx=x+.5-w/2, dy=y+.5-h/2;
        const ax=Math.abs(dx)-w/2+radius, ay=Math.abs(dy)-h/2+radius;
        const length=Math.hypot(Math.max(0,ax), Math.max(0,ay));
        const depth=radius-length;
        const bend=length ? 125*Math.pow(Math.max(0,1-depth/radius),2)/length : 0;
        const i=(x+y*w)*4;
        map.data[i]=128-Math.sign(dx)*Math.max(0,ax)*bend;
        map.data[i+1]=128-Math.sign(dy)*Math.max(0,ay)*bend;
        map.data[i+3]=255;
      }
      ctx.putImageData(map,0,0);
      let filter=defs.querySelector('#'+id);
      if (!filter) {
        filter=document.createElementNS(defs.namespaceURI,'filter');
        filter.id=id;
        filter.setAttribute('color-interpolation-filters','sRGB');
        filter.setAttribute('x','0');filter.setAttribute('y','0');
        filter.setAttribute('width','100%');filter.setAttribute('height','100%');
        filter.innerHTML='<feImage width="100%" height="100%" preserveAspectRatio="none" result="lens"/><feDisplacementMap in="SourceGraphic" in2="lens" xChannelSelector="R" yChannelSelector="G"/>';
        defs.append(filter);
      }
      filter.firstElementChild.setAttribute('href',canvas.toDataURL());
      filter.lastElementChild.setAttribute('scale',Math.min(24,radius*2));
      el.style.setProperty('--refraction','url(#'+id+')');
    }
  });
  function watch(el) {
    if (!el || ids.has(el) || !window.chrome) return;
    const id='ho-lens-'+(++serial);
    ids.set(el,id);
    resize.observe(el);
  }
  root.querySelectorAll(selector).forEach(watch);
  const dialog=root.querySelector('dialog');
  const trackPicker = new MutationObserver(changes=>{
    for (const change of changes) for (const node of change.removedNodes) {
      const old=node.querySelector?.('.swatches');
      if (old) {
        resize.unobserve(old);
        defs.querySelector('#'+ids.get(old))?.remove();
      }
    }
    watch(dialog.querySelector('.swatches'));
  });
  trackPicker.observe(dialog.firstElementChild,{childList:true});
}

function mount() {
  if (document.getElementById('home-ops')) return;
  const style = document.createElement('style');
  style.textContent = styles;
  document.head.append(style);
  const root = document.createElement('div');
  root.id = 'home-ops';
  root.innerHTML = markup();

  document.body.append(root);
  document.documentElement.classList.add('ho-mounted');
  document.title = 'HOME OPS';
  state.page = currentPage();
  const dialog = document.getElementById('ho-dialog');
  dialog.addEventListener('cancel',event=>{
    if(dialog.querySelector('#prefs-admin')?.guard?.(()=>dialog.close()))event.preventDefault();
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    dialog.querySelector('.pref-frame')?.dispose?.();
    dialog.querySelector('#prefs-admin')?.replaceChildren();
    state.modal = null;
    if (dialog.contains(document.activeElement) || document.activeElement === document.body) {
      state.lastFocus?.focus({preventScroll: true});
    }
  });
  reduceTransparency.addEventListener('change', () => {
    const slider = document.getElementById('windowTransparency');
    if (slider) slider.value = displayedDimension('windowTransparency');
    applySpacing(root);
  });
  installGlassLabels(root);
  window.addEventListener('resize',scheduleMaterial);
  window.addEventListener('resize',placeSections);
  window.addEventListener('scroll',placeSections,{passive:true});
  new ResizeObserver(scheduleMaterial).observe(root);
  document.fonts.addEventListener('loadingdone',scheduleMaterial);
  installLenses(root);

  new ResizeObserver(fitSettings).observe(dialog);
  window.addEventListener('resize',fitSettings);
  document.fonts.addEventListener('loadingdone', () => {
    if (state.modal === 'settings') scheduleIconPreview();
  });
  window.addEventListener('resize', () => {
    if (state.modal === 'settings') scheduleIconPreview();
  });
  installAccess(root);
  installWorkspace(root);
  appEditor.install(root);
  root.addEventListener('click', click);
  root.addEventListener('input', event => {
    if(event.target.id==='wx-query')weatherUI.search(event.target.value);
    if (Object.hasOwn(dimensions, event.target.id)) {
      if (event.target.id === 'windowTransparency') state.manualTransparency = true;
      state[event.target.id] = event.target.valueAsNumber;
      applySpacing(root);
      save();
    }
    if (event.target.id === 'icon-size') {
      state.iconSize = event.target.valueAsNumber;
      applyIconSize(root);
      save();
    }
    if (event.target.id === 'ho-palette-input') {
      state.paletteQuery = event.target.value;
      state.paletteIndex = 0;
      paintPalette();
    }
  });
  root.addEventListener('change', event => {
    if (event.target.id === 'all-dots' || event.target.dataset.dot) {
      for (const input of root.querySelectorAll('[data-dot]')) {
        if (event.target.id === 'all-dots') input.checked = event.target.checked;
        state.dots[input.dataset.dot] = input.checked;
      }
      syncDots();
      save();
      paint();
    }
    if (event.target.id === 'open-tabs') {
      state.newTabs = event.target.checked;
      save();
      paint();
    }
    if (event.target.dataset.panel) {
      const panel = event.target.dataset.panel;
      if (event.target.checked) state.hidden.delete(panel);
      else state.hidden.add(panel);
      save();
      paint();
    }
    if (event.target.id === 'scope') {
      if (event.target.value === ':workspace') {
        event.target.value=state.filter;
        return showWorkspace();
      }
      if (event.target.value === ':edit') {
        event.target.value = state.filter;
        return appEditor.unlock();
      }
      state.filter = event.target.value;
      if (document.getElementById('ho-app-results')) paint();
      else navigate('overview');
    }
    if (event.target.id === 'photo-mono') {
      state.monochrome = event.target.checked;
      scheduleMaterial();
      root.toggleAttribute('data-monochrome',state.monochrome);
      save();
    }
    if (event.target.id === 'ho-typeface') {
      state.typeface = event.target.value;
      root.dataset.typeface = state.typeface;
      save();
      scheduleIconPreview();
    }
    if (event.target.id === 'ho-start-page') {
      state.start = event.target.value;
      save();
    }
  });
  window.addEventListener('keydown', keydown, true);
  window.addEventListener('hashchange', () => {
    if (location.hash === '#ho-main') return;
    const page = currentPage();
    if (page !== state.page) navigate(page, {focus: false});
  });
  if (Object.keys(saved).length && !Object.hasOwn(saved, 'spacingX')) save();
  paint();
  refresh().then(()=>{
    if (options.setup && !profileIssue && !profile.launcher && catalogChecked && !state.apps.length) setupWizard(root);
  });
  root.toggleAttribute('data-monochrome',state.monochrome);
  if(options.weather){
  weatherUI.refresh();
  setInterval(weatherUI.refresh,60000);
  document.addEventListener('visibilitychange',weatherUI.refresh);
  window.addEventListener('online',weatherUI.refresh);
  }
  setInterval(clock, 1000);
  loadPhoto();
  if (options.shared) {
    if (profileIssue) announce('Shared profile unavailable. Check your connection.');
    setInterval(syncProfile,10000);
    window.addEventListener('pagehide',flushProfile);
    document.addEventListener('visibilitychange',()=>document.hidden ? flushProfile() : syncProfile());
    root.addEventListener('change',flushProfile);
  }
  setInterval(checkPhotoDay, 10000);
  document.addEventListener('visibilitychange', checkPhotoDay);
  const syncVisible = () => {

    if (!document.hidden) refresh();
  };
  document.addEventListener('visibilitychange', syncVisible);
  window.addEventListener('online', syncVisible);
  if(!options.demo)setInterval(syncVisible, 2000);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, {once: true});
else mount();

function mountAdmin(panel) {
  const esc=accessEscape;
  const sheet=document.createElement('div');
  sheet.id='admin-sheet';sheet.hidden=true;
  const get=s=>panel.querySelector(s),find=s=>sheet.querySelector(s);
  const selected=new Set(),drafts=new Map();
  let model,page=0,busy=false,disposed=false,conflict=false,version=0,active='',sessionIndex=0;
  const dirty=()=>drafts.size>0;
  const grant=a=>drafts.get(a.id)||a.grant;
  function permissionIcon(app){
    const item=state.apps.find(a=>a.name===app.name&&a.href===app.href);
    return item?appArtwork(item,'original',20):esc(Array.from(app.name)[0]||'·');
  }
  const grants=()=>Object.fromEntries(model.apps.filter(a=>grant(a)!=='private').map(a=>[a.id,grant(a)]));
  const compact=()=>matchMedia('(max-height:500px) and (orientation:landscape)').matches;
  const size=()=>compact()?3:6;
  const levels=[['private','Private'],['link','Link only'],['status','Link + status']];
  const optionsFor=value=>levels.map(([v,n])=>`<option value="${v}" ${v===value?'selected':''}>${n}</option>`).join('');
  const button=(id,label,style='')=>`<button type="button" data-adm="${id}" class="${style}">${label}</button>`;
  const format=t=>new Date(t*1000).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  function note(text,error=false){
    const el=get('.ga-note');
    if(!el)return;
    el.textContent=text;
    el.classList.toggle('ga-error',error);
  }
  let returnFocus;
  function modal(title,html){
    if(sheet.hidden)returnFocus=document.activeElement;
    get('.ga-body').hidden=true;
    sheet.hidden=false;
    sheet.innerHTML=`<header><h3 id="adm-title" tabindex="-1">${title}</h3>${html.includes('<form>')?'':button('dismiss','Back','ga-link')}</header>${html}<p role="alert"></p>`;
    (find('input')||find('h3')).focus({preventScroll:true});
    fitSettings();
  }
  function dismiss(){
    sheet.hidden=true;sheet.replaceChildren();
    const body=get('.ga-body');
    if(body)body.hidden=false;
    returnFocus?.focus?.({preventScroll:true});
    fitSettings();
  }
  function confirmAction(title,body,label,task,danger=false){
    modal(title,`<form>${body}<footer>${button('dismiss','Cancel')}<button type="submit" class="${danger?'ga-danger':'ga-primary'}">${label}</button></footer></form>`);
    find('form').onsubmit=e=>{
      e.preventDefault();
      const fields=Object.fromEntries(new FormData(e.target));
      run(()=>task(fields));
    };
  }
  async function run(task){
    if(busy||disposed)return;
    busy=true;
    const alert=find('[role=alert]');
    if(alert)alert.textContent='Saving…';
    panel.setAttribute('aria-busy','true');
    panel.inert=true;
    try{await task();}
    catch(e){
      if(disposed)return;
      const text=e.name==='TimeoutError'?'Request timed out. Refresh to check the result.':e.message;
      if(e.conflict&&active==='guests'){
        conflict=true;dismiss();draw();note('Changed elsewhere. Reload to review.',true);
      }else if(!sheet.hidden){find('[role=alert]').textContent=text;}
      else note(text,true);
    }finally{
      busy=false;panel.inert=false;panel.removeAttribute('aria-busy');
      if(!sheet.hidden)find('input')?.select();
    }
  }
  const passwordDirty=()=>!!get('.ga-password')&&[...panel.querySelectorAll('.ga-password input')].some(i=>i.value);
  function discard(next){
    if(!dirty()&&!passwordDirty()){next();return;}
    confirmAction('Discard changes?',dirty()?`<p>${drafts.size} unsaved permission ${drafts.size===1?'change':'changes'} will be lost. Published links will stay as they are.</p>`:'<p>The password fields will be cleared. Your current password will stay the same.</p>','Discard',()=>{
      drafts.clear();selected.clear();get('.ga-password')?.reset();dismiss();
      if(active==='guests')draw();
      busy=false;if(!disposed)next();
    },true);
  }
  panel.guard=next=>{
    if(busy)return true;
    if(!sheet.hidden){dismiss();return true;}
    if(!dirty()&&!passwordDirty())return false;
    discard(next);return true;
  };
  panel.isConfirming=()=>!sheet.hidden;
  panel.leave=(key,next)=>{
    if(key===active&&active)return true;
    if(busy)return true;
    if(!sheet.hidden)dismiss();
    if(dirty()||passwordDirty()){discard(next);return true;}
    active='';version++;return false;
  };
  function beforeLeave(e){if(!leaving&&(dirty()||passwordDirty())){e.preventDefault();e.returnValue='';}}
  function resized(){
    if(!model||disposed||panel.hidden)return;
    if(active==='guests'){page=0;draw();}
    if(active==='sessions')sessions(0);
  }
  const media=matchMedia('(max-height:500px) and (orientation:landscape)');
  media.addEventListener('change',resized);
  window.addEventListener('beforeunload',beforeLeave);
  panel.dispose=()=>{
    disposed=true;
    clearInterval(timer);
    media.removeEventListener('change',resized);
    window.removeEventListener('beforeunload',beforeLeave);
    panel.onclick=null;panel.guard=null;panel.leave=null;panel.showPage=null;
  };
  async function refreshDevices(manual=false){
    if(disposed||!model||active!=='sessions'||busy||document.hidden||!sheet.hidden)return;
    const id=++version;
    if(manual)note('Refreshing…');
    try{
      const {devices}=await accountRequest('devices');
      if(disposed||id!==version||!sheet.hidden)return;
      const focused=get('.ga-clients')?.contains(document.activeElement)?document.activeElement.dataset.adm:null;
      model.devices=devices;
      sessions(sessionIndex);
      if(focused)get('[data-adm="'+focused+'"]')?.focus({preventScroll:true});
      note(manual?'Updated just now':'');
    }catch{if(id===version&&!disposed)note('Could not refresh. Showing previous activity.',true);}
  }
  function sessions(index=0){
    const devices=model.devices,chunk=compact()?2:4;
    sessionIndex=index>=devices.length?0:index;
    const rows=devices.slice(sessionIndex,sessionIndex+chunk).map(d=>`<div class="ga-client">
      <i>${icon(d.current?'shield':'clock',18)}</i><details data-device="${d.id}">
      <summary><strong>${esc(d.device)}</strong><small>${d.idle<60?'Active now':Math.floor(d.idle/60)+' min ago'}</small></summary>
      <small>Signed in ${format(d.created)}</small><small>Expires in ${Math.ceil(d.remaining/60)} min</small></details>
      ${d.current?'<b>Current</b>':button('end-'+d.id,'Revoke')}</div>`).join('');
    const expanded=new Set([...panel.querySelectorAll('[data-device][open]')].map(el=>el.dataset.device));
    get('.ga-clients').innerHTML=`<header><h3>${devices.length} signed in</h3><button type="button" data-adm="devices" class="ga-link" aria-label="Refresh sessions">${icon('refresh',15)}</button></header>
      ${rows}<footer>${sessionIndex?button('clients-'+(sessionIndex-chunk),'Previous'):''}${sessionIndex+chunk<devices.length?button('clients-'+(sessionIndex+chunk),'Next'):''}
      ${devices.length>1?button('others','Sign out others'):''}</footer>`;
    for(const el of panel.querySelectorAll('[data-device]'))el.open=expanded.has(el.dataset.device);
  }
  function revoke(id){
    const device=model.devices.find(d=>d.id===id&&!d.current);
    if(id&&!device)return;
    confirmAction(device?'Revoke session?':'Sign out other sessions?',
      `<p>${device?esc(device.device)+' · '+format(device.created):'All other signed-in browsers'} will lose access. You’ll stay signed in here.</p>`,
      device?'Revoke':'Sign out others',async()=>{
        const result=await accountRequest(id?'revoke-one':'revoke',id?{id}:{});
        if(disposed)return;
        version++;model.devices=result.devices;sessions(0);dismiss();note(device?'Session revoked.':'Other sessions ended.');
      },true);
  }
  function account(){
    const me=model.devices.find(d=>d.current);
    get('.ga-body').innerHTML=`<div class="ga-profile"><i>${accessShield}</i><strong>Administrator</strong><small>${esc(me.device)}</small></div>
      <div class="ga-actions"><button type="button" data-adm="password">${icon('lock',17)}<span>Change Password</span><b aria-hidden="true">›</b></button></div>
      ${button('logout','Sign Out','ga-signout')}<div role="status" class="ga-note"></div>`;
  }
  function changePassword(){
    const me=model.devices.find(d=>d.current);
    get('.ga-body').innerHTML=`<form class="ga-password">
      ${passwordField('current','Current password')}
      ${passwordField('password','New password',true)}
      ${passwordField('confirm','Confirm password',true)}
      <small>${passwordMinimum}+ characters · Signs out other sessions</small>
      <footer><button type="submit" class="ga-primary">Save</button></footer>
    </form><div role="status" class="ga-note"></div>`;
    get('.ga-password input').focus({preventScroll:true});
    get('.ga-password').onsubmit=e=>{
      e.preventDefault();
      const fields=Object.fromEntries(new FormData(e.target));
      try{validatePassword(fields);}catch(err){note(err.message,true);return;}
      note('Updating password…');
      run(async()=>{
        await accountRequest('password',{current:fields.current,password:fields.password});
        if(disposed)return;
        model.devices=[{...me,created:Date.now()/1000}];
        e.target.reset();
        busy=false;panel.inert=false;panel.navigate('account');
        note('Password updated');
      });
    };
  }
  function filtered(){
    const term=get('.ga-search').value.trim().toLowerCase(),category=get('.ga-category').value;
    return model.apps.filter(a=>(!category||category===a.category)&&
      (!term||[a.name,a.category,a.href].join(' ').toLowerCase().includes(term)));
  }
  function edit(a,value){
    if(value===a.grant)drafts.delete(a.id);else drafts.set(a.id,value);
  }
  function summary(){
    const count=Object.keys(grants()).length;
    get('.ga-shared').textContent=count+' shared';
    get('[data-adm=save]').disabled=!dirty()||conflict;
    get('[data-adm=undo]').hidden=!dirty()||conflict;
    get('[data-adm=reload]').hidden=!conflict;
    get('[data-adm=save]').hidden=conflict;
    get('[data-adm=preview]').disabled=conflict;
    note(conflict?'Reload to review changes.':dirty()?drafts.size+' unsaved':'',conflict);
  }
  function selection(){
    const matches=filtered(),n=selected.size;
    get('.ga-all').checked=!!matches.length&&matches.every(a=>selected.has(a.id));
    get('.ga-all').indeterminate=!get('.ga-all').checked&&matches.some(a=>selected.has(a.id));
    get('.ga-all').disabled=!matches.length;
    get('.ga-selection').textContent=n?n+' selected':'All '+matches.length+' results';
    get('.ga-bulk').disabled=!n;
    get('[data-adm=clear]').hidden=!n;
    get('.ga-bulk').value='';
  }
  function draw(){
    if(!model||disposed)return;
    const rows=filtered(),pages=Math.max(1,Math.ceil(rows.length/size()));
    page=Math.min(page,pages-1);
    const from=page*size();
    get('.ga-rows').innerHTML=rows.slice(from,from+size()).map(a=>`
      <div class="ga-app" data-key="${a.id}" data-level="${grant(a)}">
        <input type="checkbox" aria-label="Select ${esc(a.name)}" ${selected.has(a.id)?'checked':''}>
        <span class="ga-letter" aria-hidden="true">${permissionIcon(a)}</span>
        <span class="ga-name" title="${esc(a.href)}"><strong>${esc(a.name)}</strong><small>${esc(a.category)} · ${esc(a.href)}</small></span>
        <select aria-label="Permission for ${esc(a.name)}">${optionsFor(grant(a))}</select>
      </div>`).join('')||'<p class="ga-empty">'+(model.apps.length?'No matching apps. Try another search.':'No eligible apps. Add a visible shortcut with a plain web address.')+'</p>';
    get('.ga-page').textContent=pages>1?(page+1)+' / '+pages:'';
    get('[data-adm=prev]').disabled=!page;
    get('[data-adm=next]').disabled=page+1>=pages;
    get('.ga-pager').hidden=pages===1;
    selection();summary();
  }
  function permissions(){
    return `<div class="ga-filter"><input class="ga-search" type="search" aria-label="Search apps" placeholder="Search apps or URLs" autocomplete="off">
      <select class="ga-category" aria-label="Filter category"><option value="">All categories</option>
      ${[...new Set(model.apps.map(a=>a.category))].map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select></div>
      <div class="ga-tools"><label><input type="checkbox" class="ga-all" aria-label="Select all matching apps"><span class="ga-selection"></span></label>
       ${button('clear','Clear','ga-link')}<select class="ga-bulk" aria-label="Change selected permissions"><option value="" disabled>Set access</option>${optionsFor('')}</select></div>
      <div class="ga-rows"></div>
      <footer><div class="ga-pager"><button type="button" aria-label="Previous apps" data-adm="prev">‹</button><small class="ga-page"></small><button type="button" aria-label="Next apps" data-adm="next">›</button></div>
       <span class="ga-note" role="status"></span>${button('undo','Discard','ga-link')}${button('reload','Reload')}${button('save','Save','ga-primary')}</footer>`;
  }

  function render(){
    panel.innerHTML='<div class="ga-body"></div>';
    sheet.hidden=true;sheet.replaceChildren();panel.append(sheet);
    if(active==='account')return account();
    if(active==='sessions'){
      get('.ga-body').innerHTML='<div class="ga-clients"></div><div role="status" class="ga-note"></div>';
      sessions(0);return;
    }
    get('.ga-body').innerHTML=`<section class="ga-guest"><header><strong class="ga-shared"></strong>
      ${button('preview','Preview')}</header>
      ${permissions()}</section>`;
    get('.ga-search').oninput=get('.ga-category').onchange=()=>{selected.clear();page=0;draw();};
    get('.ga-all').onchange=e=>{
      selected.clear();
      if(e.target.checked)filtered().forEach(a=>selected.add(a.id));
      draw();
    };
    get('.ga-bulk').onchange=e=>{
      model.apps.filter(a=>selected.has(a.id)).forEach(a=>edit(a,e.target.value));
      selected.clear();draw();
    };
    get('.ga-rows').onchange=e=>{
      const row=e.target.closest('[data-key]'),a=model.apps.find(x=>x.id===row.dataset.key);
      if(e.target.type==='checkbox'){
        if(e.target.checked)selected.add(a.id);else selected.delete(a.id);
        selection();
      }else{
        edit(a,e.target.value);row.dataset.level=grant(a);summary();
      }
    };
    draw();
  }
  async function preview(){
    modal('Guest preview','<p role="status">Preparing preview…</p>');
    const title=find('#adm-title');
    try{
      const {apps}=await accountRequest('preview',{grants:grants(),revision:model.revision});
      if(disposed||!title.isConnected)return;
      showPreview(apps,0);
    }catch(e){
      if(!title.isConnected)return;
      if(e.conflict){conflict=true;dismiss();draw();}
      else modal('Guest preview','<p>Could not load preview.</p>'+button('preview','Retry'));
    }
  }
  function showPreview(apps,index){
    const chunk=compact()?3:5;
    modal('Guest preview',`<p>${dirty()?'Draft · ':''}${apps.length} shared</p>
      ${apps.length?guestLinks(apps.slice(index,index+chunk)):'<p class="ga-empty">Sign-in screen only</p>'}
      <footer>${index?button('back','Previous'):''}${index+chunk<apps.length?button('forward','Next'):''}${button('dismiss','Done','ga-primary')}</footer>`);
    sheet.querySelectorAll('.ac-links a').forEach(link=>{link.target='_blank';link.rel='noopener noreferrer';});
    const back=find('[data-adm=back]'),next=find('[data-adm=forward]');
    if(back)back.onclick=()=>showPreview(apps,index-chunk);
    if(next)next.onclick=()=>showPreview(apps,index+chunk);
  }
  function save(){
    if(!dirty()||conflict)return;
    const pending=grants(),changes=model.apps.filter(a=>drafts.has(a.id));
    const adding=changes.some(a=>grant(a)!=='private'&&(a.grant==='private'||grant(a)==='status'));
    const counts=levels.map(([v,n])=>[n,changes.filter(a=>grant(a)===v).length]).filter(([,n])=>n);
    confirmAction('Save guest permissions?',`<p>${counts.map(([name,n])=>n+' '+name.toLowerCase()).join(' · ')}</p>
      <p>${Object.keys(pending).length?'Shared links open without dashboard sign-in.':'All links will be private.'}</p>
      ${adding?passwordField('current','Confirm admin password'):''}`,'Save changes',async fields=>{
        const result=await accountRequest('share',{grants:pending,revision:model.revision,current:fields.current});
        if(disposed)return;
        version++;model=result;drafts.clear();selected.clear();dismiss();draw();note('Saved');
      });
  }

  async function load(){
    const id=++version;
    panel.innerHTML='<p class="ga-empty" role="status">Loading…</p>';
    model=null;
    try{
      const result=await accountRequest('details');
      if(disposed||id!==version)return;
      model=result;conflict=false;page=0;drafts.clear();selected.clear();render();
    }catch{
      if(!disposed&&id===version)panel.innerHTML='<p role="alert">Could not load this page.</p>'+button('retry','Try again');
    }
  }
  panel.showPage=(key,previous)=>{
    active=key;
    if(key==='password')return changePassword();
    if(key==='account'&&previous==='password')return account();
    load();
  };
  function handle(e){
    const key=e.target.closest('[data-adm]')?.dataset.adm;
    if(!key||busy)return;
    if(key.startsWith('end-'))return revoke(key.slice(4));
    if(key.startsWith('clients-'))return sessions(Number(key.slice(8)));
    switch(key){
      case 'retry':load();break;
      case 'password':panel.navigate('password');break;
      case 'dismiss':dismiss();break;

      case 'devices':refreshDevices(true);break;
      case 'others':revoke();break;
      case 'logout':confirmAction('Sign out?',passwordDirty()?'<p>Unsaved password fields will be discarded.</p>':'<p>Only this browser will be signed out.</p>','Sign out',async()=>{await accountRequest('logout');leaveDashboard();},true);break;
      case 'clear':selected.clear();draw();break;
      case 'prev':page--;draw();break;
      case 'next':page++;draw();break;
      case 'undo':discard(()=>note('Discarded'));break;
      case 'reload':discard(load);break;
      case 'save':save();break;
      case 'preview':preview();break;
    }
  }

  panel.onclick=handle;
  const timer=setInterval(()=>refreshDevices(),30000);
}
