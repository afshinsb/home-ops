// The catalog owns service IDs and telemetry. Saved layouts store only overrides.
const appEditor = (() => {
  const esc = escapeHTML;
  const uid = () => 'custom-' + Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16)).join('-');
  const defaults = () => ({
    groups: categories.map(([id,name,icon])=>({id,name,icon,items:[]})),
    edits: {}, hidden: []
  });
  let source = [], savedLayout = defaults(), draft, drag, activeGroups = categories;
  function restore(value) {
    if (Array.isArray(value?.groups) && value.groups.length && value.edits && Array.isArray(value.hidden) &&
        value.groups.every(g=>typeof g.name==='string' && Object.hasOwn(icons,g.icon)) &&
        value.groups.every(g=>/^[\w-]+$/.test(g.id) && Array.isArray(g.items))) savedLayout=value;
  }
  restore(readSection('launcher'));
  function apply() {
    const layout = draft || savedLayout;
    const available = new Map(source.map(a=>[a.id,a]));
    for (const [id,edit] of Object.entries(layout.edits)) {
      if (!available.has(id) && !edit.custom) continue;
      const app = {...available.get(id),...edit,id,target:'_self'};
      app.href=safeUrl(app.href);
      available.set(id,app);
    }
    for (const id of layout.hidden) available.delete(id);
    const buckets = new Map(layout.groups.map(g=>[g.id,[]]));
    for (const g of layout.groups) {
      for (const id of g.items) {
        if (available.has(id)) buckets.get(g.id).push(available.get(id));
        available.delete(id);
      }
    }
    for (const app of available.values()) {
      (buckets.get(app.category) || buckets.get(layout.groups[0].id)).push(app);
    }
    activeGroups = layout.groups.map(g=>[g.id,g.name,g.icon]);
    state.apps = layout.groups.flatMap(g=>buckets.get(g.id).map(app=>({...app,category:g.id})));
    if (draft) for (const g of draft.groups) g.items=buckets.get(g.id).map(a=>a.id);
  }

  function redraw() {
    apply();
    paint();
  }
  let saving=false;
  async function lock(save) {
    if (saving) return;
    stopDrag();
    if (save) {
      const controls=document.querySelectorAll('[data-layout-edit]');
      saving=true;
      try {
        controls.forEach(el=>el.disabled=true);
        if (options.shared) await writeSection('launcher', draft);
        remember('launcher',draft);
        savedLayout=draft;
      } catch (error) {
        const message=document.querySelector('#layout-error');
        if (message) message.textContent=error.message || 'Save failed. Try again.';
        return;
      } finally {
        saving=false;
        controls.forEach(el=>el.disabled=false);
      }
    }
    draft=null;
    state.filter='all';
    redraw();
    document.getElementById('scope')?.focus({preventScroll:true});
  }
  function toolbar() {
    return `<div class="layout-bar">
      <button data-layout-edit="reset" aria-label="Reset to catalog" data-tip="Reset to catalog">${icon('reset',16)}</button>
      <button data-layout-edit="new-app">+ App</button><button data-layout-edit="new-group">+ Category</button>
      <button data-layout-edit="cancel">Cancel</button><button class="layout-primary" data-layout-edit="done">Done</button>
    </div><span id="layout-error" role="alert"></span>`;
  }
  function rows() {
    const apps=new Map(state.apps.map(a=>[a.id,a]));
    return draft.groups.map(g=>`<section class="layout-row" data-group="${g.id}">
      <button class="group-handle" data-layout-edit="group" data-move="group" data-id="${g.id}" aria-label="Edit ${esc(g.name)}">
        ${icon(g.icon,15)}<span>${esc(g.name)}</span><b aria-hidden="true">⠿</b>
      </button>
      <div class="layout-items">${g.items.map(id=>{
        const a=apps.get(id);
        return `<button class="layout-item" data-layout-edit="app" data-move="app" data-id="${esc(id)}" aria-label="Edit ${esc(a.name)}">
          <span class="ho-app-icon">${appArtwork(a)}</span><span>${esc(a.name)}</span></button>`;
      }).join('') || '<span class="layout-empty">Drop apps here</span>'}
      <button class="layout-add" data-layout-edit="new-app" data-id="${g.id}" aria-label="Add app to ${esc(g.name)}">+</button></div>
    </section>`).join('');
  }
  function editor(id,group,creating) {
    const old = creating ? null : group ? draft.groups.find(g=>g.id===id) : state.apps.find(a=>a.id===id);
    const category = old?.category || (group || !creating ? null : id) || draft.groups[0].id;
    const item = old || {icon:group?'folder':'grid'};
    const index = group ? draft.groups.indexOf(old) : draft.groups.find(g=>g.id===category).items.indexOf(id);
    const title = (old?'Edit ':'New ')+(group?'category':'app');
    return dialogTitle(title,group?'folder':'grid')+`<form class="ho-dialog-body layout-form" data-kind="${group?'group':'app'}" data-old="${esc(old?.id||'')}">
      <label>Name<input name="label" maxlength="60" required autocomplete="off" value="${esc(item.name)}"></label>
      ${group?'':`<label>URL<input type="url" name="link" list="health-targets" placeholder="https://example.org" value="${esc(item.href||'')}" ${old&&!old.href?'':'required'}></label>
      ${healthOptions()}<label>Description<input name="description" maxlength="120" value="${esc(item.description)}"></label>
      <label>Category<select name="group">${draft.groups.map(g=>`<option value="${g.id}" ${g.id===category?'selected':''}>${esc(g.name)}</option>`).join('')}</select></label>`}
      <label>Position<input type="number" name="position" min="1" placeholder="Last" value="${index<0?'':index+1}"></label>
      <fieldset><legend>Icon</legend><div class="layout-icons">${Object.keys(icons).map(mark=>`<label><input type="radio" name="symbol" value="${mark}" aria-label="${esc(mark)}" ${item.icon===mark?'checked':''}>${icon(mark,17)}</label>`).join('')}</div></fieldset>
      <div role="alert"></div><div class="layout-actions">
      ${old?`<button type="button" data-layout-edit="remove" ${group&&draft.groups.length===1?'disabled':''}>Remove</button>`:''}
      <button type="button" data-action="close">Cancel</button><button class="layout-primary" type="submit">${old?'Apply':'Add'}</button></div>
    </form>`;
  }

  function place(id,category,index) {
    for (const g of draft.groups) g.items=g.items.filter(x=>x!==id);
    draft.groups.find(g=>g.id===category).items.splice(index,0,id);
  }
  function submit(e) {
    const form=e.target;
    if (!form.matches('.layout-form')) return;
    e.preventDefault();
    if (!draft) return;
    const input=new FormData(form), name=input.get('label').trim(), mark=input.get('symbol') || 'grid';
    const fail=message=>form.querySelector('[role=alert]').textContent=message;
    if (!name) return fail('Enter a name.');
    const id=form.dataset.old || uid(), index=input.get('position')?Number(input.get('position'))-1:Infinity;
    if (form.dataset.kind==='group') {
      if (draft.groups.some(g=>g.id!==id && g.name.toLowerCase()===name.toLowerCase())) return fail('This category already exists.');
      const prev=draft.groups.find(g=>g.id===id);
      draft.groups=draft.groups.filter(g=>g.id!==id);
      draft.groups.splice(index,0,{id,name,icon:mark,items:prev?.items || []});
    } else {
      const url=input.get('link').trim();
      if (url && (!/^https?:\/\//i.test(url) || !safeUrl(url))) return fail('Use HTTP or HTTPS without embedded credentials.');
      const base=source.find(a=>a.id===id);
      const edit={name,description:input.get('description').trim(),href:url || null,
        icon:!form.dataset.old && mark==='grid' ? autoIcon(name,url) : mark};
      if (base) {
        for (const k of Object.keys(edit)) if (edit[k]===base[k]) delete edit[k];
      } else edit.custom=true;
      Object.defineProperty(draft.edits,id,{value:edit,enumerable:true,configurable:true,writable:true});
      place(id,input.get('group'),index);
    }
    closeDialog();
    redraw();
  }
  function remove(form) {
    const id=form.dataset.old;
    if (form.dataset.kind==='group') {
      if (draft.groups.length===1) return;
      const g=draft.groups.find(g=>g.id===id);
      draft.groups=draft.groups.filter(row=>row!==g);
      draft.groups[0].items.push(...g.items);
    } else {
      if (source.some(a=>a.id===id)) draft.hidden.push(id);
      delete draft.edits[id];
    }
    closeDialog();
    redraw();
  }
  function action(e) {
    if (e.detail && suppressClick) { suppressClick=false; return; }
    const button=e.target.closest('[data-layout-edit]');
    if (!button) return;
    const {layoutEdit:cmd,id}=button.dataset;
    if (!draft) return;
    if (cmd==='done' || cmd==='cancel') return lock(cmd==='done');
    if (cmd==='reset') {
      if (button.dataset.confirm) { draft=defaults(); redraw(); }
      else {button.dataset.confirm='1';button.textContent='Reset?';}
      return;
    }
    if (cmd==='remove') {
      const form=button.closest('form');
      if (button.dataset.confirm) return remove(form);
      button.dataset.confirm='1';
      button.textContent='Confirm';
      form.querySelector('[role=alert]').textContent=form.dataset.kind==='group'?'Apps move to the first remaining category.':'Remove this shortcut from this browser?';
      return;
    }
    openDialog('layout-'+cmd,id);
    document.querySelector('.layout-form input')?.focus();
  }

  function stopDrag() {
    if (!drag) return;
    cancelAnimationFrame(drag.frame);
    if (drag.ghost) suppressClick=true;
    drag.ghost?.remove();
    drag.button.classList.remove('lifting');
    drag.button.closest('.launcher')?.classList.remove('layout-dragging');
    drag.target?.removeAttribute('data-drop');
    drag=null;
  }

  function preview(root,d) {
    const ghost=d.ghost=document.createElement('div');
    ghost.className='layout-ghost';
    ghost.setAttribute('aria-hidden','true');
    // Preserve the complete icon mask, artwork and sizing, including SVG viewBoxes.
    for (const child of d.button.children) {
      if (child.tagName!=='B') ghost.append(child.cloneNode(true));
    }
    d.zoom=scaleOf(root);
    ghost.style.setProperty('--app-size',getComputedStyle(d.button).getPropertyValue('--app-size') || '34px');
    root.append(ghost);
    d.button.classList.add('lifting');
    d.button.closest('.launcher').classList.add('layout-dragging');
    const box=ghost.getBoundingClientRect();
    d.dx=box.width/2;
    d.dy=box.height/2;
  }

  function locate(d) {
    const hit=document.elementFromPoint(d.x,d.y);
    if (d.button.contains(hit)) return null;
    const row=hit?.closest('.layout-row');
    if (!row) return null;
    const dest=row.dataset.group;
    let target=row, side, index;
    if (d.group) {
      if (dest===d.id) return null;
      const rect=row.getBoundingClientRect();
      const after=d.y>rect.top+rect.height/2;
      index=draft.groups.filter(g=>g.id!==d.id).findIndex(g=>g.id===dest)+Number(after);
      side=after?'below':'above';
    } else {
      // Snap gaps to the nearest tile instead of highlighting the whole section.
      const tiles=[...row.querySelectorAll('.layout-item')].filter(el=>el!==d.button);
      let best=Infinity;
      for (const [i,el] of tiles.entries()) {
        const r=el.getBoundingClientRect();
        const distance=Math.hypot(Math.max(r.left-d.x,0,d.x-r.right),
          Math.max(r.top-d.y,0,d.y-r.bottom));
        if (distance>=best) continue;
        best=distance;
        const after=d.x>r.left+r.width/2;
        target=el;
        index=i+Number(after);
        side=after?'after':'before';
      }
      if (!tiles.length) {
        target=row.querySelector('.layout-add');
        index=0;
        side='before';
      }
    }
    return {dest,index,target,side};
  }

  function track() {
    const d=drag;
    d.frame=0;
    const edge=Math.max(0,Math.min(1,(54-Math.min(d.y,innerHeight-d.y))/54));
    const scroll=edge && (d.y<54 ? scrollY>0 : scrollY+innerHeight<document.documentElement.scrollHeight-1);
    if (scroll) window.scrollBy({top:(d.y<54?-1:1)*Math.ceil(12*edge),behavior:'instant'});
    const drop=locate(d);
    if (d.target!==drop?.target || d.drop?.side!==drop?.side) {
      d.target?.removeAttribute('data-drop');
      d.target=drop?.target;
      if (d.target) d.target.dataset.drop=drop.side;
    }
    d.drop=drop;
    d.ghost.style.transform=`translate3d(${(d.x-d.dx)/d.zoom}px,${(d.y-d.dy)/d.zoom}px,0)`;
    if (scroll) d.frame=requestAnimationFrame(track);
  }

  async function unlock() {
    if (options.protected) {
      try {
        if (!await confirmEdit()) return;
      } catch { announce('Could not confirm access. Please try again.'); return; }
    }
    if (draft || state.loading || state.modal || !document.getElementById('scope')) return;
    state.filter='all';
    draft=structuredClone(savedLayout);
    redraw();
    document.querySelector('[data-layout-edit=done]')?.focus({preventScroll:true});
  }

  function installShortcuts(root) {
    const selector='.launcher .ho-app-link';
    const menu=document.createElement('div');
    menu.id='app-context';
    menu.setAttribute('popover','auto');
    menu.innerHTML='<button type="button">Edit apps</button>';
    root.append(menu);
    const edit=menu.firstElementChild;
    edit.addEventListener('click',()=>{
      menu.hidePopover();
      unlock();
    });

    let timer, start, consumed=false;
    function cancel() {
      clearTimeout(timer);
      start=null;
    }
    window.addEventListener('pointerdown',e=>{
      cancel();
      consumed=false;
      const link=e.target.closest(selector);
      if (!link || !e.isPrimary || e.button!==0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      start={x:e.clientX,y:e.clientY,id:e.pointerId};
      timer=setTimeout(()=>{
        cancel();
        if (!link.isConnected || state.loading || state.modal) return;
        consumed=true;
        unlock();
      },500);
    },true);
    window.addEventListener('pointermove',e=>{
      if (start && (start.id!==e.pointerId || Math.hypot(e.clientX-start.x,e.clientY-start.y)>9)) cancel();
    },true);
    for (const event of ['pointerup','pointercancel','scroll','keydown'])
      window.addEventListener(event,cancel,true);
    window.addEventListener('blur',cancel);
    document.addEventListener('visibilitychange',cancel);
    // A touch release can generate a click on the newly drawn editor.
    root.addEventListener('click',e=>{
      if (!consumed || !e.detail) return;
      consumed=false;
      e.preventDefault();
      e.stopImmediatePropagation();
    },true);
    root.addEventListener('contextmenu',e=>{
      if (consumed && e.pointerType==='touch') { e.preventDefault(); return; }
      const link=e.target.closest(selector);
      if (!link || e.shiftKey || state.loading || state.modal) return;
      e.preventDefault();
      if (e.pointerType==='touch') return;
      cancel();
      if (!menu.showPopover) return unlock();
      menu.showPopover();
      const rect=link.getBoundingClientRect();
      const x=e.clientX || rect.left, y=e.clientY || rect.bottom;
      menu.style.left=Math.max(6,Math.min(x,innerWidth-menu.offsetWidth-6))+'px';
      menu.style.top=Math.max(6,Math.min(y,innerHeight-menu.offsetHeight-6))+'px';
      edit.focus({preventScroll:true});
    });
  }
  let suppressClick=false;
  function install(root) {
    installShortcuts(root);
    root.addEventListener('submit',submit);
    root.addEventListener('input',e=>{
      const form=e.target.closest('.layout-form');
      if(form) form.querySelector('[role=alert]').textContent='';
    });
    root.addEventListener('click',action);
    root.addEventListener('change',e=>{
      if(e.target.matches('.layout-form[data-kind] select')) e.target.form.elements.position.value='';
    });
    root.addEventListener('pointerdown',e=>{
      suppressClick=false;
      const button=e.target.closest('[data-move]');
      if (!button || !draft || !e.isPrimary || e.button!==0) return;
      drag={button,id:button.dataset.id,group:button.dataset.move==='group',pointer:e.pointerId,
        x:e.clientX,y:e.clientY};
      button.setPointerCapture(e.pointerId);
    });
    root.addEventListener('pointermove',e=>{
      if (!drag || drag.pointer!==e.pointerId) return;
      const d=drag;
      if (!d.ghost && Math.hypot(d.x-e.clientX,d.y-e.clientY)<6) return;
      d.x=e.clientX;d.y=e.clientY;
      if (!d.ghost) preview(root,d);
      if (!d.frame) d.frame=requestAnimationFrame(track);
    });
    root.addEventListener('pointerup',e=>{
      if (drag?.pointer!==e.pointerId) return;
      const d=drag;
      if (!d.ghost) return stopDrag();
      cancelAnimationFrame(d.frame);
      d.x=e.clientX;d.y=e.clientY;
      d.drop=locate(d);
      stopDrag();
      if (!draft) return;
      if (d.drop) {
        const {dest,index}=d.drop;
        if (d.group) {
          const [g]=draft.groups.splice(draft.groups.findIndex(g=>g.id===d.id),1);
          draft.groups.splice(index,0,g);
        } else place(d.id,dest,index);
        // Patch the launcher contents only. Keep glass panels and telemetry mounted.
        apply();
        const frame=document.createElement('template');
        frame.innerHTML=rows();
        updateReadings(document.getElementById('ho-app-results'),frame.content);
        scheduleMaterial();
      }
    });
    for (const event of ['pointercancel','lostpointercapture']) root.addEventListener(event,stopDrag);
    window.addEventListener('blur',stopDrag);
    window.addEventListener('keydown',e=>{
      if (draft && e.key==='Escape' && !state.modal) {
        if (drag) stopDrag(); else lock(false);
      }
    });
  }
  return {
    install, unlock, toolbar, rows, editor, defaults, uid,
    restore(value) { restore(value); apply(); },
    catalog(apps) { source=apps; apply(); },
    leave() { if (draft) lock(false); },
    get groups() {return activeGroups;},
    get editing() {return !!draft;},
    get dragging() {return !!drag;}
  };
})();
