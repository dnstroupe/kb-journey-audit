const el = id => document.getElementById(id);
const percent = (n, d) => d ? Math.round(100*n/d) + '%' : '—';
const ageOf = j => j.age_days == null ? 'No article viewed' : j.age_days >= 180 ? '180+ days' : 'Under 180 days';
const views = ['Search terms','Article review','No-view exits'];
let tab = views[0];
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
function render(){
  const rows=data.filter(j=>{const day=j.started_at.slice(0,10);return (!el('start').value||day>=el('start').value)&&(!el('end').value||day<=el('end').value)&&[['department',j.department],['service',j.service],['age',ageOf(j)]].every(([k,v])=>el(k).value==='All'||el(k).value===v)});
  const viewed=rows.filter(j=>j.first_view), esc=viewed.filter(j=>j.ticket_after_view), no=rows.filter(j=>!j.first_view), n=rows.length;
  el('metrics').replaceChildren(...[['Search journeys',n,'Eligible journeys'],['Reached an article',percent(viewed.length,n),viewed.length+' of '+n+' journeys'],['Ticket after article view',percent(esc.length,viewed.length),esc.length+' of '+viewed.length+' viewed journeys'],['No article viewed',percent(no.length,n),no.length+' of '+n+' journeys']].map(([a,b,c])=>{let card=node('article');card.append(node('span',a),node('strong',b),node('span',c));return card}));
  el('funnel').replaceChildren(...[['Search started',rows],['Results returned',rows.filter(j=>j.had_results)],['Article viewed',viewed],['Ticket after view',esc]].map(([s,r])=>bar(s,r.length,n,false,()=>show(s,r))));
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
  data=await response.json();render();el('filters').oninput=render;el('filters').onreset=()=>setTimeout(render,0);
}catch{el('results').textContent='The audit data could not load. Refresh the page to try again.'}
