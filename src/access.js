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
    if (response.status===429) throw Error('Too many attempts. Wait one minute and try again.');
    if (response.status===400) throw Error('Check your entries. Reload if your apps changed.');
    if (response.status===403) throw Error(op==='pair'?'Code invalid or expired. Generate a new code if needed.':'Check your current password and try again.');
    throw Error('Could not reach your dashboard. Try again.');
  }
  return response.json();
}
function passwordField(name,label,fresh=false) {
  return `<label class="ac-field">${label}<input name="${name}" type="password" required maxlength="256"
    ${fresh?'minlength="15" autocomplete="new-password"':'autocomplete="current-password"'}></label>`;
}
function newPasswordFields() {
  return passwordField('password','New password',true)+
    '<small>Use at least 15 characters. A unique passphrase works well.</small>'+
    passwordField('confirm','Repeat password',true);
}
function validatePassword(values) {
  if (values.password!==values.confirm) throw Error('The passwords do not match.');
  if (values.password===values.current) throw Error('Choose a different password.');
  if ([...values.password].length<15 || !values.password.trim()) throw Error('Use at least 15 characters.');
}
function guestLinks(apps) {
  return `<div class="ac-links">${apps.map(a=>`<a href="${accessEscape(a.href)}" rel="noreferrer">
    <span>${accessEscape(Array.from(a.name)[0]||'·')}</span><strong>${accessEscape(a.name)}</strong>
    ${a.status?`<i data-status="${accessEscape(a.status)}" title="${accessEscape(a.status)}" aria-label="${accessEscape(a.status)}"></i>`:''}
    <b aria-hidden="true">↗</b></a>`).join('')}</div>`;
}

async function entryPage() {
  const style=document.createElement('style');
  style.textContent=accessStyles;
  document.head.append(style);
  document.body.innerHTML='<main class="ac-entry"><div class="ac-shell" aria-live="polite">Opening HOME OPS…</div></main>';
  const shell=document.querySelector('.ac-shell');
  let view='', previous='';
  const brand=`<div class="ac-brand"><span>${accessMark}</span>HOME OPS</div>`;
  function render(data,mode) {
    view=mode;
    const guest=mode==='guest', login=mode==='login', recover=mode==='recover';
    const command=(data.container?(data.classic?'docker compose -f compose.yaml -f compose.local.yaml':'docker compose -f compose.install.yaml')+
      ' exec dashboard python server.py':'python3 server.py')+
      (recover?' --recover':' --pair');
    shell.innerHTML=brand+(guest?`
      <div class="ac-heading"><h1>Shared apps</h1><small>Guest</small></div>
      ${guestLinks(data.apps)}
      <button class="ac-quiet" id="ac-login">${accessShield} Admin sign in</button>`:`
      <h1>${login?'Welcome back':recover?'Recover access':'Create your admin account'}</h1>
      <form>
        <input type="text" name="username" value="admin" autocomplete="username" hidden>
        ${login?'<p>Sign in to manage your dashboard.</p>':`
          <p>Run this on the server in your installation folder. The code is valid for 10 minutes.</p>
          <code>${command}</code>
          ${recover?'<small>Recovery signs everyone out and makes all guest links private.</small>':''}
          <label class="ac-field">One-time code<input name="code" autocomplete="one-time-code" autocapitalize="none" spellcheck="false" required maxlength="32"></label>`}
        ${login?passwordField('password','Admin password'):newPasswordFields()}
        <div role="alert"></div>
        <button type="submit" class="ac-primary">${login?'Sign in':recover?'Reset password':'Create account'} <span>→</span></button>
      </form>
      ${data.paired?`<button class="ac-quiet" id="ac-recover">${login?'Forgot password?':'Back to sign in'}</button>`:''}
      ${data.apps.length?'<button class="ac-quiet" id="ac-guest">View shared apps</button>':''}`);
    const bind=(id,mode)=>{const el=shell.querySelector('#ac-'+id); if(el) el.onclick=()=>render(data,mode);};
    bind('login','login'); bind('recover',login?'recover':'login'); bind('guest','guest');
    const form=shell.querySelector('form');
    if (!form) return;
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
  let last=Date.now();
  function active(event) {
    if (!event.isTrusted || Date.now()-last<60000) return;
    last=Date.now();
    accountRequest('active').catch(()=>{});
  }
  for (const name of ['pointerdown','keydown','wheel']) window.addEventListener(name,active,{passive:true});
  window.addEventListener('pageshow',e=>{if(e.persisted)leaveDashboard();});
  const dialog=document.createElement('dialog');
  dialog.id='ac-admin';
  dialog.setAttribute('aria-labelledby','ac-title');
  dialog.addEventListener('close',()=>dialog.replaceChildren());
  root.append(dialog);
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
      <form><p>Confirm your password to edit apps for the next 15 minutes.</p>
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

async function openAdmin() {
  const dialog=document.getElementById('ac-admin');
  if (!dialog || dialog.open) return;
  dialog.innerHTML=`<div class="ac-top"><span>${accessShield}</span><h2 id="ac-title">Administration</h2>
    <button class="ac-close" aria-label="Close administration">×</button></div>
    <div class="ac-nav">${['Guests','Security','Sessions'].map((s,i)=>`<button data-pane="${i}" aria-pressed="${!i}">${s}</button>`).join('')}</div>
    <div class="ac-content">Loading…</div><div class="ac-message" role="status"></div>`;
  dialog.showModal();
  dialog.querySelector('.ac-close').onclick=()=>dialog.close();
  const panel=dialog.querySelector('.ac-content'),message=dialog.querySelector('.ac-message');
  const nav=[...dialog.querySelectorAll('[data-pane]')];
  let data,busy=false;
  const report=(text,error=false)=>{message.textContent=text;message.classList.toggle('ac-error',error);};
  async function submit(op,body,success,tab) {
    if (busy) return;
    busy=true;
    report('Working…');
    dialog.querySelectorAll('button:not(.ac-close)').forEach(el=>el.disabled=true);
    try {
      const result=await accountRequest(op,body);
      if (op==='logout') return leaveDashboard();
      data=op==='password'?await accountRequest('details'):result;
      if (!dialog.open || !panel.isConnected) return;
      show(tab);
      report(success);
    } catch(e) { report(e.message,true); }
    finally {
      busy=false;
      if(panel.isConnected) dialog.querySelectorAll('button').forEach(el=>el.disabled=false);
    }
  }
  function show(i) {
    report('');
    nav.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    panel.scrollTop=0;
    if (i===0) {
      panel.innerHTML=`<form>
        <div class="ac-heading"><h3>Guest access</h3><small></small></div>
        <p>Anyone with dashboard access can open shared links without signing in. Guests cannot edit.</p>
        ${data.apps.length>6?'<input class="ac-search" aria-label="Filter apps" type="search" placeholder="Filter by name or URL" autocomplete="off">':''}
        <div class="ac-list">${data.apps.map((app,k)=>`<label>
          <span><strong>${accessEscape(app.name)}</strong><small>${accessEscape(app.href)}</small></span>
          <select name="${app.id}" aria-label="Permission for ${accessEscape(app.name)}">
            ${[['private','Private'],['link','Link only'],['status','Link + status']].map(([v,n])=>`<option value="${v}" ${v===app.grant?'selected':''}>${n}</option>`).join('')}
          </select></label>`).join('') || '<p>No eligible apps yet. Add a shortcut with a plain URL.</p>'}</div>
        <small>Links with queries or fragments stay private.</small>
        <div class="ac-confirm">${passwordField('current','Confirm admin password')}</div>
        <div class="ac-actions"><button type="button" id="ac-private">Make all private</button><button class="ac-primary" type="submit">Save access</button></div>
      </form>`;
      const form=panel.querySelector('form'), selects=[...form.querySelectorAll('select')];
      const current=form.elements.current;
      const filter=form.querySelector('.ac-search');
      if (filter) {
        filter.oninput=()=>{
          const term=filter.value.trim().toLowerCase();
          selects.forEach((el,k)=>{
            const app=data.apps[k];
            el.closest('label').hidden=!(app.name+' '+app.href).toLowerCase().includes(term);
          });
        };
        filter.onkeydown=e=>{if(e.key==='Enter')e.preventDefault();};
      }
      const refresh=()=>{
        const count=selects.filter(el=>el.value!=='private').length;
        const dirty=selects.some((el,k)=>el.value!==data.apps[k].grant);
        panel.querySelector('.ac-heading small').textContent=dirty?'Unsaved':count?count+' shared':'Private';
        selects.forEach(el=>el.classList.toggle('ac-shared',el.value!=='private'));
        const adding=selects.some((el,k)=>el.value!=='private' && el.value!==data.apps[k].grant &&
          (el.value==='status' || data.apps[k].grant==='private'));
        current.disabled=!adding;
        current.closest('.ac-confirm').hidden=!adding;
      };
      form.onchange=refresh;
      refresh();
      panel.querySelector('#ac-private').onclick=()=>{
        if(filter){filter.value='';filter.oninput();}
        selects.forEach(el=>el.value='private');refresh();
      };
      form.onsubmit=e=>{
        e.preventDefault();
        const grants=Object.fromEntries(selects.filter(el=>el.value!=='private').map(el=>[el.name,el.value]));
        submit('share',{grants,current:current.value},'Guest permissions saved.',0);
      };
    } else if (i===1) {
      panel.innerHTML=`<form><h3>Change password</h3><p>Other sessions will end immediately.</p>
        ${passwordField('current','Current password')}${newPasswordFields()}
        <button type="submit" class="ac-primary">Update password</button></form>`;
      panel.querySelector('form').onsubmit=e=>{
        e.preventDefault();
        const values=Object.fromEntries(new FormData(e.target));
        try { validatePassword(values); } catch(error) {return report(error.message,true);}
        submit('password',{current:values.current,password:values.password},'Password updated. Other sessions ended.',1);
      };
    } else {
      panel.innerHTML=`<h3>Signed-in devices</h3><p>Sessions expire after 30 minutes of inactivity or 12 hours in total.</p>
        <div class="ac-list"><div><span><strong>This browser</strong><small>Signed in ${new Date(data.since*1000).toLocaleString()}</small></span><b>Active</b></div>
        <div><strong>Other sessions</strong><b>${data.sessions-1}</b></div></div>
        <div class="ac-actions"><button id="ac-revoke">End other sessions</button>
        <button class="ac-primary" id="ac-logout">Sign out</button></div>`;
      panel.querySelector('#ac-revoke').onclick=()=>submit('revoke',{},'Other sessions ended.',2);
      panel.querySelector('#ac-logout').onclick=()=>submit('logout',{},'',2);
    }
  }
  nav.forEach((button,i)=>button.onclick=()=>{if(data)show(i);});
  await submit('details',{},'',0);
}
