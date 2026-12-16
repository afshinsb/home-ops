function healthOptions() {
  if (!options.healthUrls.length || !options.shared) return '';
  return `<datalist id="health-targets">${options.healthUrls.map(url =>
    `<option value="${escapeHTML(url)}"></option>`).join('')}</datalist>
    <small>Listed URLs have automatic HTTP checks.</small>`;
}

function setupWizard(root) {
  if(document.getElementById('ho-setup'))return;
  const returning=!!profile.launcher||!!state.apps.length;
  const original={theme:state.theme,windowTransparency:state.windowTransparency,manualTransparency:state.manualTransparency};
  let inventory=[];
  const candidates=new Map();
  function suggestions(){
    candidates.clear();
    for(const row of inventory)candidates.set(row.href,row.name);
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
      ${[['discover','boxes','Discover my services','Review apps from connected hosts and Docker.'],
         ['apps','grid',returning?'Add an app':'Start from scratch','Choose a look and paste a shortcut.'],
         ['import','archive','Import configuration','Restore a HOME OPS backup.']].map(([id,mark,title,detail])=>
         `<button type="button" data-path="${id}">${icon(mark,22)}<span><strong>${title}</strong><small>${detail}</small></span><b>›</b></button>`).join('')}
      <div class="setup-quick"><button type="button" id="setup-later">${returning?'Close':'Skip for now'}</button></div>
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
  form.querySelector('#setup-later').onclick=()=>{
    if(returning){Object.assign(state,original);dialog.close();dialog.remove();paint();return;}
    path='apps';finish(true);
  };
  form.querySelectorAll('[data-path]').forEach(button=>button.onclick=()=>{
    path=button.dataset.path;
    if(path!=='apps')return finish(true);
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
    if(form.inert)return;
    error.textContent='';
    const values=new FormData(form);

    const layout=structuredClone(profile.launcher?.value||appEditor.defaults());
    if (!skip) {
      const name=values.get('label').trim(), href=values.get('link').trim();
      if (!name || !/^https?:\/\//i.test(href) || !safeUrl(href)) {
        error.textContent='Enter a name and an HTTP or HTTPS link without credentials.';
        return;
      }
      const id=appEditor.uid();
      const group=layout.groups.find(g=>g.id===values.get('category'))||layout.groups[0];
      group.items.push(id);
      const mark=autoIcon(name,href);
      layout.edits[id]={custom:true,name,href,icon:mark==='grid'?group.icon:mark,description:''};
    }
    form.inert=true;
    try {
      if((!returning||!skip)&&!await confirmEdit()){form.inert=false;return;}
      const prefs={...profile.preferences?.value,theme:values.get('theme'),launcher:values.get('launcher'),
        manualTransparency:state.manualTransparency,windowTransparency:state.windowTransparency};
      if(path==='apps')await writeSection('preferences',prefs);
      if(!returning||!skip)await writeSection('launcher',layout);
      if(path==='apps')remember('preferences',prefs);
      if(!returning||!skip)remember('launcher',layout);
      dialog.close();
      dialog.remove();
      if(path==='apps')Object.assign(state,appearance(prefs));else Object.assign(state,original);
      if(!returning||!skip)appEditor.restore(layout);
      paint();
      await refresh();
      if(path!=='apps')showWorkspace(path==='import'?2:1);
    } catch (e) {
      error.textContent=e.message || 'Could not save. Reload and try again.';
      form.inert=false;
    }
  }
  dialog.oncancel=e=>{e.preventDefault();if(!form.inert)page(0);};
  discoveredApps().then(result=>{
    inventory=result.apps;
    if(inventory.length)form.querySelector('[data-path=discover] small').textContent=inventory.length+' suggestions ready to review';
    if(step===2)suggestions();
  });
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

function setupExtras(frame){
  const start=frame.querySelector('#run-setup');
  if(start)start.onclick=()=>{
    closeDialog();
    setupWizard(document.getElementById('home-ops'));
  };
  const weather=frame.querySelector('#weather-switch');
  if(weather){
    weather.onchange=()=>{
      state.showWeather=weather.checked;
      save();weatherUI.refresh();
      frame.querySelector('#weather-open').disabled=!weather.checked;
    };
    frame.querySelector('#weather-open').onclick=()=>{
      weatherUI.action('weather');
      if(document.getElementById('wx-manager')?.hidden)weatherUI.action('wx-edit');
    };
  }
  const picker=frame.querySelector('#wallpaper-picker');
  if(!picker)return;
  const files=frame.querySelector('#wallpaper-files');
  const status=frame.querySelector('.photo-status');
  const restore=()=>{picker.value=wallpaperSource;picker.disabled=photoBusy;};
  async function library(op,image){
    const res=await fetch('/api/wallpapers',{method:'POST',headers:{'X-Home-Ops':'wallpapers','Content-Type':'application/json'},
      body:JSON.stringify({op,image}),signal:AbortSignal.timeout(20000)});
    if(!res.ok)throw Error(res.status===428?'Confirm your password and try again.':'Could not save the collection. Use up to 12 images.');
    return (await res.json()).count;
  }
  async function select(source){
    if(source==='add'){files.click();restore();return;}
    if(source==='clear'){
      restore();
      if(!confirm('Delete all uploaded wallpapers on this dashboard?')||!await confirmEdit())return;
      await library('clear');
      if(wallpaperSource==='personal')await loadPhoto(true,'studio');
      status.textContent='Collection cleared.';
      return;
    }
    if(source==='personal'){
      if(!await confirmEdit())return;
      if(!await library('count')){
        status.textContent='Choose Add photos… to start your collection.';
        files.click();return;
      }
    }
    if(source!==wallpaperSource)await loadPhoto(true,source);
  }
  picker.onchange=async()=>{
    const selected=picker.value;
    picker.disabled=true;
    try{await select(selected);}catch(e){status.textContent=e.message;}finally{restore();}
  };
  files.onchange=async()=>{
    const items=[...files.files];
    if(!items.length)return;
    files.value='';
    try{
      if(!await confirmEdit())return;
      const count=await library('count');
      if(count+items.length>12)throw Error('Room for '+(12-count)+' more images.');
      picker.disabled=true;
      for(const [i,file] of items.entries()){
        status.textContent='Saving '+(i+1)+' of '+items.length+'…';
        if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>16000000)
          throw Error('Choose JPEG, PNG or WebP files up to 16 MB.');
        const img=await createImageBitmap(file);
        const canvas=document.createElement('canvas');
        const scale=Math.min(1,2560/Math.max(img.width,img.height));
        canvas.width=Math.max(1,Math.round(img.width*scale));
        canvas.height=Math.max(1,Math.round(img.height*scale));
        canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
        img.close();
        let data=canvas.toDataURL('image/jpeg',.86);
        if(data.length>4000000)data=canvas.toDataURL('image/jpeg',.65);
        if(!data.startsWith('data:image/jpeg,')&&!data.startsWith('data:image/jpeg;base64,'))throw Error('Cannot read image.');
        await library('add',data.split(',')[1]);
      }
      await loadPhoto(true,'personal');
    }catch(e){status.textContent=e.message;}finally{restore();}
  };
  restore();
}
