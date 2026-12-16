// Load saved sections before the editor, weather and theme initialize.
const profileKeys = {
  preferences:'home-ops.preferences.v1',
  launcher:'home-ops.launcher.v1.' + (options.demo ? 'demo' : 'local'),
  weather:'home-ops.weather.v1'
};
const profileHeaders = {'X-Home-Ops':'profile','Content-Type':'application/json'};
const profilePending = new Map();
let profile = {}, syncing = false;
function localSection(section) {
  try { return JSON.parse(localStorage.getItem(profileKeys[section])); } catch { return null; }
}
function readSection(section) {
  return profile[section]?.value ?? (options.setup && options.shared ? null : localSection(section));
}
async function getProfile(retry=true) {
  try { return await fetchProfile(); }
  catch (error) {
    if (!retry) throw error;
    return getProfile(false);
  }
}
async function fetchProfile() {
  const response = await fetch('/api/profile',{headers:profileHeaders,signal:AbortSignal.timeout(4500)});
  if (!response.ok) throw Error('Profile unavailable');
  return response.json();
}
async function writeSection(section, value, seed=false, retry=true) {
  const revision = profile[section]?.revision || 0;
  const response = await fetch('/api/profile',{method:'POST',headers:profileHeaders,
    body:JSON.stringify({section,value,revision}),keepalive:true,signal:AbortSignal.timeout(7000)});
  if (response.status===428 && retry && ['launcher','boards'].includes(section) && !seed) {
    if (!await confirmEdit()) throw Error('Confirm your password to save.');
    return writeSection(section,value,seed,false);
  }
  if (response.status===409) {
    const latest = await getProfile();
    if (seed) { profile[section]=latest[section]; return; }
    throw Error('This setting changed on another device. Reload before saving.');
  }
  if (!response.ok) throw Error('Could not save the shared profile.');
  profile[section]=await response.json();
}
function remember(section,value) {
  if (options.setup) return;
  try { localStorage.setItem(profileKeys[section],JSON.stringify(value)); }
  catch (error) { if (!options.shared) throw error; }
}
async function flushSection(section) {
  const job = profilePending.get(section);
  if (!job || job.busy) return;
  job.busy=true;
  clearTimeout(job.timer);
  try {
    while (job.value) {
      const value=job.value;
      job.value=null;
      await writeSection(section,value);
    }
  } catch (error) {
    announce(error.message || 'Changes saved only on this device.');
  } finally { profilePending.delete(section); }
}
function saveSection(section,value) {
  remember(section,value);
  if (!options.shared) return;
  const job=profilePending.get(section) || {};
  job.value=value;
  profilePending.set(section,job);
  clearTimeout(job.timer);
  job.timer=setTimeout(()=>flushSection(section),150);
}
function flushProfile() { for (const key of profilePending.keys()) flushSection(key); }
async function syncProfile() {
  const busy=()=>document.querySelector('#ho-setup[open],#ws-panel[open]') || document.hidden || state.modal || appEditor.editing || profilePending.size || photoBusy;
  if (syncing || busy()) return;
  syncing=true;
  const before=JSON.stringify(profile);
  try {
    const next=await getProfile();
    if (busy() || before!==JSON.stringify(profile)) return;
    const changed=k=>next[k] && next[k].revision!==profile[k]?.revision;
    if (['preferences','launcher','weather','boards'].some(k=>profile[k] && !next[k])) return location.reload();
    const prefs=changed('preferences'), layout=changed('launcher'), weather=changed('weather'), boards=changed('boards');
    const photoChanged=next.photo?.id && (next.photo.id!==displayedPhoto || next.photo.source!==profile.photo?.source || temporaryArtwork);
    profile=next;
    if (prefs) {
      Object.assign(state,appearance(next.preferences.value));
      document.getElementById('home-ops').toggleAttribute('data-monochrome',state.monochrome);
    }
    if (layout) appEditor.restore(next.launcher.value);
    if (weather) weatherUI.restore(next.weather.value);
    if (layout || prefs || boards) paint();
    if (prefs || (photoChanged && state.photoMode!=='off')) loadPhoto();
  } catch { /* Keep the current view and retry on the next poll. */ }
  finally { syncing=false; }
}
let profileIssue=false;
if (options.shared) {
  try {
    profile=await getProfile();
    // A new browser with defaults must never replace an existing profile.
    if (profile.migrate && !options.setup) {
      for (const section of Object.keys(profileKeys)) {
        const local=localSection(section);
        if (!profile[section] && local) {
          try { await writeSection(section,local,true); } catch { profileIssue=true; }
        }
      }
    }
  } catch { profileIssue=true; }
}
