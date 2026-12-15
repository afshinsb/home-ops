// The signed-out page gets this module alone. It never needs the private bundle.
const accessEscape=value=>String(value).replace(/[&<>"']/g,c=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
})[c]);
const accessMark='<svg width="32" height="32" viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 16 18 4l14 12v14H4z"/><path d="M11 18h14M11 24h14" stroke-dasharray="1 5 9"/></svg>';
const accessShield='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M12 2 3.8 5v6c0 5 3.4 8.4 8.2 11 4.8-2.6 8.2-6 8.2-11V5z"/><path d="m8.5 12 2.3 2.3 4.8-5"/></svg>';

let leaving=false;
function leaveDashboard() {
  if (leaving) return;
  leaving=true;
  document.body.hidden=true;
  location.reload();
}
const fetch=async (...args)=>{
  const response=await window.fetch(...args);
  if (response.status===401) leaveDashboard();
  return response;
};
async function accountRequest(op,data={}) {
  const response=await fetch('/api/access/'+op,{method:'POST',signal:AbortSignal.timeout(12000),
    headers:{'Content-Type':'application/json','X-Home-Ops':'access'},body:JSON.stringify(data)});
  if (!response.ok) {
    if (response.status===409) {
      const error=Error(op==='revoke-one'?'That session has already ended.':'Apps or permissions changed elsewhere. Reload to review the latest settings.');
      error.conflict=true;
      throw error;
    }
    if (response.status===429) throw Error('Too many attempts. Wait one minute and try again.');
    if (response.status===400) throw Error('Check your entries. Reload if your apps changed.');
    if (response.status===403) throw Error(op==='pair'?'Code invalid or expired. Generate a new code if needed.':'Check your current password and try again.');
    throw Error('Could not reach your dashboard. Try again.');
  }
  return response.json();
}
const passwordMinimum=15;
function passwordField(name,label,fresh=false) {
  return `<label class="ac-field">${label}<input name="${name}" type="password" required maxlength="256"
    ${fresh?`minlength="${passwordMinimum}" autocomplete="new-password"`:'autocomplete="current-password"'}></label>`;
}
function newPasswordFields() {
  return passwordField('password','New password',true)+
    `<small>Use at least ${passwordMinimum} characters. A unique passphrase works well.</small>`+
    passwordField('confirm','Repeat password',true);
}
function validatePassword(values) {
  if (values.password!==values.confirm) throw Error('The passwords do not match.');
  if (values.password===values.current) throw Error('Choose a different password.');
  if ([...values.password].length<passwordMinimum || !values.password.trim()) throw Error(`Use at least ${passwordMinimum} characters.`);
}
function guestLinks(apps) {
  return `<div class="ac-links">${apps.map(a=>`<a href="${accessEscape(a.href)}" rel="noreferrer">
    <span>${accessEscape(Array.from(a.name)[0]||'·')}</span><strong>${accessEscape(a.name)}</strong>
    ${a.status?`<i data-status="${accessEscape(a.status)}" title="${accessEscape(a.status)}" aria-label="${accessEscape(a.status)}"></i>`:''}
    <b aria-hidden="true">↗</b></a>`).join('')}</div>`;
}

// The signed-out landscape is local artwork. It never reads the owner's photos.
function entryLandscape() {
  let seed=3721;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  function ridge(heights,roughness,color){
    function split(x,y,end,last,scale){
      if(end-x<4)return 'L'+end+' '+Math.round(last);
      const mid=(x+end)/2,level=(y+last)/2+(rand()-.5)*scale;
      return split(x,y,mid,level,scale*.58)+split(mid,level,end,last,scale*.58);
    }
    const path=heights.slice(1).map((h,i)=>split(i*100,heights[i],(i+1)*100,h,roughness)).join('');
    return `<path fill="${color}" d="M0 ${heights[0]}${path}V1000H0Z"/>`;
  }
  return `<div class="ac-scenery" aria-hidden="true"><div class="ac-sun"></div>
    <svg viewBox="0 0 1600 1000" preserveAspectRatio="none">
      <defs><linearGradient id="ac-dusk" x2="0" y2="1">
        <stop stop-color="#655583"/><stop offset="1" stop-color="#f1a499"/>
      </linearGradient><linearGradient id="ac-night" x2="0" y2="1">
        <stop stop-color="#36365f"/><stop offset="1" stop-color="#12182f"/>
      </linearGradient></defs>
      ${ridge([430,480,460,505,472,510,489,535,550,504,539,509,521,463,425,447,381],42,'url(#ac-dusk)')}
      ${ridge([348,381,453,485,533,546,590,567,581,589,543,579,534,571,505,465,473],38,'#554e78')}
      ${ridge([516,549,523,578,590,638,657,642,615,617,605,611,556,537,472,409,366],29,'#44436b')}
      ${ridge([425,480,512,552,618,635,681,710,684,701,648,638,597,626,560,492,471],24,'url(#ac-night)')}
      ${ridge([560,620,654,679,717,770,798,823,798,767,727,676,668,629,561,567,514],16,'#1b203e')}
      ${ridge([632,673,719,755,789,831,881,903,891,859,820,779,752,708,696,611,553],19,'#11162d')}
    </svg></div>`;
}

async function entryPage() {
  const style=document.createElement('style');
  style.textContent=accessStyles;
  document.head.append(style);
  document.body.innerHTML=`<main class="ac-entry">${entryLandscape()}
    <div class="ac-time"><div></div><time></time></div>
    <div class="ac-shell" aria-live="polite">Opening HOME OPS…</div></main>`;
  const shell=document.querySelector('.ac-shell');
  const clock=document.querySelector('.ac-time');
  function tick(){
    const now=new Date();
    clock.firstChild.textContent=now.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'});
    clock.lastChild.textContent=now.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}).replace(/\s*[ap]m$/i,'');
    setTimeout(tick,60000-now.getSeconds()*1000-now.getMilliseconds());
  }
  tick();
  let view='', previous='';
  const brand=`<div class="ac-brand"><span>${accessMark}</span>HOME OPS</div>`;
  function render(data,mode) {
    view=mode;
    const guest=mode==='guest', login=mode==='login', recover=mode==='recover';
    const command=(data.container?(data.classic?'docker compose -f compose.yaml -f compose.local.yaml':'docker compose -f compose.install.yaml')+
      ' exec dashboard python server.py':'python3 server.py')+
      (recover?' --recover':' --pair');
    shell.parentNode.dataset.mode=mode;
    shell.innerHTML=login?`
      <div class="ac-avatar">${accessMark}</div>
      <h1>HOME OPS</h1>
      <form>
        <input type="text" name="username" value="admin" autocomplete="username" hidden>
        <div class="ac-unlock">
          <input type="password" name="password" aria-label="Admin password" autocomplete="current-password" required maxlength="256" placeholder="Enter password">
          <button type="submit" aria-label="Sign in" title="Sign in"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></button>
        </div>
        <div role="alert"></div>
      </form>
      <button type="button" class="ac-quiet" id="ac-recover">Forgot password?</button>
      ${data.apps.length?'<button class="ac-quiet" id="ac-guest">View shared apps</button>':''}
    `:brand+(guest?`
      <div class="ac-heading"><h1>Shared apps</h1><small>Guest</small></div>
      ${guestLinks(data.apps)}
      <button class="ac-quiet" id="ac-login">${accessShield} Admin sign in</button>`:`
      <h1>${recover?'Recover access':'Create your admin account'}</h1>
      <form>
        <input type="text" name="username" value="admin" autocomplete="username" hidden>
        <details class="ac-help">
          <summary>How do I get a ${recover?'recovery':'setup'} code?</summary>
          <ol>
            <li>Open a terminal on the HOME OPS server, locally or over SSH. Sign in as the account that runs HOME OPS.</li>
            <li>Run this command from your HOME OPS directory.
              <code>${accessEscape(command)}</code>
            </li>
            <li>Copy the code from the terminal into the one-time code field within 10 minutes. Keep it private.</li>
          </ol>
          <p>No server access? Ask the server administrator to ${recover?'reset the password':'complete setup'}.</p>
        </details>
          <label class="ac-field">One-time code<input name="code" autocomplete="one-time-code" autocapitalize="none" spellcheck="false" required maxlength="32"></label>
        ${newPasswordFields()}
        ${recover?'<small>Resetting signs everyone out and makes all guest links private.</small>':''}
        <div role="alert"></div>
        <button type="submit" class="ac-primary">${recover?'Reset password':'Create account'}</button>
      </form>
      ${data.paired?'<button class="ac-quiet" id="ac-recover">Back to sign in</button>':''}
      ${data.apps.length?'<button class="ac-quiet" id="ac-guest">View shared apps</button>':''}`);
    const bind=(id,mode)=>{const el=shell.querySelector('#ac-'+id); if(el) el.onclick=()=>render(data,mode);};
    bind('login','login'); bind('recover',login?'recover':'login'); bind('guest','guest');
    const form=shell.querySelector('form');
    if (!form) return;
    if(login && matchMedia('(pointer:fine)').matches) form.elements.password.focus({preventScroll:true});
    form.onsubmit=async event=>{
      event.preventDefault();
      const values=Object.fromEntries(new FormData(form));
      const submit=form.querySelector('[type=submit]');
      const error=form.querySelector('[role=alert]');
      if (submit.disabled) return;
      submit.disabled=true;
      error.textContent='';
      try {
        if (!login) validatePassword(values);
        await accountRequest(login?'login':'pair',{password:values.password,code:values.code});
        leaveDashboard();
      } catch(e) {
        error.textContent=e.message;
        if(login)form.elements.password.select();
        submit.disabled=false;
      }
    };
  }
  async function refreshEntry() {
    if (view && view!=='guest') return;
    try {
      const response=await fetch('/api/guest',{signal:AbortSignal.timeout(6000)});
      if (!response.ok) throw Error();
      const data=await response.json();
      if (view && view!=='guest') return;
      const current=JSON.stringify(data);
      if (current!==previous) render(data,!data.paired?'pair':data.apps.length?'guest':'login');
      previous=current;
    } catch {
      if (!view || view==='guest') {
        shell.innerHTML=brand+'<p>Dashboard unavailable. Reconnecting…</p>';
        previous='';
      }
    }
  }
  await refreshEntry();
  setInterval(refreshEntry,10000);
  window.addEventListener('pageshow',event=>{if(event.persisted)leaveDashboard();});
}

function installAccess(root) {
  if (!options.protected) return;
  const style=document.createElement('style');
  style.textContent=accessStyles;
  document.head.append(style);
  let last=Date.now()-60000;
  function active(event) {
    if (!event.isTrusted || Date.now()-last<60000) return;
    last=Date.now();
    accountRequest('active').catch(()=>{last=0;});
  }
  for (const name of ['pointerdown','keydown','wheel','touchstart']) window.addEventListener(name,active,{passive:true});
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden) accountRequest('check').catch(()=>{});
  });
  window.addEventListener('pageshow',e=>{if(e.persisted)leaveDashboard();});

}

async function confirmEdit() {
  if (document.getElementById('ac-confirm')) return false;
  if ((await accountRequest('edit')).allowed) return true;
  if (document.getElementById('ac-confirm')) return false;
  return new Promise(resolve=>{
    const d=document.createElement('dialog');
    d.id='ac-confirm';
    d.className='ac-shell';
    d.setAttribute('aria-labelledby','ac-verify-title');
    d.innerHTML=`<h1 id="ac-verify-title">Unlock editing</h1>
      <form><p>Confirm your password to edit this workspace for the next 15 minutes.</p>
      ${passwordField('current','Admin password')}<div role="alert"></div>
      <div class="ac-actions"><button type="button">Cancel</button>
      <button type="submit" class="ac-primary">Unlock</button></div></form>`;
    document.getElementById('home-ops').append(d);
    d.onclose=()=>{d.remove();resolve(d.returnValue==='ok');};
    d.querySelector('[type=button]').onclick=()=>d.close();
    d.querySelector('form').onsubmit=async event=>{
      event.preventDefault();
      const button=d.querySelector('[type=submit]');
      button.disabled=true;
      try {
        await accountRequest('edit',{current:event.target.elements.current.value});
        d.close('ok');
      } catch(error) {d.querySelector('[role=alert]').textContent=error.message;}
      finally {button.disabled=false;}
    };
    d.showModal();
  });
}
