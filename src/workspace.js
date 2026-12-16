// Each board is a view of existing shortcuts. Data sources stay on the server.
let selectedBoard='';
try { if (options.workspace) selectedBoard=sessionStorage.getItem('home-ops.board') || ''; } catch {}
function selectBoard(id) {
  selectedBoard=id;
  try {sessionStorage.setItem('home-ops.board',id);} catch {}
  state.filter='all';
  paint();
}
const boards=()=>profile.boards?.value?.items || [];
const boardNow=()=>options.workspace ? boards().find(b=>b.id===selectedBoard) : undefined;
const sources=()=>state.data.integrations || [];
function autoIcon(name,link) {
  const text=(name+' '+link).toLowerCase();
  for (const [pattern,mark] of [
    [/docker|portainer/,'boxes'],[/proxmox|pve/,'server'],[/jellyfin|plex|sonarr|radarr|cinema|movie|seerr|emby|lidarr|readarr/,'film'],
    [/pi.?hole|adguard|firewall/,'shield'],[/torrent|download/,'down'],[/backup|archive/,'archive'],
    [/storage|nas\b|cloud|files|immich/,'drive'],[/grafana|uptime|monitor|prometheus|alertmanager/,'activity'],[/home.?assistant|automation/,'zap']
  ]) if(pattern.test(text)) return mark;
  return 'grid';
}

function boardPicker() {
  if (!options.workspace || !boards().length) return '';
  return `<select id="ws-picker" aria-label="Dashboard"><option value="">Overview</option>${boards().map(b=>
    `<option value="${b.id}" ${b.id===selectedBoard?'selected':''}>${escapeHTML(b.name)}</option>`).join('')}</select>`;
}
function widgetMarkup() {
  if (appEditor.editing) return '';
  const board=boardNow();
  const widgets=board?board.widgets:sources().map(s=>({source:s.id}));
  if (!widgets.length) return '';
  return `<div class="ws-widgets">${widgets.map(widget=>{
    const source=sources().find(s=>s.id===widget.source);
    const status=source?.status || 'unavailable';
    const tone=status==='reachable'?'good':status==='loading'?'muted':'warn';
    const title=widget.title || source?.name || (widget.source?'Missing integration':'Note');
    const readings=Object.entries(source?.metrics || {});
    return `<section class="ws-widget"><h3>${icon(source?autoIcon(source.kind,''):'journal',16)}${escapeHTML(title)}</h3>
      ${!widget.source?`<p>${escapeHTML(widget.text)}</p>`:readings.length?readings.map(([label,value])=>
        `<div><span>${escapeHTML(label)}</span><b>${number.format(value)}</b></div>`).join(''):chip(escapeHTML(status),tone)}</section>`;
  }).join('')}</div>`;
}

function installWorkspace(root) {
  if (!options.workspace) return;
  root.addEventListener('change',e=>{
    if(e.target.id!=='ws-picker')return;
    selectBoard(e.target.value);
  });
  const dialog=document.createElement('dialog');
  dialog.id='ws-panel';
  dialog.setAttribute('aria-labelledby','ws-title');
  dialog.addEventListener('close',()=>dialog.replaceChildren());
  root.append(dialog);
}

function showWorkspace(initial=0) {
  const dialog=document.getElementById('ws-panel');
  if(!dialog || dialog.open || appEditor.editing) return;
  dialog.innerHTML=`<div class="ws-header">${icon('grid')}<h2 id="ws-title">Workspace</h2>
    <button type="button" id="ws-close" aria-label="Close workspace">${icon('close',16)}</button></div>
    <nav>${['Dashboards','Services','Backup','Hosts'].map((label,i)=>`<button type="button" data-ws="${i}"><i>${icon(['grid','boxes','archive','server'][i],16)}</i>${label}</button>`).join('')}</nav>
    <div class="ws-content"></div><p role="status"></p>`;
  dialog.showModal();
  const panel=dialog.querySelector('.ws-content'), message=dialog.querySelector('[role=status]');
  const tabs=[...dialog.querySelectorAll('[data-ws]')];
  let busy=false;
  const say=text=>message.textContent=text;
  dialog.querySelector('#ws-close').onclick=()=>dialog.close();
  async function run(fn) {
    if(busy) return;
    busy=true;panel.inert=true;
    say('Working…');
    try {await fn();}
    catch(e) {say(e.message || 'Failed. Reload and try again.');}
    finally {busy=false;panel.inert=false;if(message.textContent==='Working…')say('');}
  }
  async function saveBoard(items,id) {
    if (!await confirmEdit()) return say('Changes cancelled.');
    await writeSection('boards',{items});
    selectBoard(id);
    boardForm(id);
    say('Dashboards saved.');
  }
  function boardForm(id) {
    const item=boards().find(b=>b.id===id);
    const board=item || {name:'',apps:[],widgets:[]};
    panel.innerHTML=`<form>
      <label>Dashboard<select name="board"><option value="">New dashboard</option>
        ${boards().map(b=>`<option value="${b.id}" ${b.id===item?.id?'selected':''}>${escapeHTML(b.name)}</option>`).join('')}</select></label>
      <label>Name<input name="label" maxlength="40" placeholder="Movie night" value="${escapeHTML(board.name)}" required></label>
      <strong class="ws-order-title">App order</strong>
      <div class="ws-order" aria-label="Selected apps"></div>
      <strong>Apps</strong>
      <div class="ws-choices">${state.apps.map(app=>`<label>
        <input type="checkbox" name="apps" value="${escapeHTML(app.id)}" ${board.apps.includes(app.id)?'checked':''}>${escapeHTML(app.name)}</label>`).join('')||'Add shortcuts using Edit apps.'}</div>
      <strong>Widgets</strong>
      <div id="ws-cards"></div>
      <button type="button" id="ws-add">+ Add widget</button>
      <div class="ws-actions">${item?'<button type="button" id="ws-remove">Remove</button>':''}
      <button class="ws-primary" type="submit">Save dashboard</button></div></form>`;
    const form=panel.querySelector('form'), cards=panel.querySelector('#ws-cards');
    const order=form.querySelector('.ws-order');
    const names=new Map(state.apps.map(a=>[a.id,a.name]));
    function addApp(id){
      const row=document.createElement('div');
      row.dataset.app=id;
      const label=names.get(id)||'Unavailable app';
      row.innerHTML=grip(label)+'<span>'+escapeHTML(label)+'</span>';
      order.append(row);
    }
    board.apps.forEach(addApp);
    form.querySelector('.ws-choices').onchange=({target})=>{
      if(target.checked)addApp(target.value);
      else [...order.children].find(el=>el.dataset.app===target.value)?.remove();
    };
    function grip(label){
      return '<button type="button" class="ws-grip" aria-label="Move '+escapeHTML(label)+'" title="Drag or use arrow keys">⠿</button>';
    }
    for(const list of [order,cards]) enableReorder(list,say);
    form.elements.board.onchange=e=>boardForm(e.target.value);
    function addWidget(w={title:'',text:'',source:''}) {
      if(cards.children.length>=16)return say('Up to 16 widgets per dashboard.');
      const row=document.createElement('div');
      row.innerHTML=`${grip(w.title||"widget")}<select aria-label="Widget source"><option value="">Text note</option>
        ${sources().map(s=>`<option value="${s.id}">${escapeHTML(s.name)}</option>`).join('')}
        ${w.source&&!sources().some(s=>s.id===w.source)?`<option value="${w.source}">Unavailable</option>`:''}</select>
        <button type="button" aria-label="Remove widget">${icon('close',14)}</button>
        <input aria-label="Widget title" placeholder="Title" maxlength="60" value="${escapeHTML(w.title)}">
        <textarea aria-label="Note" maxlength="280" placeholder="Write a note">${escapeHTML(w.text)}</textarea>`;
      const select=row.querySelector('select');
      select.value=w.source;
      select.onchange=()=>row.querySelector('textarea').hidden=!!select.value;
      select.onchange();
      row.querySelector('button:not(.ws-grip)').onclick=()=>row.remove();
      cards.append(row);
    }
    board.widgets.forEach(addWidget);
    panel.querySelector('#ws-add').onclick=()=>{addWidget();cards.lastElementChild?.querySelector('select').focus();};
    if(item) panel.querySelector('#ws-remove').onclick=()=>{
      if(confirm('Remove this dashboard? Your shortcuts stay available.')) run(()=>saveBoard(boards().filter(b=>b!==item),''));
    };
    form.onsubmit=e=>{
      e.preventDefault();
      const data=new FormData(form),name=data.get('label').trim();
      if(!name || boards().some(b=>b!==item && b.name.toLowerCase()===name.toLowerCase()))return say('Choose a unique name.');
      if(!item && boards().length>=16)return say('Up to 16 dashboards per profile.');
      const widgets=Array.from(cards.children,row=>({source:row.querySelector('select').value,
        title:row.querySelector('input').value.trim(),text:row.querySelector('textarea').value.trim()}));
      const next={id:item?.id || appEditor.uid(),name,apps:[...order.children].map(row=>row.dataset.app),widgets};
      run(()=>saveBoard(item?boards().map(b=>b===item?next:b):[...boards(),next],next.id));
    };
  }
  const adapters={
    docker:['Docker','Use a restricted read-only proxy.'],
    proxmox:['Proxmox','API token ID and value without the PVEAPIToken prefix.'],
    jellyfin:['Jellyfin','API key'],plex:['Plex','Plex token'],
    pihole:['Pi-hole','Pi-hole v6 session ID. Renew it when it expires.'],
    adguard:['AdGuard Home','Enter username:password.'],
    sonarr:['Sonarr','API key'],radarr:['Radarr','API key'],
    qbittorrent:['qBittorrent','API key for version 5.2 or later.'],
    emby:['Emby','API key'],lidarr:['Lidarr','API key'],readarr:['Readarr','API key'],
    prowlarr:['Prowlarr','API key'],seerr:['Seerr','API key'],immich:['Immich','Server statistics API key'],
    portainer:['Portainer','API key'],homeassistant:['Home Assistant','Long-lived access token'],
    prometheus:['Prometheus','Optional bearer token'],alertmanager:['Alertmanager','Optional bearer token'],
    traefik:['Traefik','Optional bearer token'],
    json:['Custom JSON','Optional bearer token. Use the full endpoint URL.']
  };
  const connectionHeaders={'X-Home-Ops':'connections','Content-Type':'application/json'};
  let catalog, inventory={apps:[]};
  async function loadServices() {
    const res=await fetch('/api/connections',{headers:connectionHeaders});
    if(!res.ok)throw Error('Unable to load services. Sign in again.');
    catalog=await res.json();
    await refresh();
    inventory=await discoveredApps();
    services();
  }
  async function changeConnection(payload) {
    if(!await confirmEdit())return say('Changes cancelled.');
    const res=await fetch('/api/connections',{method:'POST',headers:connectionHeaders,
      signal:AbortSignal.timeout(12000),body:JSON.stringify({...payload,revision:catalog.revision})});
    if(res.status===409)throw Error('Services changed on another device. Reopen Services.');
    if(res.status===503){
      const problem=await res.json().catch(()=>({}));
      throw Error(problem.error||'Storage unavailable. Check the server configuration.');
    }
    if(res.status===428)throw Error('Confirm your password and try again.');
    if(!res.ok)throw Error(res.status===400?'Check the URLs, credentials and metric paths. Use HTTPS with credentials.':'Unable to save. Check your session and storage.');
    if(payload.op==='test'){
      const {status}=await res.json();
      const messages={reachable:'Connected · Metrics verified',offline:'Cannot connect. Check address and TLS.',
        unauthorized:'Access denied. Check the credential.',degraded:'Service returned an HTTP error.',
        invalid:'Unexpected response. Check the service and API path.',busy:'Another test is running.'};
      return say(messages[status]||'Test unavailable.');
    }
    await loadServices();
    say(payload.op==='remove'?'Service removed.':'Saved. Refresh the list in a few seconds for results.');
  }
  function connectionForm(item={}) {
    say('');
    panel.innerHTML=`<form autocomplete="off" id="ws-service">
      <h3>${item.id?'Edit':'Add'} service</h3>
      <label>Service<select name="adapter">${Object.entries(adapters).map(([key,[label]])=>
        `<option value="${key}">${label}</option>`).join('')}</select></label>
      <label>Display name<input name="title" required maxlength="60"></label>
      <label>API URL<input name="endpoint" required type="url" maxlength="1024" placeholder="https://media.example.org"></label>

      <label>Shortcut URL<input name="link" type="url" maxlength="1024" placeholder="Optional"></label>
      <div id="ws-discovery"><label>Docker web origin (optional)
        <input name="webOrigin" type="url" placeholder="https://apps.example.org" maxlength="512"></label>
        <small>Enter a scheme and hostname without a port to suggest published web apps. Leave empty for labels only. Check each link before importing.</small>
      </div>
      <label>Credential<input name="credential" type="password" autocomplete="new-password" maxlength="4096"
        placeholder="${item.hasKey?'Leave blank to keep saved credential':'Optional'}"></label>
      <small id="ws-help"></small>
      <small>Saved credentials are encrypted on this server.</small>
      ${item.hasKey?'<label class="ws-inline"><input name="clearKey" type="checkbox">Remove saved credential</label>':''}
      <div id="ws-fields" hidden><strong>Numeric metrics</strong><p>Label and field path, for example Room °C and room.temp</p></div>
      <div class="ws-actions">
        ${item.id?'<button type="button" id="ws-remove-service">Remove</button>':''}
        <button type="button" id="ws-cancel">Cancel</button>
        <button type="submit" value="test">Test connection</button><button class="ws-primary">Save service</button>
      </div></form>`;
    const form=panel.querySelector('form'), f=form.elements, fields=form.querySelector('#ws-fields');
    form.oninput=e=>{
      say('');
      if(e.target.name==='endpoint'&&f.credential.value)f.credential.value='';
    };
    const shortcuts=state.apps.filter(a=>a.href&&safeUrl(a.href));
    if(!item.id&&shortcuts.length){
      const picker=document.createElement('select');
      picker.add(new Option('Use an existing app…',''));
      shortcuts.forEach((a,i)=>picker.add(new Option(a.name,String(i))));
      picker.setAttribute('aria-label','Use an existing app');
      form.querySelector('h3').after(picker);
      picker.onchange=()=>{
        if(!picker.value)return;
        const app=shortcuts[Number(picker.value)];
        const url=new URL(app.href,location.origin);
        const hint=(app.name+' '+url.hostname).toLowerCase().replace(/[^a-z0-9]/g,'');
        const type=Object.keys(adapters).find(k=>k!=='json'&&hint.includes(k));
        f.credential.value='';
        f.link.value=url.origin+url.pathname;
        f.endpoint.value=url.origin;
        f.title.value=app.name;
        named=true;
        f.adapter.value=type||'json';
        f.adapter.onchange();
        say(type?'Check the API address before testing.':'Choose the service and verify its API address.');
      };
    }
    f.adapter.value=item.type||'docker';
    f.title.value=item.name||'';
    f.endpoint.value=item.url||'';
    f.link.value=item.link||'';
    f.webOrigin.value=item.webOrigin||'';
    const pairs=Object.entries(item.fields||{});
    for(let i=0;i<6;i++){
      const row=document.createElement('div');
      row.className='ws-actions';
      row.innerHTML=`<input aria-label="Metric ${i+1} label" maxlength="32" placeholder="Label"><input aria-label="Metric ${i+1} path" maxlength="150" placeholder="Field path">`;
      const [label,path]=row.querySelectorAll('input');
      [label.value,path.value]=pairs[i]||['',''];
      fields.append(row);
    }
    let named=!!item.name;
    f.title.oninput=()=>{named=!!f.title.value.trim();};
    f.adapter.onchange=()=>{
      f.credential.value='';
      if(!named)f.title.value=adapters[f.adapter.value][0];
      fields.hidden=f.adapter.value!=='json';
      f.webOrigin.disabled=f.adapter.value!=='docker';
      form.querySelector('#ws-discovery').hidden=f.webOrigin.disabled;
      form.querySelector('#ws-help').textContent=adapters[f.adapter.value][1];
      f.title.placeholder=adapters[f.adapter.value][0];
    };
    f.adapter.onchange();
    if(f.clearKey)f.clearKey.onchange=()=>{f.credential.value='';f.credential.disabled=f.clearKey.checked;};
    form.querySelector('#ws-cancel').onclick=()=>{say('');services();};
    if(item.id)form.querySelector('#ws-remove-service').onclick=()=>{
      if(confirm('Remove this service and its credential? Existing shortcuts and dashboard widgets will remain.'))
        run(()=>changeConnection({op:'remove',id:item.id}));
    };
    form.onsubmit=e=>{
      e.preventDefault();
      const source={type:f.adapter.value,name:f.title.value.trim(),url:f.endpoint.value.trim()};
      if(f.link.value.trim())source.link=f.link.value.trim();
      if(source.type==='docker'&&f.webOrigin.value.trim())source.webOrigin=f.webOrigin.value.trim();
      if(source.type==='json'){
        const entries=[...fields.querySelectorAll('.ws-actions')].map(row=>
          [...row.querySelectorAll('input')].map(input=>input.value.trim())).filter(pair=>pair.some(Boolean));
        source.fields=Object.fromEntries(entries);
        if(!entries.length||entries.some(pair=>!pair.every(Boolean))||Object.keys(source.fields).length!==entries.length)
          return say('Use a unique label and a field path for each metric.');
      }
      const payload={op:e.submitter?.value==='test'?'test':item.id?'edit':'add',id:item.id,source};
      if(f.clearKey?.checked||f.credential.value)payload.credential=f.credential.value;
      if(item.hasKey&&payload.credential===undefined&&(item.url!==source.url||item.type!==source.type))
        return say('Re-enter or remove the credential before changing the API URL or service.');
      run(()=>changeConnection(payload));
    };
    panel.scrollTop=0;
  }
  function services() {
    const seen=new Set(state.apps.map(a=>safeUrl(a.href)));
    const apps=[];
    for (const source of [inventory]) {
      for (const app of source.apps) {
        const link=safeUrl(app.href);
        if (link && !seen.has(link)) {apps.push(app);seen.add(link);}
      }
    }
    panel.innerHTML=`<div class="ws-actions"><h3>Connections</h3><button class="ws-primary" id="ws-add-service">Add service</button></div>

      ${catalog.items.map((s,i)=>{
        const status=sources().find(row=>row.id===s.id)?.status||'loading';
        return `<div class="ws-row"><span>${escapeHTML(s.name)}<small>${adapters[s.type][0]}</small></span>
          ${chip(escapeHTML(status),status==='reachable'?'good':'muted')}
          ${s.fixed?'<small>Server</small>':`<button data-edit-service="${i}">Edit</button>`}</div>`;
      }).join('')||'<p>No services yet. Add a service to see its metrics on the overview.</p>'}
      <div class="ws-actions"><h3>Discovered apps</h3><button id="ws-refresh">Refresh</button></div>
      <p>${escapeHTML(inventory.message||'Review addresses before importing.')}</p>
      ${apps.length?'<label class="ws-inline"><input id="ws-all" type="checkbox">Select all</label>':''}
      ${apps.length?`<label>Add to<select id="ws-group"><option value="">Suggested categories</option>${appEditor.groups.map(([key,name])=>
        `<option value="${escapeHTML(key)}" >${escapeHTML(name)}</option>`).join('')}</select></label>
        <button id="ws-import" class="ws-primary" disabled>Add selected</button>`:''}
      ${apps.map((a,k)=>`<label class="ws-inline ws-row"><input type="checkbox" data-import="${k}">
        <span>${escapeHTML(a.name)}<small>${escapeHTML(a.kind)} · ${escapeHTML(a.href)}</small></span></label>`).join('')||'<p>No new links.</p>'}
      `;
    panel.scrollTop=0;
    panel.querySelector('#ws-add-service').disabled=catalog.items.length>=24;
    panel.querySelector('#ws-add-service').onclick=()=>connectionForm();
    panel.querySelectorAll('[data-edit-service]').forEach(btn=>btn.onclick=()=>connectionForm(catalog.items[btn.dataset.editService]));
    panel.querySelector('#ws-refresh').onclick=()=>run(loadServices);
    const selected=()=>[...panel.querySelectorAll('[data-import]:checked')].map(el=>apps[Number(el.dataset.import)]);
    const add=panel.querySelector('#ws-import');
    if(!add)return;
    const all=panel.querySelector('#ws-all');
    all.onchange=()=>{
      panel.querySelectorAll('[data-import]').forEach(box=>box.checked=all.checked);
      panel.querySelector('[data-import]').onchange();
    };
    panel.querySelectorAll('[data-import]').forEach(box=>box.onchange=()=>{
      all.checked=selected().length===apps.length;
      all.indeterminate=selected().length>0&&!all.checked;
      const count=selected().length;
      add.disabled=!count;
      add.textContent=count?'Add selected ('+count+')':'Add selected';
    });
    add.onclick=()=>run(async()=>{
      if (!await confirmEdit())return say('Changes cancelled.');
      const draft=structuredClone(profile.launcher?.value || appEditor.defaults());
      const chosen=panel.querySelector('#ws-group').value;
      for(const app of selected()){
        const id=appEditor.uid();
        draft.edits[id]={custom:true,name:app.name,href:app.href,icon:autoIcon(app.name,app.href),description:''};
        const target=draft.groups.find(g=>g.id===(chosen||suggestGroup(app)))||draft.groups[0];
        target.items.push(id);
      }
      await writeSection('launcher',draft);
      appEditor.restore(draft);
      paint();
      services();
      say('Apps added.');
    });
  }
  function backup() {
    panel.innerHTML=`<h3>Dashboard configuration</h3>
      <p>Export your shortcuts, appearance, dashboards and saved locations. Keep this file private. It contains app URLs.</p>
      <p>Accounts, guest permissions, background files, server catalogs, hosts, services and credentials stay on the server.</p>
      <button id="ws-export" class="ws-primary">Export JSON</button>
      <h3>Restore configuration</h3><p>Use a trusted HOME OPS export. Restoring replaces the shared configuration for every device. The previous version is kept for undo.</p>
      <input id="ws-file" aria-label="Backup file" type="file" accept=".json,application/json">
      <div class="ws-actions"><button id="ws-undo">Undo last restore</button><button id="ws-restore">Import &amp; restore</button></div>`;
    const headers={'X-Home-Ops':'backup','Content-Type':'application/json'};
    panel.querySelector('#ws-export').onclick=()=>run(async()=>{
      const res=await fetch('/api/export',{headers});
      if (!res.ok) throw Error('Export unavailable.');
      const url=URL.createObjectURL(await res.blob()), a=document.createElement('a');
      a.href=url;a.download='home-ops-'+new Date().toISOString().slice(0,10)+'.json';a.click();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      say('Export prepared.');
    });
    for (const op of ['restore','undo']) panel.querySelector('#ws-'+op).onclick=()=>run(async()=>{
      let body='{}';
      if (op==='restore') {
        const file=panel.querySelector('#ws-file').files[0];
        if(!file || file.size>768*1024)throw Error('Choose a HOME OPS file up to 768 KiB.');
        let doc;
        try {doc=JSON.parse(await file.text());}catch{throw Error('Invalid JSON file.');}
        if(doc?.format!=='home-ops/1' || !doc.sections)throw Error('Unrecognized export.');
        body=JSON.stringify(doc);
      }
      if (!confirm('Replace the current configuration on all devices?') || !await confirmEdit())return say('No changes made.');
      const res=await fetch('/api/'+op,{method:'POST',body,headers});
      if(!res.ok)throw Error(op==='undo'?'No previous restore available.':'Could not restore. Check your file and try again.');
      location.reload();
    });
  }
  function tab(i) {
    if (busy) return;
    say('');
    tabs.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    if (i===0) boardForm(selectedBoard);
    if (i===1) {panel.replaceChildren();run(loadServices);}
    if (i===2) backup();
    if (i===3) {panel.replaceChildren();run(hostManager(panel,run,say));}
    panel.scrollTop=0;
  }
  tabs.forEach((b,i)=>b.onclick=()=>tab(i));
  tab(initial);
}

function enableReorder(list,say){
  const move=(row,target,after)=>{
    if(!target||row===target)return;
    if(after)target.after(row);else target.before(row);
    const pos=[...list.children].indexOf(row)+1;
    say('Position '+pos+' of '+list.children.length);
  };
  list.onkeydown=e=>{
    if(!e.target.matches('.ws-grip')||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();
    const row=e.target.parentElement,down=['ArrowDown','ArrowRight'].includes(e.key);
    move(row,down?row.nextElementSibling:row.previousElementSibling,down);
    e.target.focus();
  };
  list.onpointerdown=e=>{
    if(!e.target.matches('.ws-grip')||e.button!==0||!e.isPrimary)return;
    e.preventDefault();
    const row=e.target.parentElement,scroll=list.closest('.ws-content');
    list.setPointerCapture(e.pointerId);
    row.classList.add('ws-moving');
    let target,after,frame,y=e.clientY;
    function draw(){
      const box=scroll.getBoundingClientRect();
      const step=y<box.top+28?-7:y>box.bottom-28?7:0;
      const old=scroll.scrollTop;
      if(step)scroll.scrollTop+=step;
      target?.classList.remove('ws-before','ws-after');
      target=[...list.children].find(el=>el.getBoundingClientRect().bottom>=y)||list.lastElementChild;
      if(target&&target!==row){
        after=!!(row.compareDocumentPosition(target)&Node.DOCUMENT_POSITION_FOLLOWING);
        target.classList.add(after?'ws-after':'ws-before');
      }
      if(scroll.scrollTop!==old)frame=requestAnimationFrame(draw);
    }
    list.onpointermove=event=>{
      y=event.clientY;
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(draw);
    };
    list.onlostpointercapture=list.onpointercancel=list.onpointerup=event=>{
      cancelAnimationFrame(frame);
      list.onpointermove=list.onlostpointercapture=list.onpointercancel=list.onpointerup=null;
      if(event.type==='pointerup'){
        y=event.clientY;draw();cancelAnimationFrame(frame);
        move(row,target,after);
      }
      row.classList.remove('ws-moving');
      target?.classList.remove('ws-before','ws-after');
    };
  };
}

function suggestGroup(app){
  return ({film:'media',down:'media',drive:'storage',archive:'storage',server:'admin',
    boxes:'admin',shield:'admin',activity:'admin'})[autoIcon(app.name,app.href)]||'tools';
}
async function discoveredApps(){
  const seen=new Set(state.apps.map(a=>safeUrl(a.href)));
  const apps=[];
  let message='';
  const add=app=>{
    const url=/^https?:\/\//i.test(app.href)&&safeUrl(app.href);
    if(url&&!seen.has(url)&&apps.length<150){
      seen.add(url);apps.push({...app,href:url});
    }
  };
  for(const source of sources())for(const app of source.apps||[])add(app);
  for(const url of options.healthUrls||[])add({name:new URL(url).hostname,href:url,kind:'Health check'});
  try{
    const res=await fetch('/api/discovery',{headers:{'X-Home-Ops':'discovery'},signal:AbortSignal.timeout(5000)});
    if(!res.ok)throw Error();
    const data=await res.json();
    for(const app of data.apps)add(app);
    if(['invalid','stale'].includes(data.status))message='Host inventory needs a refresh.';
    if(!apps.length&&!message)message=data.status==='absent'?'Connect Docker or enable discovery on a host agent.':'No new apps found.';
  }catch{message='Host inventory unavailable. Try again.';}
  return {apps,message};
}
