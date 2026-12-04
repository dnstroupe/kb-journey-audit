const el = id => document.getElementById(id);
const percent = (n, d) => d ? Math.round(100*n/d) + '%' : '—';
const ageOf = j => j.age_days == null ? 'No article viewed' : j.age_days >= 180 ? '180+ days' : 'Under 180 days';
const views = ['Search terms','Article review','No-view exits'];
let tab = views[1];
let data;
function node(tag, text) {
  const n = document.createElement(tag);
  if (text != null) n.textContent = text;
  return n;
}
function action(label, fn) {
  const b = node('button',label); b.onclick = fn; return b;
}
function groups(items, key) {
  const g = new Map();
  for (const item of items) { const k=key(item); if(!g.has(k)) g.set(k,[]); g.get(k).push(item); }
  return g;
}
function show(title, journeys) {
  el('heading').textContent=title;
  const body=el('timeline'); body.replaceChildren();
  for (const j of new Set(journeys)) {
    body.append(node('h3',j.department+' · '+j.started_at.slice(0,10)+' · '+j.topic));
    const events=[];
    for(const s of j.searches){
      events.push([s.searched_at,'“'+s.query_text+'” · '+s.result_count+' results']);
      if(s.viewed_at) events.push([s.viewed_at,'Opened article · '+s.time_on_page_sec+' seconds on page']);
    }
    for(const t of j.tickets) events.push([t.created_at,'Filed a same-topic support ticket']);
    const list=node('ol'); events.sort(([a],[b])=>a.localeCompare(b)).forEach(([time,text])=>list.append(node('li',time.slice(11,16)+' UTC · '+text)));body.append(list);
    if(!j.tickets.length)body.append(node('p','No same-topic ticket matched within four hours.'));
  }
  if(!journeys.length)body.append(node('p','No matching journeys.'));
  el('drawer').showModal();
}
el('close').onclick=()=>el('drawer').close();
function bar(label,n,d,dot=false,select=null) {
  const row=node('div');row.className='bar';
  const track=node('span');track.className='track';
  if(d){const mark=node(dot?'b':'i');mark.style[dot?'left':'width']=100*n/d+'%';track.append(mark);}
  row.append(select?action(label,select):node('span',label),track,node('strong',dot?n+'/'+d:String(n)));return row;
}
// The four terminal groups partition the filtered population. Ribbon widths
// encode journey counts on a common scale at every stage.
function renderMap(rows) {
  const map = el('map');
  map.replaceChildren();
  const viewed = rows.filter(j => j.first_view);
  el('atlasSummary').textContent = rows.length
    ? viewed.length + ' of ' + rows.length + ' journeys reached an article. Select an outcome to inspect the event history.'
    : 'No journeys match these filters.';
  if (!rows.length) return;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 580 230');
  svg.setAttribute('aria-hidden', 'true');
  map.append(svg);
  const colors = ['#c9b4ff', '#efb077', '#abb5db', '#efb077'];
  const labels = ['Viewed, no ticket', 'Ticket after view', 'No view or ticket', 'Ticket without view'];
  const groups = [viewed.filter(j => !j.ticket_after_view), viewed.filter(j => j.ticket_after_view),
    rows.filter(j => !j.first_view && !j.ticketed), rows.filter(j => !j.first_view && j.ticketed)];
  let cursor = 115 - 24;
  const upper = 72 - 24 * viewed.length / rows.length;
  const lower = 169 - 24 * (rows.length - viewed.length) / rows.length;
  let offsets = [upper, lower];
  groups.forEach((group, i) => {
    const side = i < 2 ? 0 : 1;
    const width = group.length * 48 / rows.length;
    const y = cursor + width / 2, mid = offsets[side] + width / 2, end = 36 + i * 52;
    if (width) {
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', 'M 6 ' + y + ' C 100 ' + y + ' 125 ' + mid + ' 225 ' + mid + ' S 340 ' + end + ' 426 ' + end);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', colors[i]);
      path.setAttribute('stroke-width', width);
      svg.append(path);
    }
    cursor += width;
    offsets[side] += width;
    const button = action(labels[i] + ' · ' + group.length, () => show(labels[i], group));
    button.className = 'endpoint'; button.style.top = (end / 230 * 100) + '%';
    button.disabled = !group.length; map.append(button);
  });
}
function render(){
  const rows=data.filter(j=>{const day=j.started_at.slice(0,10);return (!el('start').value||day>=el('start').value)&&(!el('end').value||day<=el('end').value)&&[['department',j.department],['service',j.service],['age',ageOf(j)]].every(([k,v])=>el(k).value==='All'||el(k).value===v)});
  const viewed=rows.filter(j=>j.first_view), esc=viewed.filter(j=>j.ticket_after_view), no=rows.filter(j=>!j.first_view), n=rows.length;
  renderMap(rows);
  const searches = rows.flatMap(j => j.searches.map((step,i) => ({j,step,next:j.searches[i+1]})));
  const dead = searches.filter(x=>x.step.result_count===0);
  const unmatched = rows.filter(j=>!j.ticketed);
  const ranked = [...groups(viewed,j=>j.title)].sort((a,b)=>rate(b[1])-rate(a[1]));
  function rate(items){return items.filter(j=>j.ticket_after_view).length/items.length;}
  const reversedDates = el('start').value && el('end').value && el('start').value > el('end').value;
  el('finding').textContent = reversedDates ? 'Choose an end date on or after the start date.' : n && !viewed.length ? 'No journeys in this selection reached an article.' : n ? esc.length+' of '+viewed.length+' viewed journeys led to a same-topic ticket. '+(esc.length ? 'Start with '+ranked[0][0]+'.' : 'No post-view tickets appear in this selection.') : 'No journeys match this selection.';
  el('metrics').replaceChildren(...[
    ['No matched ticket',percent(unmatched.length,n),unmatched.length+' of '+n+' journeys',unmatched],
    ['Ticket after view',percent(esc.length,viewed.length),esc.length+' of '+viewed.length+' viewed journeys',esc],
    ['Zero-result searches',percent(dead.length,searches.length),dead.length+' of '+searches.length+' searches',dead.map(x=>x.j)],
    ['Eligible journeys',String(n),new Set(rows.map(j=>j.employee_id)).size+' employees in scope',rows]
  ].map(([label,value,note,items])=>{
    const card=action('',()=>show(label,items));card.className='metric';card.append(node('span',label),node('strong',value),node('small',note));return card;
  }));
  el('services').replaceChildren(...['IT','HR'].map(service=>{
    const group=rows.filter(j=>j.service===service),panel=node('section');
    panel.append(node('h3',service+' sessions'),node('p',group.length+' eligible journeys'));
    for(const [label,items] of [['Started in the KB',group],['Opened an article',group.filter(j=>j.first_view)],['Read for 60+ seconds',group.filter(j=>j.searches.some(s=>s.time_on_page_sec>=60))],['Ticket after view',group.filter(j=>j.ticket_after_view)]])
      panel.append(bar(label,items.length,group.length,false,()=>show(service+' · '+label,items)));
    return panel;
  }));
  el('ranking').replaceChildren(...ranked.map(([title,r])=>bar(title,r.filter(j=>j.ticket_after_view).length,r.length,false,()=>show(title,r))));
  for(const [index,row] of [...el('ranking').children].entries())row.lastChild.textContent=percent(ranked[index][1].filter(j=>j.ticket_after_view).length,ranked[index][1].length);
  if(!ranked.length)el('ranking').append(node('p','No articles viewed.'));
  const searchTable=node('table'),head=searchTable.createTHead().insertRow();
  for(const name of ['Time (UTC)','Search phrase','Department','Next observed action','Delay']){const h=node('th',name);h.scope='col';head.append(h);}
  const logs=searchTable.createTBody();
  for(const {j,step,next} of dead){
    const tr=logs.insertRow(),ticket=j.tickets[0],time=next?.searched_at||ticket?.created_at;
    tr.insertCell().textContent=step.searched_at.slice(5,16).replace('T',' ');
    tr.insertCell().append(action(step.query_text,()=>show(step.query_text,[j])));
    tr.insertCell().textContent=j.department;
    tr.insertCell().textContent=next?'Searched “'+next.query_text+'”':ticket?'Filed a ticket':'No further event';
    tr.insertCell().textContent=time?Math.round((Date.parse(time)-Date.parse(step.searched_at))/60000)+' min':'—';
  }
  el('log').replaceChildren(dead.length?searchTable:node('p','No zero-result searches in this selection.'));
  const cohort=[...groups(viewed,j=>j.service+' · '+ageOf(j))];
  el('cohorts').replaceChildren(...cohort.map(([s,r])=>bar(s,r.filter(j=>j.ticket_after_view).length,r.length,true,()=>show(s,r))));
  if(!cohort.length)el('cohorts').append(node('p','No eligible viewed journeys.'));
  el('tabs').replaceChildren(...views.map(s=>{const b=action(s,()=>{tab=s;render();[...el('tabs').children].find(x=>x.textContent===s).focus()});b.setAttribute('aria-pressed',s===tab);return b}));
  let headings,entries=[];
  if(tab===views[0]){
    headings=['Zero-result phrase','Searches','Recovered on next search','Ended then ticketed'];
    const events=rows.flatMap(j=>j.searches.map((s,i)=>({j,s,next:j.searches[i+1]}))).filter(x=>x.s.result_count===0);
    for(const [term,r] of groups(events,x=>x.s.query_text.trim().toLowerCase()))entries.push([term,r.map(x=>x.j),r.length,r.filter(x=>x.next?.clicked_article_id).length,r.filter(x=>!x.next&&x.j.ticketed).length]);
  }else if(tab===views[1]){
    headings=['Article','Age at view','Viewed journeys','Ticket after view'];
    for(const [title,r] of groups(viewed,j=>j.title))entries.push([title,r,ageOf(r[0]),r.length,r.filter(j=>j.ticket_after_view).length]);
  }else{
    headings=['Department / topic','Exit path','Journeys','Followed by ticket'];
    for(const r of groups(no,j=>JSON.stringify([j.department,j.topic,j.had_results])).values()) entries.push([r[0].department+' / '+r[0].topic,r,r[0].had_results?'Results, no click':'Zero results',r.length,r.filter(j=>j.ticketed).length]);
  }
  const table=node('table'),thead=table.createTHead().insertRow();
  headings.forEach(h=>{const th=node('th',h);th.scope='col';thead.append(th)});
  const tbody=table.createTBody();
  for(const [label,r,...values] of entries){const tr=tbody.insertRow();tr.insertCell().append(action(label,()=>show(label,r)));values.forEach(v=>tr.insertCell().textContent=v)}
  const wrap=node('div');wrap.className='scroll';wrap.append(entries.length?table:node('p','No matching records for these filters.'));el('diagnostics').replaceChildren(wrap);
}
try{
  const response=await fetch('journeys.json');if(!response.ok)throw Error();
  data=await response.json();render();el('filters').onchange=render;el('filters').onreset=()=>setTimeout(render,0);
}catch{el('results').textContent='The audit data could not load. Refresh the page to try again.'}

const railLinks=[...document.querySelectorAll('.rail nav a')];
function selectSection(){
  const current=railLinks.filter(a=>document.querySelector(a.hash)?.getBoundingClientRect().top<innerHeight*.4).pop()||railLinks[0];
  for(const a of railLinks){if(a===current)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');}
}
window.addEventListener('scroll',selectSection,{passive:true});
selectSection();
