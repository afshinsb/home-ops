// Host keys appear only in the successful registration or rotation response.
function hostManager(panel, run, say) {
  const headers={'X-Home-Ops':'hosts','Content-Type':'application/json'};
  let catalog;
  async function load() {
    const res=await fetch('/api/hosts',{headers});
    if(!res.ok)throw Error('Could not load hosts. Sign in again.');
    catalog=await res.json();
    await refresh();
    list();
  }
  function list() {
    const rows=catalog.hosts;
    panel.innerHTML=`<div class="ws-actions"><h3>Monitored hosts</h3>
      <button class="ws-primary" id="host-add" ${rows.length>=catalog.limit?'disabled':''}>Add host</button></div>
      ${rows.length?'':`<div class="host-intro">${icon('server',30)}<strong>Connect a computer</strong>
        <p>Give it a name, then run the lightweight agent on that machine. It sends CPU, memory, disk, uptime and network rates.</p></div>`}
      ${rows.map((h,i)=>{
        const sample=state.data.hosts[h.id];
        return `<div class="ws-row"><span><strong>${escapeHTML(h.name)}</strong>
          <small>${escapeHTML(h.role||'Agent')}${sample?.lastSeen?' · '+escapeHTML(relativeDate(sample.lastSeen)):''}</small></span>
          ${sample?.status==='running'?chip('Connected','good'):sample?.status==='offline'?chip('Offline','warn'):chip('Waiting','muted')}
          <button data-host-edit="${i}">Edit</button></div>`;
      }).join('')}
      ${catalog.fixed.length?'<h3>From your catalog</h3><p>Edit these machines in the server catalog.</p>':''}
      ${catalog.fixed.map(h=>`<div class="ws-row"><span>${escapeHTML(h.name)}</span><small>Read only</small></div>`).join('')}
      <p>${rows.length} of ${catalog.limit} agent slots used. Readings expire after 45 seconds.</p>
      <button id="host-refresh">Refresh hosts</button>`;
    panel.querySelector('#host-add').onclick=()=>edit({});
    panel.querySelector('#host-refresh').onclick=()=>run(load);
    panel.querySelectorAll('[data-host-edit]').forEach(b=>b.onclick=()=>edit(rows[b.dataset.hostEdit]));
    panel.scrollTop=0;
  }
  function edit(host) {
    say('');
    panel.innerHTML=`<form id="host-form">
      <h3>${host.id?'Edit host':'Add host'}</h3>
      <label>Host name<input name="title" required maxlength="60" placeholder="Office computer"></label>
      <label>Role (optional)<input name="role" maxlength="40" placeholder="File storage"></label>
      <p>${host.id?'Renaming keeps the current key and metrics.':'A unique host key will appear once. Copy it before leaving this window.'}</p>
      <div class="ws-actions"><button type="button" id="host-cancel">Cancel</button>
        <button class="ws-primary">${host.id?'Save changes':'Create host key'}</button></div>
      ${host.id?`<h3>Agent access</h3><p>Replacing the key or removing this host immediately stops the old agent from reporting.</p>
        <div class="ws-actions"><button type="button" id="host-rotate">Replace key</button>
        <button type="button" id="host-remove">Remove host</button></div>`:''}</form>`;
    const form=panel.querySelector('form');
    form.elements.title.value=host.name||'';
    form.elements.role.value=host.role||'';
    form.querySelector('#host-cancel').onclick=()=>{say('');list();};
    form.onsubmit=e=>{
      e.preventDefault();
      const name=form.elements.title.value.trim();
      if(!name)return say('Enter a host name.');
      run(()=>change({op:host.id?'edit':'add',id:host.id,name,role:form.elements.role.value.trim()}));
    };
    if(host.id)for(const op of ['rotate','remove']){
      form.querySelector('#host-'+op).onclick=()=>{
        if(confirm(op==='remove'?'Remove this host and revoke its key?':'Revoke the existing key and create a new one?'))
          run(()=>change({op,id:host.id,name:host.name}));
      };
    }
    panel.scrollTop=0;
  }
  async function change(action) {
    if(!await confirmEdit())return say('Changes cancelled.');
    const response=await fetch('/api/hosts',{method:'POST',headers,
      body:JSON.stringify({...action,revision:catalog.revision})});
    if(response.status===409)throw Error('Hosts changed elsewhere. Reopen Hosts to refresh.');
    if(!response.ok)throw Error(response.status===400?'Use a unique host name and check the host limit.':'Unable to save. Sign in again and retry.');
    const result=await response.json();
    if(!result.token){
      await load();
      return say(action.op==='remove'?'Host removed.':'Host updated.');
    }
    panel.innerHTML=`<h3>Connect ${escapeHTML(action.name)}</h3>
      <p>Save this key now. You can replace it later, but you cannot view it again.</p>
      <div class="ws-actions"><input aria-label="Host key" type="password" readonly autocomplete="off">
        <button id="host-copy">Copy key</button></div>
      <strong>1. Download the agent</strong>
      <p>Move the file to the computer you want to monitor. Use Python 3.11 or newer. Linux needs no extra packages. Install psutil on Windows or macOS.</p>
      <a class="host-download" download="agent.py" href="/agent.py">Download agent.py ${icon('down',15)}</a>
      <strong>2. Run it on that computer</strong>
      <p>On the dashboard machine, run this in the download folder. Paste the key when prompted. On Windows use py -3 instead of python3.</p>
      <label class="ws-inline"><input type="checkbox" id="discover-system">Suggest system services (Linux or Windows)</label>
      <label class="ws-inline"><input type="checkbox" id="discover-docker">Suggest Docker apps</label>
      <label id="origin-row" hidden>Web origin for links<input type="url" id="agent-origin" placeholder="http://server.local"></label>
      <code class="agent-command"></code>
      <details><summary>Monitoring another machine?</summary>
      <p>Loopback refers to the computer running the agent. Forward the dashboard port over SSH or use a trusted HTTPS proxy for the agent endpoint. Replace the address above with the forwarded or HTTPS origin.</p></details>
      <button class="ws-primary" id="host-done">I saved the key</button>`;
    function command(){
      const kinds=['system','docker'].filter(k=>panel.querySelector('#discover-'+k).checked);
      panel.querySelector('#origin-row').hidden=!kinds.length;
      const base=panel.querySelector('#agent-origin').value.trim();
      const safe=/^https?:\/\/[a-zA-Z0-9.-]+\/?$/.test(base);
      panel.querySelector('code').textContent=kinds.length&&!safe?'Enter the address you use to reach this machine.':
        'python3 agent.py --server '+location.origin+(kinds.length?' --web-origin '+base+kinds.map(k=>' --discover '+k).join(''):'');
    }
    for(const field of panel.querySelectorAll('#discover-system,#discover-docker,#agent-origin'))field.oninput=command;
    command();
    const input=panel.querySelector('input');
    input.value=result.token;
    panel.querySelector('#host-copy').onclick=async()=>{
      try {await navigator.clipboard.writeText(input.value);say('Key copied.');}
      catch {input.type='text';input.select();say('Copy the selected key.');}
    };
    panel.querySelector('#host-done').onclick=()=>{input.value='';run(load);};
    panel.scrollTop=0;
    say('');
    await refresh();
  }
  return load;
}
