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
    <div class="setup-brand"><span class="about-mark"></span>HOME OPS <small>1 / 2</small></div>
    <h2 id="setup-title">Make it yours</h2>
    <section>
      <p>Your layout follows you across signed-in devices. Only apps you choose to share appear for guests.</p>
      <fieldset><legend>Theme</legend>${choices('theme',[['dark','Dark'],['light','Light'],['paper','Paper']],state.theme)}</fieldset>
      <fieldset><legend>Launcher</legend>${choices('launcher',layouts,state.layout)}</fieldset>
      <div class="layout-actions"><button type="button" class="layout-primary" id="setup-next">Continue</button></div>
    </section>
    <section hidden>
      <label>App name<input name="label" placeholder="My media server" maxlength="60" autocomplete="off"></label>
      <label>URL<input name="link" type="url" list="health-targets" placeholder="https://media.example.org" maxlength="1024"></label>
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
  const [first,last]=form.querySelectorAll('section');
  function page(second) {
    first.hidden=second;
    last.hidden=!second;
    dialog.querySelector('small').textContent=second?'2 / 2':'1 / 2';
    dialog.querySelector('h2').textContent=second?'Add your first app':'Make it yours';
    (second ? form.elements.label : form.querySelector(':checked')).focus();
  }
  form.querySelector('#setup-next').onclick=()=>page(true);
  form.querySelector('#setup-back').onclick=()=>page(false);
  form.querySelector('#setup-skip').onclick=()=>finish(true);
  form.onsubmit=e=>{
    e.preventDefault();
    if (last.hidden) page(true);
    else finish(false);
  };
  async function finish(skip) {
    const values=new FormData(form);
    const error=form.querySelector('[role=alert]');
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
      refresh();
    } catch (e) {
      error.textContent=e.message || 'Could not save. Reload and try again.';
      buttons.forEach(b=>b.disabled=false);
    }
  }
  dialog.oncancel=e=>e.preventDefault();
  root.append(dialog);
  dialog.showModal();
}
