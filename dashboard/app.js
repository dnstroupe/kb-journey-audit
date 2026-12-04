const el = id => document.getElementById(id);
const percent = (n, d) => d ? Math.round(100*n/d) + '%' : '—';
const ageOf = j => j.age_days == null ? 'No article viewed' : j.age_days >= 180 ? '180+ days' : 'Under 180 days';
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
function show(title, journeys, compare=false) {
  el('heading').textContent=title;
  const body=el('timeline'); body.replaceChildren();
  const paired=compare && journeys.length===2;
  body.classList.toggle('compare', paired);
  const note=el('comparison-note');
  note.hidden=!paired;
  note.textContent=paired?'Two different employees searched an hour apart on January 7. These timelines illustrate their next steps. This was not a controlled test.':'';
  for (const j of new Set(journeys)) {
    const panel=node('article');
    panel.append(node('h3',j.department+' · '+j.started_at.slice(0,10)+' · '+j.topic));
    const events=[];
    for(const s of j.searches){
      events.push({time:s.searched_at,text:'Searched “'+s.query_text+'” · '+s.result_count+' results',id:s.log_id});
      if(s.viewed_at) events.push({time:s.viewed_at,text:'Opened article · '+s.time_on_page_sec+' seconds on page',id:s.log_id});
    }
    for(const t of j.tickets){
      const touch=events.filter(e=>e.id===t.log_id && e.time<=t.created_at).sort((a,b)=>b.time.localeCompare(a.time))[0];
      if(touch)touch.match='Matched touch for ticket #'+t.ticket_id+' · four-hour window';
      events.push({time:t.created_at,text:'Filed a ticket #'+t.ticket_id});
    }
    events.sort((a,b)=>a.time.localeCompare(b.time));
    const list=node('ol');
    events.forEach((e,i)=>{
      const li=node('li',e.time.slice(11,16)+' UTC · '+e.text);
      if(i)li.append(node('small','+'+Math.round((Date.parse(e.time)-Date.parse(events[i-1].time))/60000)+' min since previous event'));
      if(e.match)li.append(node('b',e.match));
      list.append(li);
    });
    panel.append(list);
    if(!j.tickets.length)panel.append(node('p','No same-topic ticket matched within four hours.'));
    body.append(panel);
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
  const colors = ['var(--view-ribbon)', 'var(--ticket-ribbon)', 'var(--exit-ribbon)', 'var(--ticket-ribbon)'];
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
      const hit=path.cloneNode(false);
      hit.setAttribute('stroke','transparent');
      hit.setAttribute('stroke-width',Math.max(width,16));
      hit.style.cursor='pointer';
      hit.onclick=()=>show(labels[i],group);
      svg.append(hit);
    }
    cursor += width;
    offsets[side] += width;
    const button = action(labels[i] + ' · ' + group.length + ' of ' + rows.length + ' (' + percent(group.length,rows.length) + ')', () => show(labels[i], group));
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
  const vpn=viewed.filter(j=>j.topic==='vpn');
  const payroll=rows.filter(j=>j.topic==='pay');
  const phrase='change bank details';
  const cases=payroll.filter(j=>j.searches.some(s=>s.query_text===phrase && s.result_count===0));
  const vpnTickets=vpn.filter(j=>j.ticket_after_view).length;
  const recommendations=[];
  if(vpnTickets)recommendations.push('Review the VPN recovery steps.');
  if(cases.length)recommendations.push("Add 'change bank details' to payroll search.");
  el('finding').textContent=reversedDates?'Choose an end date on or after the start date.':!n?'No journeys match this selection.':recommendations.join(' ')||'Review the journeys in this selection.';
  function diagnosis(label,evidence,items,cta,title,compare=false){
    const card=node('section');card.classList.toggle('inactive',!items.length);
    card.append(node('h3',label),node('p',evidence));
    const button=action(cta,()=>show(title,items,compare));button.disabled=!items.length;card.append(button);return card;
  }
  el('cases').replaceChildren(
    diagnosis('Found the article, still needed help',vpn.length?vpnTickets+' of '+vpn.length+' VPN journeys with an article view led to a ticket.':'No VPN article views in this selection.',vpn,'Inspect VPN journeys','Reconnect to the VPN'),
    diagnosis("The article existed, the phrase couldn't find it",!payroll.length?'No payroll journeys in this selection':cases.length?'“change bank details” returned zero results in '+cases.length+' of '+payroll.length+' payroll journeys.':'No matching zero-result phrase in this selection.',cases,cases.length===2?'Two journeys, same phrase.':'Inspect payroll evidence',cases.length===2?'Two journeys, same phrase.':'Payroll evidence',true)
  );
  el('metrics').replaceChildren(...[
    ['Search journeys',String(n),new Set(rows.map(j=>j.employee_id)).size+' employees',rows],
    ['Reached an article',percent(viewed.length,n),viewed.length+' of '+n+' journeys',viewed],
    ['Ticket after view',percent(esc.length,viewed.length),esc.length+' of '+viewed.length+' opened journeys',esc],
    ['No article viewed',percent(no.length,n),no.length+' of '+n+' journeys',no]
  ].map(([label,value,note,items])=>{
    const card=action('',()=>show(label,items));card.className='metric';card.append(node('span',label),node('strong',value),node('small',note),node('small','View journeys →'));return card;
  }));
  el('services').replaceChildren(...['IT','HR'].map(service=>{
    const group=rows.filter(j=>j.service===service),panel=node('section');
    panel.append(node('h3',service+' sessions'),node('p',group.length+' eligible journeys'));
    const opened=group.filter(j=>j.first_view),tickets=opened.filter(j=>j.ticket_after_view);
    const scale=Math.max(...['IT','HR'].map(s=>rows.filter(j=>j.service===s).length));
    for(const [label,items] of [['Searched',group],['Got results',group.filter(j=>j.had_results)],['Opened an article',opened]]){
      const stage=bar(label,items.length,scale,false,()=>show(service+' · '+label,items));
      stage.lastChild.textContent=items.length+' of '+group.length+' · '+percent(items.length,group.length);
      panel.append(stage);
    }
    panel.append(action('Escalation after view · '+tickets.length+' of '+opened.length,()=>show(service+' · Escalation after view',tickets)));
    return panel;
  }));
  el('vocab-summary').textContent=dead.length+' of '+searches.length+' searches returned nothing ('+percent(dead.length,searches.length)+').';
  const support=payroll.filter(j=>j.searches.some((s,i)=>s.query_text==='payslip' && s.result_count>0 && !s.clicked_article_id && j.searches[i+1]?.query_text==='direct deposit'));
  el('supporting').replaceChildren();
  if(support.length)el('supporting').append(action('Jan 9 supporting evidence · “payslip” returned four results. The employee tried “direct deposit” next.',()=>show('Payroll vocabulary · payslip',support)));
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
  for(const row of logs.rows)Array.from(row.cells).forEach((cell,i)=>cell.dataset.label=head.cells[i].textContent);
  el('log').replaceChildren(dead.length?searchTable:node('p','No zero-result searches in this selection.'));
  const headings=['Article','Service','Age at last view','Viewed journeys','Ticket after view','Action'];
  const entries=ranked.map(([title,r])=>{
    const tickets=r.filter(j=>j.ticket_after_view).length;
    const ages=r.map(j=>j.age_days);
    const age=Math.min(...ages)===Math.max(...ages)?ages[0]:Math.min(...ages)+'–'+Math.max(...ages);
    const fix=tickets?'Review recovery steps':r[0].topic==='pay' && cases.length?'Test search wording':'Monitor';
    return [title,r,r[0].service,age+' days',r.length,tickets+' of '+r.length+' · '+percent(tickets,r.length),fix];
  });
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
