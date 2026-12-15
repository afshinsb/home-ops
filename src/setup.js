function healthOptions() {
  if (!options.healthUrls.length || !options.shared) return '';
  return `<datalist id="health-targets">${options.healthUrls.map(url =>
    `<option value="${escapeHTML(url)}"></option>`).join('')}</datalist>
    <small>Listed URLs have automatic HTTP checks.</small>`;
}

function setupWizard(root) {
  const dialog=document.createElement('dialog');
  dialog.id='ho-setup';
  dialog.setAttribute('aria-labelledby','setup-title');
  const choices=(key,values,current)=>values.map(([id,name])=>
    `<label><input type="radio" name="${key}" value="${id}" ${current===id?'checked':''}>
      ${key==='theme'?icon(id):icon({shelves:'boxes',dock:'drive',grid:'grid',list:'menu'}[id])}${name}</label>`).join('');
  dialog.innerHTML=`<form class="layout-form">
    <div class="setup-brand"><span class="about-mark"></span>HOME OPS <small>Setup</small></div>
    <h2 id="setup-title">Where do you want to start?</h2>
    <section class="setup-paths">
      <p>Pick a starting point. You can use all three in the same workspace.</p>
      ${[['apps','grid','Launch apps','Organize bookmarks and shortcuts.'],
         ['services','boxes','Connect services','Add a service or discover Docker apps.'],
         ['hosts','server','Monitor machines','Track computers with a lightweight agent.']].map(([id,mark,title,detail])=>
         `<button type="button" data-path="${id}">${icon(mark,22)}<span><strong>${title}</strong><small>${detail}</small></span><b>›</b></button>`).join('')}
    </section>
    <section hidden>
      <p>Your layout follows you across signed-in devices. Only apps you choose to share appear for guests.</p>
      <fieldset><legend>Theme</legend>${choices('theme',[['dark','Dark'],['light','Light'],['paper','Paper']],state.theme)}</fieldset>
      <fieldset><legend>Launcher</legend>${choices('launcher',layouts,state.layout)}</fieldset>
      <div class="layout-actions"><button type="button" id="setup-previous">Back</button><button type="button" class="layout-primary" id="setup-next">Continue</button></div>
    </section>
    <section hidden>
      <label>App name<input name="label" placeholder="My first app" maxlength="60" autocomplete="off"></label>
      <label>URL<input name="link" type="url" list="health-targets" placeholder="https://app.example.org" maxlength="1024"></label>
      ${healthOptions() || '<small>Shortcut only. Set HOME_OPS_HEALTH_URLS on the server to enable checks.</small>'}
      <label>Category<select name="category">${categories.map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}</select></label>
      <p>Use All apps → Edit apps to add more later.</p>
      <div role="alert"></div>
      <div class="layout-actions"><button type="button" id="setup-back">Back</button>
        <button type="button" id="setup-skip">Skip app</button><button class="layout-primary">Finish</button></div>
    </section>
  </form>`;
  dialog.querySelector('.about-mark').append(root.querySelector('.wordmark svg').cloneNode(true));
  const form=dialog.querySelector('form');
  const steps=[...form.querySelectorAll('section')];
  const next=form.querySelector('#setup-next');
  const error=form.querySelector('[role=alert]');
  form.append(error);
  let path='apps', step=0;
  function page(n) {
    step=n;
    error.textContent='';
    form.elements.link.disabled=n!==2;
    steps.forEach((section,i)=>section.hidden=i!==step);
    dialog.querySelector('.setup-brand small').textContent=n===0?'Setup':(n+1)+' / '+(path==='apps'?3:2);
    dialog.querySelector('h2').textContent=['Where do you want to start?','Make it yours','Add your first app'][n];
    next.textContent=path==='apps'?'Continue':path==='hosts'?'Set up hosts':'Set up services';
    (n===2 ? form.elements.label : n===1 ? form.querySelector(':checked') : form.querySelector('[data-path]')).focus();
  }
  form.querySelectorAll('[data-path]').forEach(button=>button.onclick=()=>{
    path=button.dataset.path;
    page(1);
  });
  form.querySelector('#setup-previous').onclick=()=>page(0);
  next.onclick=()=>path==='apps'?page(2):finish(true);
  form.querySelector('#setup-back').onclick=()=>page(1);
  form.querySelector('#setup-skip').onclick=()=>finish(true);
  form.onsubmit=e=>{
    e.preventDefault();
    if(step===1)return next.click();
    if(step===2)finish(false);
  };
  async function finish(skip) {
    const values=new FormData(form);

    const layout=appEditor.defaults();
    if (!skip) {
      const name=values.get('label').trim(), href=values.get('link').trim();
      if (!name || !/^https?:\/\//i.test(href) || !safeUrl(href)) {
        error.textContent='Enter a name and an HTTP or HTTPS link without credentials.';
        return;
      }
      const id=appEditor.uid();
      const group=layout.groups.find(g=>g.id===values.get('category'));
      group.items.push(id);
      const mark=autoIcon(name,href);
      layout.edits[id]={custom:true,name,href,icon:mark==='grid'?group.icon:mark,description:''};
    }
    const buttons=form.querySelectorAll('button');
    buttons.forEach(b=>b.disabled=true);
    try {
      const prefs={...profile.preferences?.value,theme:values.get('theme'),launcher:values.get('launcher')};
      await writeSection('preferences',prefs);
      await writeSection('launcher',layout);
      remember('preferences',prefs);
      remember('launcher',layout);
      dialog.close();
      dialog.remove();
      Object.assign(state,appearance(prefs));
      appEditor.restore(layout);
      paint();
      await refresh();
      if(path!=='apps')showWorkspace(path==='hosts'?3:1);
    } catch (e) {
      error.textContent=e.message || 'Could not save. Reload and try again.';
      buttons.forEach(b=>b.disabled=false);
    }
  }
  dialog.oncancel=e=>e.preventDefault();
  root.append(dialog);
  dialog.showModal();
}
