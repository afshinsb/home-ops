function healthOptions() {
  if (!options.healthUrls.length || !options.shared) return '';
  return `<datalist id="health-targets">${options.healthUrls.map(url =>
    `<option value="${escapeHTML(url)}"></option>`).join('')}</datalist>
    <small>Listed URLs have automatic HTTP checks.</small>`;
}

function setupWizard(root) {
  const candidates=new Map();
  function suggestions(){
    candidates.clear();
    for(const source of sources())for(const app of source.apps||[]){
      if(/^https?:\/\//i.test(app.href)&&safeUrl(app.href))candidates.set(app.href,app.name);
    }
    for(const url of options.healthUrls)if(!candidates.has(url))candidates.set(url,'');
    const select=form.elements.suggest;
    if(select.options.length===candidates.size+1&&[...candidates.keys()].every((url,i)=>select.options[i+1].value===url))return;
    const previous=select.value;
    select.replaceChildren(new Option('Choose a shortcut…',''));
    for(const [url,name] of candidates)select.add(new Option(name?name+' · '+url:url,url));
    select.value=previous;
    select.closest('label').hidden=!candidates.size;
  }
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
      <label class="setup-glass">Window transparency
        <input type="range" min="0" max="100" step="5" name="glass" value="${displayedDimension('windowTransparency')}">
      </label>
      <fieldset><legend>Launcher</legend>${choices('launcher',layouts,state.layout)}</fieldset>
      <div class="layout-actions"><button type="button" id="setup-previous">Back</button><button type="button" class="layout-primary" id="setup-next">Continue</button></div>
    </section>
    <section hidden>
      <label hidden>Available apps<select name="suggest"></select></label>
      <label>App address<input name="link" type="url" placeholder="Paste an app URL" maxlength="1024" autocomplete="off" spellcheck="false"></label>
      <label>App name<span class="setup-name"><i></i><input name="label" placeholder="My first app" maxlength="60" autocomplete="off"></span></label>
      <label>Category<select name="category">${categories.map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}</select></label>

      <div role="alert"></div>
      <div class="layout-actions"><button type="button" id="setup-back">Back</button>
        <button type="button" id="setup-skip">Skip app</button><button class="layout-primary">Finish</button></div>
    </section>
  </form>`;
  dialog.querySelector('.about-mark').append(root.querySelector('.wordmark svg').cloneNode(true));
  const form=dialog.querySelector('form');
  form.addEventListener('input',e=>{
    if(e.target.name==='theme')state.theme=e.target.value;
    else if(e.target.name==='glass'){
      state.manualTransparency=true;
      state.windowTransparency=Number(e.target.value);
    }else return;
    paint();
  });
  const fields=form.elements;
  const edited=new Set();
  for(const key of ['label','category'])fields[key].oninput=()=>edited.add(key);
  function suggest(){
    const url=fields.link.value.trim();
    const parsed=/^https?:\/\//i.test(url)&&safeUrl(url);
    const host=parsed?new URL(parsed).hostname.replace(/^www\./i,''):'';
    const first=host.split('.')[0].replace(/[-_]/g,' ');
    const name=candidates.get(url)||(/^[\d.]+$/.test(host)?host:first.replace(/\b\w/g,c=>c.toUpperCase()));
    if(!edited.has('label'))fields.label.value=name.slice(0,60);
    const mark=autoIcon(fields.label.value,url);
    const category=({film:'media',down:'media',drive:'storage',archive:'storage',server:'admin',
      boxes:'admin',shield:'admin',activity:'admin'})[mark]||'tools';
    if(!edited.has('category'))fields.category.value=category;
    form.querySelector('.setup-name i').innerHTML=icon(mark,16);
  }
  fields.suggest.onchange=()=>{
    if(fields.suggest.value){edited.clear();fields.link.value=fields.suggest.value;suggest();}
  };
  fields.link.oninput=suggest;
  fields.label.addEventListener('input',suggest);
  suggest();
  const steps=[...form.querySelectorAll('section')];
  const next=form.querySelector('#setup-next');
  const error=form.querySelector('[role=alert]');
  form.append(error);
  let path='apps', step=0;
  function page(n) {
    step=n;
    if(n===2)suggestions();
    error.textContent='';
    form.elements.link.disabled=n!==2;
    steps.forEach((section,i)=>section.hidden=i!==step);
    dialog.querySelector('.setup-brand small').textContent=n===0?'Setup':(n+1)+' / '+(path==='apps'?3:2);
    dialog.querySelector('h2').textContent=['Where do you want to start?','Make it yours','Add your first app'][n];
    next.textContent=path==='apps'?'Continue':path==='hosts'?'Set up hosts':'Set up services';
    (n===2 ? form.elements.link : n===1 ? form.querySelector(':checked') : form.querySelector('[data-path]')).focus();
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
      const prefs={...profile.preferences?.value,theme:values.get('theme'),launcher:values.get('launcher'),
        manualTransparency:state.manualTransparency,windowTransparency:state.windowTransparency};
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
  const timer=setInterval(()=>{if(step===2&&sources().length)suggestions();},5000);
  dialog.addEventListener('close',()=>clearInterval(timer),{once:true});
  root.append(dialog);
  const viewport=window.visualViewport||window;
  function fit(){
    const height=viewport.height||innerHeight;
    dialog.toggleAttribute('data-compact',height<620);
    dialog.toggleAttribute('data-short',height<475);
    dialog.style.maxHeight=Math.floor((height-12)/scaleOf(root))+'px';
  }
  dialog.showModal();
  fit();
  viewport.addEventListener('resize',fit);
  dialog.addEventListener('close',()=>viewport.removeEventListener('resize',fit),{once:true});
}
