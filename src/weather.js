// City selection follows the active profile. No device location request.
const weatherUI = (() => {
  const valid=p=>p && typeof p.name==='string' && Number.isFinite(p.lat) && Math.abs(p.lat)<=90 && Number.isFinite(p.lon) && Math.abs(p.lon)<=180;
  let places=[], selected=0, results=[], timer, searchId=0;
  function restore(stored) {
    if(stored?.places?.length && stored.places.every(valid)){
      places=stored.places.slice(0,5);
      if(Number.isInteger(stored.selected) && places[stored.selected]) selected=stored.selected;
    }
  }
  restore(readSection('weather'));
  const cache=new Map();
  const id=p=>p.lat.toFixed(3)+','+p.lon.toFixed(3);
  const data=p=>cache.get(id(p));
  const number=(n,suffix='')=>Number.isFinite(n)?Math.round(n)+suffix:'—';
  const temp=n=>number(n,'°');
  const safe=escapeHTML;
  const region=p=>[p.region,p.country].filter(Boolean).map(safe).join(', ');
  function condition(code){
    if(code===0)return 'Clear';
    if(code===1)return 'Mostly clear';
    if(code===2)return 'Partly cloudy';
    if(code===3)return 'Overcast';
    if([45,48].includes(code))return 'Fog';
    if([56,57,66,67].includes(code))return 'Freezing rain';
    if([51,53,55].includes(code))return 'Drizzle';
    if([61,63,65].includes(code))return code===65?'Heavy rain':'Rain';
    if([80,81,82].includes(code))return 'Showers';
    if([71,73,75,77,85,86].includes(code))return code===75?'Heavy snow':'Snow';
    return [95,96,99].includes(code)?'Thunderstorms':'Unavailable';
  }
  function glyph(code,day=1,size=20){
    const label=condition(code);
    if(label==='Unavailable')return icon('globe',size);
    const sky=day ? '<circle cx="16" cy="16" r="7" fill="currentColor"/><path stroke="currentColor" stroke-width="2.3" d="M16 3v3m0 20v3M3 16h3m20 0h3M7 7l2 2m14 14 2 2M7 25l2-2M23 9l2-2"/>'
      : '<path fill="currentColor" d="M23 24A12 12 0 0 1 12 4a12.5 12.5 0 1 0 15 19Z"/>';
    const wet=code>=51, snow=label.includes('snow')||label==='Snow';
    const cloud='<path fill="currentColor" d="M9 24a6 6 0 0 1-1-11.9A8.5 8.5 0 0 1 24.5 14a5 5 0 1 1 .5 10Z"/>';
    let art=code<=1?sky:(code===2?'<g class="wx-sun" transform="translate(1 -1) scale(.67)">'+sky+'</g>':'')+
      '<g transform="translate(0 '+(wet||code>=45?-5:0)+')">'+cloud+'</g>';
    if(code>=95)art+='<path class="wx-sun" fill="currentColor" d="M16 20h5l-5 5h3l-7 6 2-5h-3Z"/>';
    else if(snow)art+='<path stroke="currentColor" stroke-width="3" d="M10 23h.1M16 27h.1M22 23h.1"/>';
    else if(wet)art+='<path class="wx-rain" stroke="currentColor" stroke-width="2.6" d="M11 22l-2 4m8-3-2 5m8-6-2 4"/>';
    else if(code>=45)art+='<path stroke="currentColor" stroke-width="2" d="M5 23h21M10 27h13"/>';
    return '<svg class="wx-symbol '+(code<=1&&day?'wx-sun':'')+'" width="'+size+'" height="'+size+'" viewBox="0 0 32 32" stroke-linecap="round" aria-hidden="true">'+art+'</svg>';
  }
  async function request(params){
    const res=await fetch('/api/weather?'+new URLSearchParams(params),{headers:{'X-Home-Ops':'weather'},signal:AbortSignal.timeout(10000)});
    if(!res.ok)throw Error();
    const json=await res.json();
    if(json.unavailable)throw Error();
    return json;
  }
  async function load(p,force=false){
    const entry=data(p)||{};
    if(entry.busy || (!force && Date.now()-entry.at<600000))return;
    entry.busy=true;
    cache.set(id(p),entry);
    try{
      const f=await request({lat:p.lat,lon:p.lon});
      if(!Number.isFinite(f.current?.temperature_2m)||!f.daily?.time?.length||!f.hourly?.time?.length)throw Error();
      entry.f=f;entry.at=Date.now();entry.error=false;
    }catch{entry.error=true;}
    finally{entry.busy=false;render();}
  }
  function refresh(){
    const header=document.getElementById('wx-header');
    if(!header)return;
    header.hidden=!options.weather||!state.showWeather;
    if(header.hidden)return;
    if(!places.length){document.getElementById('wx-header').innerHTML=icon('globe',18);return;}
    if(document.hidden)return;
    const expanded=state.modal==='weather';
    for(const p of expanded?places:[places[selected]])load(p);
    render();
  }
  function forecast(p){
    const entry=data(p);
    if(!entry?.f)return '<div class="wx-empty">'+(entry?.error?'Weather unavailable <button data-action="wx-retry">Retry</button>':'Loading weather…')+'</div>';
    const {current:c,hourly:h,daily:d}=entry.f;
    const start=h.time.findIndex(t=>t>c.time);
    const hours=h.time.slice(start,start+6).map((t,i)=>{
      const j=i+start;
      return `<div data-tip="${condition(h.weather_code[j])}"><small>${safe(t.slice(11,16))}</small>${glyph(h.weather_code[j],h.is_day[j],24)}<b>${temp(h.temperature_2m[j])}</b><small class="wx-rain">${number(h.precipitation_probability[j],'%')}</small></div>`;
    }).join('');
    const lows=d.temperature_2m_min, highs=d.temperature_2m_max;
    const low=Math.min(...lows), span=Math.max(1,Math.max(...highs)-low);
    const days=d.time.map((t,i)=>{
      const label=i?new Date(t+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'short',timeZone:'UTC'}):'Today';
      const bar=Number.isFinite(lows[i])&&Number.isFinite(highs[i])?`<i style="left:${100*(lows[i]-low)/span}%;width:${100*(highs[i]-lows[i])/span}%"></i>`:'';
      return `<div class="wx-day" aria-label="${label}, ${condition(d.weather_code[i])}" data-tip="${condition(d.weather_code[i])}"><span>${label}</span>${glyph(d.weather_code[i])}<small class="wx-rain">${number(d.precipitation_probability_max[i],'%')}</small><span>${temp(lows[i])}</span><div>${bar}</div><b>${temp(highs[i])}</b></div>`;
    }).join('');
    const details=[['Humidity',number(c.relative_humidity_2m,'%')],['Wind',number(c.wind_speed_10m,' km/h')],['Sunrise',d.sunrise[0]?.slice(11,16)],['Sunset',d.sunset[0]?.slice(11,16)]];
    return `<div class="wx-hero"><div><h3>${safe(p.name)}</h3><small>${region(p)}</small><p>${condition(c.weather_code)} · Feels like ${temp(c.apparent_temperature)}</p></div><div>${glyph(c.weather_code,c.is_day,44)}<strong>${temp(c.temperature_2m)}</strong></div></div>
      <div class="wx-hours" aria-label="Next six hours, temperature and precipitation chance">${hours}</div>
      <div class="wx-days" aria-label="Five-day forecast">${days}</div>
      <div class="wx-details">${details.map(([label,v])=>`<div><small>${label}</small><b>${safe(v||'—')}</b></div>`).join('')}</div>
      <div class="wx-foot"><span>${entry.error?'Last known · ':''}${safe(c.time.slice(11,16))} local · °C</span><a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo ↗</a></div>`;
  }
  function render(){
    if(!places.length)return;
    const p=places[selected],entry=data(p),c=entry?.f?.current;
    const btn=document.getElementById('wx-header');
    const live=c&&!entry.error;
    const text=live?temp(c.temperature_2m):'—';
    const label=p.name+' · '+(live?condition(c.weather_code)+' '+text+'C':entry?.error?'Weather unavailable':'Loading weather');
    if(btn && (btn.dataset.tip!==label || btn.dataset.day!==String(c?.is_day))){
      btn.dataset.day=String(c?.is_day);
      btn.innerHTML=glyph(live?c.weather_code:null,c?.is_day,19)+'<span>'+text+'</span>';
      btn.dataset.tip=label;
      btn.setAttribute('aria-label','Weather, '+label);
      scheduleMaterial();
    }
    if(state.modal!=='weather')return;
    const list=document.getElementById('wx-cities');
    if(!list)return;
    const focused=list.contains(document.activeElement)?document.activeElement.dataset.value:null;
    list.innerHTML=places.map((place,i)=>`<button data-action="wx-select" data-value="${i}" aria-pressed="${i===selected}" data-tip="${region(place)}">${safe(place.name)} <b>${temp(data(place)?.error?null:data(place)?.f?.current.temperature_2m)}</b></button>`).join('');
    if(focused!=null)list.children[focused]?.focus({preventScroll:true});
    document.getElementById('wx-content').innerHTML=forecast(p);
  }
  function dialog(){
    return dialogTitle('Weather','globe','<button class="wx-edit" data-action="wx-edit" aria-expanded="false">Locations</button>')+
      '<div class="ho-dialog-body wx-body"><div id="wx-manager" hidden></div><div id="wx-cities"></div><div id="wx-content"></div></div>';
  }
  function edit(open){
    const box=document.getElementById('wx-manager');
    document.querySelector('.wx-edit').setAttribute('aria-expanded',String(open));
    document.querySelector('.wx-edit').textContent=open?'Done':'Locations';
    clearTimeout(timer);searchId++;results=[];
    box.hidden=!open;
    if(!open){box.replaceChildren();return;}
    box.innerHTML=(places.length<5?'<input id="wx-query" aria-label="Search for a city" type="search" maxlength="80" autocomplete="off" placeholder="Search for a city…"><div id="wx-results" aria-live="polite"></div>':'<small>Five locations saved</small>')+
      places.map((p,i)=>`<div class="wx-saved"><span>${safe(p.name)} <small>${region(p)}</small></span>${places.length>1?`<button data-action="wx-remove" data-value="${i}" aria-label="Remove ${safe(p.name)}">${icon('close',15)}</button>`:''}</div>`).join('');
    box.querySelector('input')?.focus();
  }
  function search(value){
    clearTimeout(timer);
    const seq=++searchId,q=value.trim(),box=document.getElementById('wx-results');
    results=[];
    box.textContent=q.length<2?'':'Searching…';
    if(q.length<2)return;
    timer=setTimeout(async()=>{
      try{
        const r=await request({q});
        if(seq!==searchId || !box.isConnected)return;
        results=r.places.filter(valid);
        box.innerHTML=results.map((p,i)=>`<button data-action="wx-add" data-value="${i}">${safe(p.name)} <small>${region(p)}</small></button>`).join('')||'No matching cities';
      }catch{if(seq===searchId)box.textContent='Search unavailable. Try again.';}
    },350);
  }
  function action(name,value){
    const i=Number(value);
    if(name==='weather'){openDialog('weather');if(!places.length){edit(true);return;}refresh();document.querySelector('#wx-cities [aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});return;}
    if(name==='wx-edit' && !places.length){closeDialog();return;}
    if(name==='wx-edit'){edit(document.getElementById('wx-manager').hidden);return;}
    if(name==='wx-retry'){load(places[selected],true);return;}
    if(name==='wx-select')selected=i;
    else if(name==='wx-remove' && places.length>1){
      places.splice(i,1);
      selected=Math.max(0,selected-(i<=selected?1:0));
    }else if(name==='wx-add' && results[i]){
      const place=results[i];
      selected=places.findIndex(p=>id(p)===id(place) || (p.name===place.name && p.region===place.region && p.country===place.country && Math.abs(p.lat-place.lat)<.15 && Math.abs(p.lon-place.lon)<.15));
      if(selected<0)selected=places.push(place)-1;
    }else return;
    try{saveSection('weather',{places,selected});}catch{}
    edit(name==='wx-remove');
    refresh();
    document.querySelector('#wx-cities [aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  return {dialog,action,refresh,search,restore(value){restore(value);refresh();}};
})();
