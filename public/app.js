const $ = id => document.getElementById(id);
let events = [], legs = [], bets = [];
const americanToDecimal = a => a > 0 ? 1 + a/100 : 1 + 100/Math.abs(a);
const fmtOdds = n => n > 0 ? `+${n}` : `${n}`;
function showError(target, msg) { $(target).className="games empty"; $(target).innerHTML=`<strong>Data unavailable</strong><p>${escapeHtml(msg)}</p>`; }
function escapeHtml(s) { return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
async function api(path) { const r=await fetch(path); const d=await r.json(); if(!r.ok) throw new Error(d.error||`Request failed (${r.status})`); return d; }
async function checkStatus(){try{const s=await api('/api/status');$('feedStatus').innerHTML=`<i></i>${s.configured?'Feed connected':'API key needed'}`;$('feedStatus').classList.toggle('ok',s.configured);$('setupNotice').classList.toggle('hidden',s.configured);}catch(e){$('feedStatus').textContent='Feed unavailable';}}
function american(price){return Number(price)>0?`+${price}`:String(price)}
function outcomeLabel(o){return [o.name,o.description].filter(Boolean).join(' — ')+(o.point!==undefined?` (${o.point})`:'');}
function renderGames(data){
 events=data||[];
 $('eventSelect').innerHTML=events.length?events.map(e=>`<option value="${escapeHtml(e.id)}">${escapeHtml(e.away_team||'')} @ ${escapeHtml(e.home_team||'')}</option>`).join(''):'<option value="">No events returned</option>';
 if(!events.length){$('games').className='games empty';$('games').innerHTML='<strong>No events currently returned</strong><p>The provider may have no current markets for this league or region.</p>';return;}
 $('games').className='games';
 $('games').innerHTML=events.map(e=>{
  const books=(e.bookmakers||[]).map(b=>{
   const outs=(b.markets||[]).flatMap(m=>(m.outcomes||[]).map(o=>({market:m.key,o})));
   return `<div class="book"><div class="book-name">${escapeHtml(b.title)}</div>${outs.map(({market,o})=>`<div class="outcome"><span>${escapeHtml(market.toUpperCase())}: ${escapeHtml(outcomeLabel(o))}</span><b>${fmtOdds(o.price)}</b><button class="add-leg" data-add='${escapeHtml(JSON.stringify({event:`${e.away_team} @ ${e.home_team}`,book:b.title,selection:outcomeLabel(o),odds:o.price,market}))}'>+ Add</button></div>`).join('')}</div>`;
  }).join('');
  return `<article class="game"><div class="game-head"><div class="teams">${escapeHtml(e.away_team)} @ ${escapeHtml(e.home_team)}</div><div class="time">${new Date(e.commence_time).toLocaleString()}</div></div><div class="book-grid">${books||'<span class="muted">No bookmaker offers returned.</span>'}</div></article>`;
 }).join('');
 document.querySelectorAll('[data-add]').forEach(b=>b.addEventListener('click',()=>{legs.push(JSON.parse(b.dataset.add));renderLegs();}));
}
async function loadOdds(){
 $('games').className='games empty';$('games').innerHTML='<strong>Fetching live provider data…</strong>';
 try{const s=$('sport').value,m=$('market').value,r=$('region').value;const d=await api(`/api/odds?sport=${encodeURIComponent(s)}&market=${m}&region=${encodeURIComponent(r)}`);renderGames(d.data);$('updatedAt').textContent=`Updated ${new Date().toLocaleTimeString()}`;$('oddsMeta').textContent=`Provider: The Odds API · Requests remaining: ${d.quota.remaining??'not reported'} · Market: ${m}`;}
 catch(e){showError('games',e.message);}
}
async function loadProps(){
 const eventId=$('eventSelect').value;if(!eventId){showError('propsResult','Load the odds board and select an event first.');return;}
 const markets=$('propMarkets').value.trim();if(!markets){showError('propsResult','Enter at least one supported market key.');return;}
 $('propsResult').className='games empty';$('propsResult').innerHTML='<strong>Fetching event props…</strong>';
 try{const d=await api(`/api/props?sport=${encodeURIComponent($('propSport').value)}&eventId=${encodeURIComponent(eventId)}&markets=${encodeURIComponent(markets)}`);const e=d.data;const html=(e.bookmakers||[]).map(b=>`<article class="game"><div class="book-name">${escapeHtml(b.title)}</div>${(b.markets||[]).map(m=>`<div class="outcome"><span>${escapeHtml(m.key)}</span><b>${(m.outcomes||[]).length} outcomes</b></div>${(m.outcomes||[]).map(o=>`<div class="outcome"><span>${escapeHtml(outcomeLabel(o))}</span><b>${fmtOdds(o.price)}</b></div>`).join('')}`).join('')}</article>`).join('');$('propsResult').className='games';$('propsResult').innerHTML=html||'<div class="empty"><strong>No props returned for this event</strong><p>Market coverage varies by sport, event, and sportsbook.</p></div>';}
 catch(e){showError('propsResult',e.message);}
}
function renderLegs(){
 $('legs').innerHTML=legs.length?legs.map((l,i)=>`<div class="leg"><span><b>${escapeHtml(l.selection)}</b><br><span class="muted">${escapeHtml(l.event)} · ${escapeHtml(l.book)}</span></span><span>${fmtOdds(l.odds)} <button data-remove="${i}">×</button></span></div>`).join(''):'<p class="muted">No legs added yet. Use “Add to parlay” on a market outcome.</p>';
 document.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{legs.splice(Number(b.dataset.remove),1);renderLegs();});
 const dec=legs.reduce((v,l)=>v*americanToDecimal(Number(l.odds)),1), stake=Math.max(0,Number($('stake').value)||0);
 $('combined').textContent=legs.length?dec.toFixed(3):'—';$('profit').textContent=legs.length?`${(stake*(dec-1)).toFixed(2)}u`:'—';$('payout').textContent=legs.length?`${(stake*dec).toFixed(2)}u`:'—';
}
function renderBets(){
 const wins=bets.filter(b=>b.result==='win').length,losses=bets.filter(b=>b.result==='loss').length,pushes=bets.filter(b=>b.result==='push').length;
 const net=bets.reduce((s,b)=>s+(b.result==='win'?americanToDecimal(b.odds)-1:b.result==='loss'?-1:0),0);
 $('record').textContent=`${wins}–${losses}–${pushes}`;$('net').textContent=`${net.toFixed(2)}u`;$('risked').textContent=`${bets.length.toFixed(2)}u`;
 $('betRows').innerHTML=bets.length?bets.slice().reverse().map(b=>`<div class="bet-row"><span>${escapeHtml(b.name)}</span><span>${fmtOdds(b.odds)}</span><b>${b.result.toUpperCase()}</b></div>`).join(''):'<p class="muted">No bets logged in this session.</p>';
}
document.querySelectorAll('.tab').forEach(t=>t.onclick=()=>{document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x===t));['board','props','parlay','tracker'].forEach(id=>$(id).classList.toggle('hidden',id!==t.dataset.tab));});
$('loadOdds').onclick=loadOdds;$('refreshBtn').onclick=loadOdds;$('loadProps').onclick=loadProps;$('clearLegs').onclick=()=>{legs=[];renderLegs();};$('stake').oninput=renderLegs;
$('addBet').onclick=()=>{const name=$('betName').value.trim(),odds=Number($('betOdds').value);if(!name||!Number.isFinite(odds)||odds===0){alert('Enter a bet description and valid non-zero American odds.');return;}bets.push({name,odds,result:$('betResult').value});$('betName').value='';renderBets();};
checkStatus();renderLegs();renderBets();
