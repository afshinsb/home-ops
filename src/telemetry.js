const appStatuses = {
  __proto__: null,
  healthy: ['Healthy', 'good'],
  running: ['Running', 'good'],
  reachable: ['Reachable', 'good'],
  unknown: ['Unavailable', 'muted'],
  down: ['Down', 'bad'],
  degraded: ['Degraded', 'warn'],
  offline: ['Offline', 'bad'],
  missing: ['Not deployed', 'bad'],
  loading: ['Checking', 'muted'],
};

const emptyTelemetry = () => ({hosts: {}, apps: {}, network: {}, storage: [], disks: [], backup: {}, events: [], processes: [], sources: {}, collectedAt: null});

async function read(path, {timeout = 5500, includeErrors = false} = {}) {
  const response = await fetch(path, {cache: 'no-store', signal: AbortSignal.timeout(timeout)});
  if (!response.ok) return null;
  const data = await response.json();
  return !includeErrors && data?.error ? null : data;
}

function serviceList(groups) {
  if (!Array.isArray(groups)) return [];
  return groups.flatMap(group => group.services.map(app=>({
    ...app, category:group.category, href:safeUrl(app.href), target:'_self'
  })));
}

function safeUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(value, location.origin);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}
