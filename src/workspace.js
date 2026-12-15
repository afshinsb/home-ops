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
    [/docker|portainer/,'boxes'],[/proxmox|pve/,'server'],[/jellyfin|plex|sonarr|radarr|cinema|movie/,'film'],
    [/pi.?hole|adguard|firewall/,'shield'],[/torrent|download/,'down'],[/backup|archive/,'archive'],
    [/storage|nas\b|cloud|files/,'drive'],[/grafana|uptime|monitor/,'activity'],[/home assistant|automation/,'zap']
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

function showWorkspace() {
  const dialog=document.getElementById('ws-panel');
  if(!dialog || dialog.open || appEditor.editing) return;
  dialog.innerHTML=`<div class="ws-header">${icon('grid')}<h2 id="ws-title">Workspace</h2>
    <button type="button" id="ws-close" aria-label="Close workspace">${icon('close',16)}</button></div>
    <nav>${['Dashboards','Services','Backup'].map((label,i)=>`<button type="button" data-ws="${i}">${label}</button>`).join('')}</nav>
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
    finally {busy=false;panel.inert=false;}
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
      <strong>Apps</strong>
      <div class="ws-choices">${state.apps.map(app=>`<label>
        <input type="checkbox" name="apps" value="${escapeHTML(app.id)}" ${board.apps.includes(app.id)?'checked':''}>${escapeHTML(app.name)}</label>`).join('')||'Add shortcuts using Edit apps.'}</div>
      <strong>Widgets</strong>
      <div id="ws-cards"></div>
      <button type="button" id="ws-add">+ Add widget</button>
      <div class="ws-actions">${item?'<button type="button" id="ws-remove">Remove</button>':''}
      <button class="ws-primary" type="submit">Save dashboard</button></div></form>`;
    const form=panel.querySelector('form'), cards=panel.querySelector('#ws-cards');
    form.elements.board.onchange=e=>boardForm(e.target.value);
    function addWidget(w={title:'',text:'',source:''}) {
      if(cards.children.length>=16)return say('Up to 16 widgets per dashboard.');
      const row=document.createElement('div');
      row.innerHTML=`<select aria-label="Widget source"><option value="">Text note</option>
        ${sources().map(s=>`<option value="${s.id}">${escapeHTML(s.name)}</option>`).join('')}
        ${w.source&&!sources().some(s=>s.id===w.source)?`<option value="${w.source}">Unavailable</option>`:''}</select>
        <button type="button" aria-label="Remove widget">${icon('close',14)}</button>
        <input aria-label="Widget title" placeholder="Title" maxlength="60" value="${escapeHTML(w.title)}">
        <textarea aria-label="Note" maxlength="280" placeholder="Write a note">${escapeHTML(w.text)}</textarea>`;
      const select=row.querySelector('select');
      select.value=w.source;
      select.onchange=()=>row.querySelector('textarea').hidden=!!select.value;
      select.onchange();
      row.querySelector('button').onclick=()=>row.remove();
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
      const next={id:item?.id || appEditor.uid(),name,apps:data.getAll('apps'),widgets};
      run(()=>saveBoard(item?boards().map(b=>b===item?next:b):[...boards(),next],next.id));
    };
  }
  function services() {
    const seen=new Set(state.apps.map(a=>safeUrl(a.href)));
    const apps=[];
    for (const source of sources()) {
      for (const app of source.apps) {
        const link=safeUrl(app.href);
        if (link && !seen.has(link)) {apps.push(app);seen.add(link);}
      }
    }
    panel.innerHTML=`<h3>Connections</h3>
      <p>Configure sources on the server in local/integrations.json or HOME_OPS_INTEGRATIONS. Checks run once a minute while the dashboard is open.</p>
      ${sources().map(s=>`<div class="ws-row">${escapeHTML(s.name)}${chip(escapeHTML(s.status),s.status==='reachable'?'good':'muted')}</div>`).join('')||'<p>No sources configured.</p>'}
      <h3>Discovered apps</h3><p>Review the destination before adding a shortcut.</p>
      ${apps.map((a,k)=>`<div class="ws-row"><span>${escapeHTML(a.name)}<small>${escapeHTML(a.href)}</small></span>
        <button data-import="${k}">Add</button></div>`).join('')||'<p>No new links.</p>'}
      <button id="ws-refresh">Refresh list</button>`;
    panel.querySelector('#ws-refresh').onclick=services;
    panel.querySelectorAll('[data-import]').forEach(button=>button.onclick=()=>run(async()=>{
      if (!await confirmEdit())return say('Changes cancelled.');
      const app=apps[Number(button.dataset.import)];
      const draft=structuredClone(profile.launcher?.value || appEditor.defaults());
      const id=appEditor.uid();
      draft.edits[id]={custom:true,name:app.name,href:app.href,icon:autoIcon(app.name+' '+app.kind,app.href),description:''};
      (draft.groups.find(g=>g.id==='tools')||draft.groups[0]).items.push(id);
      await writeSection('launcher',draft);
      appEditor.restore(draft);
      paint();
      services();
      say('Shortcut added to the main launcher.');
    }));
  }
  function backup() {
    panel.innerHTML=`<h3>Dashboard configuration</h3>
      <p>Export your shortcuts, appearance, dashboards and saved locations. Keep this file private. It contains app URLs.</p>
      <p>Accounts, guest permissions, background files, server catalogs and integration credentials stay on the server.</p>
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
    if (i===1) services();
    if (i===2) backup();
    panel.scrollTop=0;
  }
  tabs.forEach((b,i)=>b.onclick=()=>tab(i));
  tab(0);
}
