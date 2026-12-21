'use strict';
{
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>{const n=parseFloat(v);return isNaN(n)?0:n};
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const daysAgo=s=>{if(!s)return 1e9;const[y,m,d]=String(s).split('-').map(Number);return (Date.now()-new Date(y,m-1,(d||1)).getTime())/864e5};
const DAYS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);

// =============== local store (works offline, on every platform)
const LS={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}};
const STATE_KEY='hq-state-v1',SYNC_KEY='hq-sync-v1';
let state=LS.get(STATE_KEY,null)||{cols:{},config:{},v:1};
const listeners={};
function saveState(){LS.set(STATE_KEY,state)}
function live(col){return Object.entries(state.cols[col]||{}).filter(([,r])=>!r._del).map(([id,r])=>({...r,_id:id}))}
function notify(col){(listeners[col]||[]).forEach(f=>f())}
function put(col,id,data){(state.cols[col]=state.cols[col]||{})[id]={...data,_u:Date.now()};saveState();notify(col);queueSync()}
function del(col,id){const c=state.cols[col]||{};if(c[id]){c[id]={_del:true,_u:Date.now()};saveState();notify(col);queueSync()}}
function putConfig(o){state.config={...o,_u:Date.now()};saveState();notify('config');queueSync()}
function on(col,f){(listeners[col]=listeners[col]||[]).push(f)}

// =============== GitHub sync (private data repo)
let sync=LS.get(SYNC_KEY,{owner:'IulySquadyt',repo:'iulian-hq-data',token:'',last:0,sha:null});
const DATA_PATH='data/hq.json';
const b64e=s=>{const b=new TextEncoder().encode(s);let x='';for(let i=0;i<b.length;i+=0x8000)x+=String.fromCharCode.apply(null,b.subarray(i,i+0x8000));return btoa(x)};
const b64d=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0)));
async function gh(path,opt={}){
 const r=await fetch(`https://api.github.com/repos/${encodeURIComponent(sync.owner)}/${encodeURIComponent(sync.repo)}/${path}`,{...opt,headers:{'Accept':'application/vnd.github+json','Authorization':'Bearer '+sync.token,'X-GitHub-Api-Version':'2022-11-28',...(opt.headers||{})},cache:'no-store'});
 return r;
}
async function ghFile(path){const r=await gh('contents/'+path);if(r.status===404)return null;if(!r.ok)throw new Error('GitHub '+r.status);const j=await r.json();return {sha:j.sha,text:b64d(j.content||'')}}
function merge(a,b){ // record-level last-write-wins, deletes kept as tombstones
 const out={cols:{},config:{},v:1};
 const cols=new Set([...Object.keys(a.cols||{}),...Object.keys(b.cols||{})]);
 for(const c of cols){const x=a.cols?.[c]||{},y=b.cols?.[c]||{},o={};for(const id of new Set([...Object.keys(x),...Object.keys(y)])){const p=x[id],q=y[id];o[id]=!p?q:!q?p:((q._u||0)>(p._u||0)?q:p)}out.cols[c]=o}
 out.config=(b.config?._u||0)>(a.config?._u||0)?b.config:a.config||{};
 return out;
}
let syncing=false,syncTimer=null,lastErr='';
function queueSync(){clearTimeout(syncTimer);syncTimer=setTimeout(doSync,2500)}
async function doSync(manual){
 if(!sync.token){if(manual)setStatus('Add your GitHub token in Settings to sync.');return}
 if(syncing)return;syncing=true;setStatus('Syncing…');
 try{
  for(let attempt=0;attempt<3;attempt++){
   const remote=await ghFile(DATA_PATH);
   const merged=remote?merge(state,JSON.parse(remote.text)):state;
   const text=JSON.stringify(merged);
   const changedRemote=!remote||remote.text!==text;
   state=merged;saveState();
   if(changedRemote){
    const r=await gh('contents/'+DATA_PATH,{method:'PUT',body:JSON.stringify({message:'Sync from '+deviceName(),content:b64e(text),...(remote?{sha:remote.sha}:{})})});
    if(r.status===409||r.status===422){continue}
    if(!r.ok)throw new Error('GitHub '+r.status+(r.status===401?' (token rejected)':r.status===403||r.status===404?' (token can\'t reach the repo)':''));
   }
   break;
  }
  await pullReadOnly();
  sync.last=Date.now();LS.set(SYNC_KEY,sync);lastErr='';
  Object.keys(listeners).forEach(notify);
 }catch(e){lastErr=String(e.message||e)}
 syncing=false;setStatus();
}
let REPORTS=LS.get('hq-reports',[]),GENRE=LS.get('hq-genre',[]),REPORT_TEXT=LS.get('hq-report-text',{});
async function pullReadOnly(){
 const idx=await ghFile('reports/index.json');if(idx){try{REPORTS=JSON.parse(idx.text);LS.set('hq-reports',REPORTS)}catch{}}
 const g=await ghFile('data/genre.json');if(g){try{GENRE=JSON.parse(g.text);LS.set('hq-genre',GENRE)}catch{}}
}
async function reportText(file){
 if(REPORT_TEXT[file])return REPORT_TEXT[file];
 if(!sync.token)return '';
 const f=await ghFile('reports/'+file);const t=f?f.text:'';
 if(t){REPORT_TEXT[file]=t;const keys=Object.keys(REPORT_TEXT);if(keys.length>20)delete REPORT_TEXT[keys[0]];LS.set('hq-report-text',REPORT_TEXT)}
 return t;
}
function deviceName(){const u=navigator.userAgent;return /Android/.test(u)?'Android':/iPad|iPhone|Mac.*Mobile/.test(u)?'iOS':/Electron/.test(u)?'Windows app':'web'}
function ago(t){if(!t)return 'never';const m=Math.round((Date.now()-t)/6e4);return m<1?'just now':m<60?m+' min ago':Math.round(m/60)+' h ago'}
let statusMsg='';
function setStatus(msg){
 if(msg!==undefined)statusMsg=msg;
 const s=syncing?'Syncing…':lastErr?'Saved on this device. Sync failed: '+lastErr:sync.token?'Synced '+ago(sync.last):'Saved on this device only. Add a GitHub token in Settings to sync between devices.';
 $('#status').textContent=statusMsg&&!syncing?statusMsg:s;
 if(statusMsg)setTimeout(()=>{statusMsg='';setStatus()},4000);
}

// =============== schemas
const S={
 fitness:{title:'Fitness log',sort:(a,b)=>(b.date||'').localeCompare(a.date||''),f:[
  ['date','Date','date'],['activity','Activity','sel',['Swim','Run','Strength','Gym','Other']],['duration','Duration (min)','num'],['distance','Distance (m)','num'],['time','Time (mm:ss)','text'],['reps','Reps','num'],['felt','Felt (1-5)','num'],['notes','Notes','text']]},
 planner:{title:'Weekly planner',sort:(a,b)=>DAYS.indexOf(a.day)-DAYS.indexOf(b.day)||(a.start||'').localeCompare(b.start||''),f:[
  ['day','Day','sel',DAYS],['start','Start','time'],['end','End','time'],['block','Block','text'],['type','Type','sel',['Class','Gym / swim','Course','Gamedev','Content','Dissertation','Rest','Other']],['fixed','Fixed commitment','bool']]},
 assets:{title:'Asset register',sort:(a,b)=>(b.date||'').localeCompare(a.date||''),f:[
  ['asset','Asset','text'],['type','Type','sel',['Model','Texture','Sprite','SFX','Music','Font','Other']],['licence','Licence','sel',['CC0','CC BY 4.0','CC BY-SA','CC BY-NC (no commercial use)','Royalty-free (site licence)','Paid licence','Unknown']],['credit','Credit required','bool'],['creditLine','Credit line','text'],['url','Source URL','url'],['author','Author','text'],['project','Used in project','text'],['file','File name','text'],['date','Date added','date']]},
 quotes:{title:'Quotes',sort:(a,b)=>(b.created||0)-(a.created||0),f:[
  ['client','Client / job','text'],['length','Final length (min)','num'],['complexity','Complexity','sel',['Simple','Medium','Complex']],['turnaround','Turnaround','sel',['Standard','3 days','24h']],['revisions','Extra revisions','num']],
  calc:[['Est. hours',r=>quoteHours(r)],['Price (RON)',r=>quotePrice(r)]]},
 social:{title:'Social stats',sort:(a,b)=>(b.date||'').localeCompare(a.date||''),f:[
  ['date','Date','date'],['platform','Platform','sel',['YouTube','YouTube Shorts','TikTok','Instagram','X','Reddit','Other']],['post','Post','text'],['views','Views','num'],['likes','Likes','num'],['comments','Comments','num'],['shares','Shares','num'],['followers','Followers gained','num'],['watch','Watch time (min)','num']]},
 perf:{title:'Performance log',sort:(a,b)=>(b.date||'').localeCompare(a.date||''),f:[
  ['date','Date','date'],['build','Build','text'],['pc','Test PC','text'],['gpu','GPU','text'],['res','Resolution','text'],['scene','Scene','text'],['avg','Avg FPS','num'],['low','1% low FPS','num']],
  calc:[['Frame time (ms)',r=>r.avg?(1000/r.avg).toFixed(1):''],['Meets target',r=>r.avg?(r.avg>=num(cfg().targetFps||60)?'Yes':'No'):'']]},
 press:{title:'Press and creator list',sort:(a,b)=>(a.next||'9').localeCompare(b.next||'9')||(a.name||'').localeCompare(b.name||''),f:[
  ['name','Name / channel','text'],['platform','Platform','sel',['YouTube','Twitch','TikTok','Blog / site','X','Reddit','Newsletter','Other']],['genres','Genres they cover','text'],['audience','Audience size','num'],['status','Status','sel',['Found','Following / commenting','Contacted','Replied','Covered','Not interested']],['last','Last contact','date'],['next','Follow up on','date'],['url','Link','url'],['notes','Notes','text']]},
 playtests:{title:'Playtest log',sort:(a,b)=>(b.date||'').localeCompare(a.date||''),f:[
  ['date','Date','date'],['project','Project','text'],['who','Who played','text'],['kind','Testers','sel',['Friends','Private group','Target audience','Public']],['count','Number of testers','num'],['build','Build','text'],['notes','What you learned','text']]},
 community:{title:'Community numbers',sort:(a,b)=>(b.date||'').localeCompare(a.date||''),f:[
  ['date','Date','date'],['platform','Where','sel',['Discord','Steam wishlists','Steam followers','YouTube','TikTok','Instagram','X','Reddit','Mailing list','itch.io followers','Other']],['count','Count','num'],['notes','Notes','text']]},
 shortcuts:{title:'Your shortcuts',sort:(a,b)=>(a.program||'').localeCompare(b.program||'')||(a.action||'').localeCompare(b.action||''),f:[
  ['program','Program','sel',['Blender','Godot','Aseprite','Premiere Pro','DaVinci Resolve','Photoshop','After Effects','Substance 3D Painter','Other']],['group','Group','text'],['action','Action','text'],['win','Windows key','text'],['mac','macOS key (leave empty if the same)','text'],['notes','Notes','text']]},
 rsettings:{title:'What the research jobs track',sort:(a,b)=>(a.type||'').localeCompare(b.type||''),f:[
  ['type','Type','sel',['Genre','Trend niche','Sale watch','Jam preference','Dissertation topic']],['value','Value','text'],['maxPrice','Max price in EUR (Steam sales only)','num'],['notes','Notes','text']]}
};
const D={};const COLS=[...Object.keys(S),'courses','ideas','projects','notes','workbook','roadmaps','shortcuts','scfav'];
const cfg=()=>state.config||{};
function refreshData(){for(const c of COLS)D[c]=live(c)}
refreshData();

function quoteHours(r){const c=cfg(),h={Simple:c.hpmSimple??1,Medium:c.hpmMedium??2,Complex:c.hpmComplex??4}[r.complexity];return r.length&&h?+(num(r.length)*num(h)).toFixed(1):''}
function quotePrice(r){const c=cfg(),h=quoteHours(r);if(!c.rate)return 'set rate';if(h==='')return '';const m=r.turnaround==='24h'?num(c.rush24??1.5):r.turnaround==='3 days'?num(c.rush3??1.2):1;return Math.round(h*num(c.rate)*m+num(r.revisions)*num(c.revPrice))}

// =============== reference data
const OVERLAPS=[
['Blender beginner foundation','Complete Blender Creator 3; ARCHIVE: Complete Blender Creator; Get Started With Blender','Complete Blender Creator 3','The archive is the older 40h version; the free primer is an optional warm-up.'],
['Material nodes','Material Nodes: Build a Library; Material Nodes Mastery','Build a Library','Both teach procedural materials; Library is remastered for Blender 5.'],
['Engine export','From Blender to Godot / Unity / Unreal','From Blender to Godot','The same course made for three engines.'],
['Godot beginner coding','Get Started with Godot; Complete Godot 3D; Complete Godot 4 2D; Godot 4 2D Game Dev; Godot 4: 2D Action-Adventure','Get Started + Complete Godot 3D','All teach Godot basics through small games.'],
['Stylised environments','Low Poly Landscapes; Blender Landscapes; Environment Artist; Isometric Scenes; Geometry Nodes','Low Poly Landscapes, then Environment Artist','The others repeat the skills in other styles.'],
['Characters','Low Poly Characters; Character Creator; Anime Character Creator','Low Poly Characters, then Character Creator','The anime course is a style variant.'],
['Sculpting','Character Creator; 3D Sculpting dragon; Sculpting Brushes','Character Creator','Dragon and Brushes only if you specialise.'],
['Rigging & animation','CBC3 rigging; Low Poly Characters rigging; Animation & Rigging; Blender to Godot','Animation & Rigging','The others touch rigging briefly.'],
['Pixel art','Pixel Art Fundamentals; Complete Pixel Artist','Both, skim the repeat','Complete Pixel Artist opens with the same basics.'],
['Multiplayer','Godot 4 Multiplayer; Unity NGO; Unity Mirror; UE5 C++ Multiplayer','Godot 4 Multiplayer','Same topic, other engines.'],
['Game feel','Mastering Game Feel in Unity; Unreal Game Feel','One (Unity)','Concepts transfer.'],
['Shaders','Godot 4 Shaders; Unity Shader Graph','Godot 4 Shaders','Same topic, other engine.'],
['RPG systems','4 Unity RPG courses; Godot Action Combat RPG; Godot C# Action Adventure; Unity 2.5D Turn-Based RPG','None for now','Coding-side; partner\'s domain.'],
['3rd-person movement','Unity 3rd Person; Unity Character Controller','None','Unity coding.']];
const HELP=[
['Where your data lives','Everything is saved on this device first, so the app works offline. With a GitHub token in Settings it also syncs through your private iulian-hq-data repository, so phone, tablet and PC show the same data.'],
['Home','Your next course, Core hours left, today\'s plan, training this week, the newest report and how many ideas wait in the inbox.'],
['Courses','Your 86 GameDev.tv courses ordered as a fresh start for your duo role (3D art, UI, Godot). Work down the Core list by number and change each status as you go. Hours per week (Settings) gives the weeks left. Overlaps shows which courses repeat each other.'],
['Planner','Add fixed commitments (classes, gym) and tick "Fixed commitment", then add the rest of your blocks around them.'],
['Fitness','Write the test standards from the official notice in Settings, then log every session.'],
['Ideas','Add raw ideas to the inbox anywhere; move them into a game project\'s text when you sort them. Each project uses the same sections: Pitch, Core mechanics, Progression, Tech & art constraints, Scope, Open questions.'],
['Assets','One row per third-party asset with its licence and credit line. "Copy credits" gives ready credit lines; "Copy CSV" feeds the credits auditor script on your PC.'],
['Quotes','Set your hourly rate, revision price and hours per finished minute in Settings, then add jobs; hours and price fill in.'],
['Stats','Log posts and game performance runs. Charts appear once there are a few rows.'],
['Research','GitHub runs two jobs in your data repo: weekly (jams, Reddit and YouTube trends, Steam prices) and monthly (arXiv papers, genre tracker from Steam, course review, links to funding and event pages). Their reports appear here after a sync. "What to track" decides what they look for: Genre = Steam tags joined with + (e.g. Roguelite + Hack and Slash), Sale watch = a Steam game name or app ID with a max price in euros (Steam sells in EUR in Romania).'],
['Finish It','A finishing workbook in six parts: Vision (big picture), Unblocking (today), Momentum (this week), Habits (next 30 days), Results (next 90 days) and Ongoing. Each part runs through What, Why, Who, How and When. Make one workbook per project; answers save as you type and sync like everything else. Come back to it when you start a new project or feel stuck.'],
['Roadmap','A release schedule per game, based on a three-stage indie roadmap. Game 1 is a quick learning release (about 5 weeks, 3 months at most). Game 2 adds earning money and working with others (about 12 weeks). Game 3 is the serious attempt (up to a year), with an optional crowdfunding campaign in month 7 (off by default). Pick the stage, start date and length; the milestones stretch to fit and show as Development and Marketing & community checklists with due dates. Lock dates (core mechanic, player experience, feature complete) are marked. The same section has a Press list (aim for at least 20 creators who cover your genre; set a follow-up date), a Playtest log (warns after 3 weeks without one), Community numbers (for a campaign: roughly 1,000 engaged people per 20,000 raised), and a weekly posting check.'],
['Shortcuts','Default keyboard shortcuts for Blender, Godot, Aseprite, Premiere Pro, DaVinci Resolve, Photoshop, After Effects and Substance 3D Painter. Pick a program or search all of them (by action or by key). Switch between Windows and macOS keys. Tap the star to pin a shortcut to the top; stars sync. Add your own custom keybinds with Add: they show with a "yours" tag and can be edited by tapping them. Defaults can change between versions, so each program links to its official reference.'],
['Backup','Settings has Export (copies all your data as JSON) and Import.']];

// =============== navigation
const NAV=[['home','Home'],['courses','Courses'],['planner','Planner'],['ideas','Ideas'],['workbook','Finish It'],['roadmap','Roadmap'],['shortcuts','Shortcuts'],['fitness','Fitness'],['assets','Assets'],['quotes','Quotes'],['stats','Stats'],['research','Research'],['settings','Settings'],['help','Help']];
const BOT=['home','courses','planner','ideas','more'];
let view=(location.hash||'#home').slice(1);if(!NAV.some(n=>n[0]===view)&&view!=='more')view='home';
const sub={roadmap:'schedule',...LS.get('hq-sub',{courses:'Core',stats:'social',research:'reports'})};let search='';
function drawNav(){
 $('#side').innerHTML='<b>Iulian HQ</b>'+NAV.map(([k,l])=>`<a href="#${k}" class="${k===view?'on':''}">${l}</a>`).join('');
 $('#bot').innerHTML=BOT.map(k=>{const l=k==='more'?'More':NAV.find(n=>n[0]===k)[1];const onn=k===view||(k==='more'&&!BOT.includes(view));return `<a href="#${k}" class="${onn?'on':''}">${l}</a>`}).join('');
}
addEventListener('hashchange',()=>{view=location.hash.slice(1)||'home';render(true)});

let pending=false;
function render(force){
 const ae=document.activeElement;
 if(!force&&ae&&$('#view').contains(ae)&&/INPUT|TEXTAREA|SELECT/.test(ae.tagName)){pending=true;return}
 pending=false;refreshData();drawNav();
 $('#view').innerHTML=(V[view]||V.home)();(AFTER[view]||(()=>{}))();
}
document.addEventListener('focusout',()=>setTimeout(()=>{if(pending)render()},50));
for(const c of [...COLS,'config'])on(c,()=>render());

// =============== generic table + form
function tableView(col,extra=''){
 const s=S[col],rows=[...D[col]].sort(s.sort);const calc=s.calc||[];
 const shown=s.f.filter(f=>!['notes','creditLine','url'].includes(f[0])||col==='rsettings');
 return `<div class="row"><h2 style="margin:0;flex:1">${esc(s.title)}</h2><button class="pri" data-add="${col}">Add</button>${extra}</div>
 ${rows.length?`<div class="scroll"><table class="stack"><thead><tr>${shown.map(f=>`<th>${esc(f[1])}</th>`).join('')}${calc.map(c=>`<th>${esc(c[0])}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr data-edit="${col}" data-id="${esc(r._id)}">${shown.map(f=>`<td data-l="${esc(f[1])}">${f[2]==='bool'?(r[f[0]]?'Yes':''):esc(r[f[0]])}</td>`).join('')}${calc.map(c=>`<td data-l="${esc(c[0])}">${esc(c[1](r))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:`<div class="card muted">Nothing here yet. Tap Add to log the first one.</div>`}`;
}
function field(f,v){
 const[k,l,t,o]=f,id='f_'+k;
 if(t==='sel')return `<label for="${id}">${l}</label><select id="${id}"><option value=""></option>${o.map(x=>`<option${x===v?' selected':''}>${esc(x)}</option>`).join('')}</select>`;
 if(t==='bool')return `<label><input type="checkbox" id="${id}" style="width:auto;min-height:0"${v?' checked':''}> ${l}</label>`;
 const typ={num:'number',date:'date',time:'time',url:'url'}[t]||'text';
 return `<label for="${id}">${l}</label><input id="${id}" type="${typ}"${t==='num'?' step="any" inputmode="decimal"':''} value="${esc(v??'')}">`;
}
function openForm(col,id){
 const s=S[col],r=id?D[col].find(x=>x._id===id)||{}:{};
 const init=id?r:(['fitness','social','perf','assets','playtests','community'].includes(col)?{date:today()}:{});
 dialog(`<form id="frm"><h2>${id?'Edit':'Add'}: ${esc(s.title)}</h2>${s.f.map(f=>field(f,init[f[0]])).join('')}
 <div class="row" style="margin-top:16px"><button class="pri" type="submit">Save</button><button type="button" data-close>Cancel</button>${id?'<button type="button" id="del" style="margin-left:auto">Delete</button>':''}</div></form>`);
 $('#frm').onsubmit=e=>{e.preventDefault();const o={};for(const f of s.f){const el=$('#f_'+f[0]);let v=f[2]==='bool'?el.checked:el.value.trim();if(f[2]==='num')v=v===''?null:+v;o[f[0]]=v}
  o.created=r.created||Date.now();put(col,id||uid(),o);closeDlg()};
 if(id)$('#del').onclick=()=>{const b=$('#del');if(b.dataset.sure){del(col,id);closeDlg()}else{b.dataset.sure=1;b.textContent='Tap again to delete'}};
}
function dialog(html){$('#dlgIn').innerHTML=html;const d=$('#dlg');if(!d.open)d.showModal()}
function closeDlg(){$('#dlg').close()}
async function copy(text,ok){try{await navigator.clipboard.writeText(text);setStatus(ok)}catch{dialog(`<h2>Copy this</h2><textarea style="min-height:260px" readonly>${esc(text)}</textarea><div class="row"><button data-close>Close</button></div>`)}}

function md(el,text){
 const host=document.createElement('div');host.className='md';el.appendChild(host);
 const sh=host.attachShadow({mode:'open'});
 const html=(window.marked&&window.DOMPurify)?DOMPurify.sanitize(marked.parse(String(text||'')),{FORBID_TAGS:['style','form','input','button','select','textarea'],FORBID_ATTR:['style','color','bgcolor']}):'<pre>'+esc(text)+'</pre>';
 sh.innerHTML='<style>:host{display:block}*{max-width:100%}table{border-collapse:collapse}td,th{border:1px solid #8884;padding:4px 6px}a{color:inherit}pre{white-space:pre-wrap}</style>'+html;
 sh.querySelectorAll('a[href]').forEach(a=>{if(!/^https:\/\//.test(a.getAttribute('href')))a.removeAttribute('href');else{a.target='_blank';a.rel='noopener'}});
}

// =============== views
const V={},AFTER={};
V.home=()=>{
 const core=D.courses.filter(c=>c.tier==='Core').sort((a,b)=>a.order-b.order);
 const nxt=[...core,...D.courses.filter(c=>c.tier==='Next').sort((a,b)=>a.order-b.order)].find(c=>c.status!=='Done'&&c.status!=='Skipped');
 const left=core.filter(c=>c.status!=='Done'&&c.status!=='Skipped').reduce((s,c)=>s+num(c.hours),0);
 const hpw=num(cfg().hoursPerWeek||8);
 const di=(new Date().getDay()+6)%7,todays=D.planner.filter(p=>p.day===DAYS[di]).sort(S.planner.sort);
 const rep=REPORTS[0];
 return `<h1>Today</h1>
 <div class="hero">
 <div class="next"><div class="small" style="opacity:.8">Next course</div><div style="font-size:22px;font-weight:700;margin:6px 0">${nxt?esc(nxt.title):(D.courses.length?'Core and Next are done':'No courses yet: sync or import your data in Settings')}</div>
 ${nxt?`<div class="small" style="opacity:.8">#${esc(nxt.order)} · ${esc(nxt.hours)} h · ${esc(nxt.lectures)} lectures · ${esc(nxt.status||'To do')}</div>`:''}</div>
 <div class="card"><div class="muted small">Core hours left</div><div class="big">${left}</div><div class="small muted">about ${hpw?Math.ceil(left/hpw):'–'} weeks at ${hpw} h/week</div></div>
 <div class="card"><div class="muted small">Training sessions, last 7 days</div><div class="big">${D.fitness.filter(f=>daysAgo(f.date)<7).length}</div></div>
 <div class="card"><div class="muted small">Ideas waiting in the inbox</div><div class="big">${D.ideas.length}</div></div>
 ${D.roadmaps.length?(()=>{const r=rmCur(),m=rmSummary(r);return `<a class="card" href="#roadmap" style="text-decoration:none;color:inherit"><div class="muted small">Roadmap: ${esc(r.name||'')}</div><div class="big"${m.overdue.length?' style="color:var(--brick)"':''}>${m.overdue.length} overdue</div><div class="small muted">${m.next?'Next: '+esc(m.next.text.split(/[:(;]/)[0])+' · '+dNice(m.next.due):'All milestones done'}</div></a>`})():''}
 ${D.workbook.length?(()=>{const w=D.workbook.find(b=>b._id===wbSel)||D.workbook[0];return `<a class="card" href="#workbook" style="text-decoration:none;color:inherit"><div class="muted small">Finish It: ${esc(w.name||'')}</div><div class="big">${Math.round(wbFilled(w,WBQ)/WBQ.length*100)}%</div></a>`})():''}
 </div>
 <div class="grid2"><div class="card"><h3>${DAYS[di]} plan</h3>${todays.length?todays.map(p=>`<div>${esc(p.start)}–${esc(p.end)} · ${esc(p.block)} <span class="tag">${esc(p.type)}</span></div>`).join(''):'<div class="muted">Nothing planned today.</div>'}</div>
 <div class="card"><h3>Newest report</h3>${rep?`<a href="#research">${esc(rep.title)}</a><div class="small muted">${esc(rep.date)}</div>`:'<div class="muted">No reports yet. They arrive after the first GitHub research run and a sync.</div>'}</div></div>`;
};
V.more=()=>`<h1>More</h1><div class="grid2">${NAV.filter(n=>!BOT.includes(n[0])).map(([k,l])=>`<a class="card" href="#${k}" style="text-decoration:none;color:inherit"><h3 style="margin:0">${l}</h3></a>`).join('')}</div>`;

V.courses=()=>{
 const t=sub.courses,tiers=['Core','Next','Optional','Park'];
 const tabs=[...tiers,'Overlaps'].map(x=>`<button class="chip${x===t?' on':''}" data-sub="courses:${x}">${x}</button>`).join('');
 let body,head='';
 if(t==='Overlaps')body=`<div class="scroll"><table class="stack"><thead><tr><th>Topic</th><th>Overlapping courses</th><th>Keep</th><th>Why</th></tr></thead><tbody>${OVERLAPS.map(r=>`<tr>${r.map((c,i)=>`<td data-l="${['Topic','Overlapping','Keep','Why'][i]}">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
 else{
  const all=D.courses.filter(c=>c.tier===t),h=all.reduce((s,c)=>s+num(c.hours),0),dn=all.filter(c=>c.status==='Done').reduce((s,c)=>s+num(c.hours),0);
  head=`<div class="card"><div class="row" style="margin:0 0 8px"><b>${t}: ${all.length} courses, ${h} h</b><span class="muted small" style="margin-left:auto">${dn} h done</span></div><div class="bar"><i style="width:${h?dn/h*100:0}%"></i></div></div><label for="srch">Search</label><input id="srch" type="search" value="${esc(search)}" placeholder="Course name">`;
  const q=search.toLowerCase(),cs=all.filter(c=>!q||String(c.title).toLowerCase().includes(q)).sort((a,b)=>a.order-b.order);
  body=cs.map(c=>`<div class="course"><div class="n">${esc(c.order)}</div><div><div style="font-weight:500">${esc(c.title)}</div><div class="small muted">${esc(c.hours)} h · ${esc(c.lectures)} lectures · ${esc(c.level)} · ${esc(c.phase)}</div><div class="small">${esc(c.why)}</div></div>
  <select aria-label="Status" data-status="${esc(c._id)}">${['To do','In progress','Done','Skipped'].map(s=>`<option${s===(c.status||'To do')?' selected':''}>${s}</option>`).join('')}</select></div>`).join('')||'<div class="card muted">No courses match.</div>';}
 return `<h1>Courses</h1><div class="row">${tabs}</div>${head}<div>${body}</div>`;
};
AFTER.courses=()=>{const s=$('#srch');if(s)s.oninput=()=>{search=s.value;const k=s.selectionStart;render(true);const n=$('#srch');n.focus();n.setSelectionRange(k,k)}};

V.planner=()=>{
 const byDay=DAYS.map(d=>[d,D.planner.filter(p=>p.day===d).sort(S.planner.sort)]);
 const hrs=D.planner.reduce((s,p)=>{if(!p.start||!p.end)return s;const[a,b]=[p.start,p.end].map(x=>{const[h,m]=x.split(':').map(Number);return h*60+m});s[p.type||'Other']=(s[p.type||'Other']||0)+((b-a+1440)%1440)/60;return s},{});
 return `<h1>Weekly planner</h1>
 <div class="row"><button class="pri" data-add="planner">Add block</button><span class="small muted">${Object.entries(hrs).map(([k,v])=>`${esc(k)} ${+v.toFixed(1)} h`).join(' · ')}</span></div>
 <div class="grid2">${byDay.map(([d,ps])=>`<div class="card"><h3>${d}</h3>${ps.length?ps.map(p=>`<div class="row" style="margin:4px 0;cursor:pointer" data-edit="planner" data-id="${esc(p._id)}"><b>${esc(p.start)}–${esc(p.end)}</b> ${esc(p.block)} <span class="tag">${esc(p.type)}</span>${p.fixed?'<span class="tag">fixed</span>':''}</div>`).join(''):'<div class="muted small">Free</div>'}</div>`).join('')}</div>`;
};
V.fitness=()=>{
 const c=cfg(),sw=D.fitness.filter(f=>f.activity==='Swim'&&f.time).map(f=>f.time).sort()[0];
 return `<h1>Fitness</h1>
 <div class="hero"><div class="card"><div class="muted small">Sessions, last 7 days</div><div class="big">${D.fitness.filter(f=>daysAgo(f.date)<7).length}</div></div>
 <div class="card"><div class="muted small">Swim sessions, last 30 days</div><div class="big">${D.fitness.filter(f=>f.activity==='Swim'&&daysAgo(f.date)<30).length}</div></div>
 <div class="card"><div class="muted small">Best swim time</div><div class="big">${esc(sw||'–')}</div></div></div>
 <div class="card small"><b>Test standards</b> (set in Settings, from the official notice): swim ${esc(c.stdSwim||'not set')} · run ${esc(c.stdRun||'not set')} · strength ${esc(c.stdStrength||'not set')} · test date ${esc(c.testDate||'not set')}</div>
 ${tableView('fitness')}`;
};
V.assets=()=>tableView('assets','<button id="copyCred">Copy credits</button><button id="csvA">Copy CSV</button>');
AFTER.assets=()=>{
 $('#copyCred').onclick=()=>{const l=D.assets.filter(a=>a.credit||/BY/.test(a.licence||'')).map(a=>'- '+(a.creditLine||`${a.asset} by ${a.author||'unknown'} (${a.licence})`)+(a.url?' - '+a.url:''));copy('Credits\n\n'+(l.join('\n')||'- none'),'Credits copied')};
 $('#csvA').onclick=()=>{const h=['Asset','Type','Licence','Credit required','Credit line','Source URL','Author','Used in project','File name','Date added'],k=S.assets.f.map(f=>f[0]),q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';copy([h.map(q).join(','),...D.assets.map(a=>k.map(x=>q(x==='credit'?(a[x]?'TRUE':'FALSE'):a[x])).join(','))].join('\n'),'CSV copied: paste it into a file named Asset register.csv')};
};
V.quotes=()=>{const c=cfg();return `<h1>Quote calculator</h1><div class="card small">Rate ${c.rate?esc(c.rate)+' RON/h':'<b>not set</b>'} · extra revision ${c.revPrice?esc(c.revPrice)+' RON':'not set'} · hours per finished minute: simple ${esc(c.hpmSimple??1)}, medium ${esc(c.hpmMedium??2)}, complex ${esc(c.hpmComplex??4)} · rush ×${esc(c.rush3??1.2)} (3 days), ×${esc(c.rush24??1.5)} (24h). <a href="#settings">Change in Settings</a></div>${tableView('quotes')}`};

V.stats=()=>{
 const t=sub.stats,tabs=[['social','Social'],['perf','Performance']].map(([k,l])=>`<button class="chip${k===t?' on':''}" data-sub="stats:${k}">${l}</button>`).join('');
 if(t==='social'){const v=D.social,tot=v.reduce((s,r)=>s+num(r.views),0),m30=v.filter(r=>daysAgo(r.date)<30);
  return `<h1>Stats</h1><div class="row">${tabs}</div><div class="hero"><div class="card"><div class="muted small">Total views</div><div class="big">${tot.toLocaleString()}</div></div><div class="card"><div class="muted small">Views, last 30 days</div><div class="big">${m30.reduce((s,r)=>s+num(r.views),0).toLocaleString()}</div></div><div class="card"><div class="muted small">Followers gained, 30 days</div><div class="big">${m30.reduce((s,r)=>s+num(r.followers),0)}</div></div></div>
  ${v.length>1?'<div class="card"><h3>Views per day</h3><svg class="chart" id="ch" role="img" aria-label="Views per day"></svg></div>':''}${tableView('social')}`}
 const tgt=num(cfg().targetFps||60);
 return `<h1>Stats</h1><div class="row">${tabs}</div><div class="hero"><div class="card"><div class="muted small">Target FPS</div><div class="big">${tgt}</div></div><div class="card"><div class="muted small">Runs meeting target</div><div class="big">${D.perf.filter(r=>num(r.avg)>=tgt).length} / ${D.perf.length}</div></div><div class="card"><div class="muted small">Min-spec GPU</div><div style="font-size:20px;font-weight:700">${esc(cfg().minSpecGpu||'not set')}</div></div></div>
 ${D.perf.length?'<div class="card"><h3>Average FPS per run</h3><svg class="chart" id="ch" role="img" aria-label="Average FPS per run"></svg></div>':''}${tableView('perf')}`;
};
let ro=null;
AFTER.stats=()=>{const svg=$('#ch');if(ro)ro.disconnect();if(!svg)return;ro=new ResizeObserver(()=>drawChart(svg));ro.observe(svg)};
function drawChart(svg){
 const W=svg.clientWidth,H=220,P={l:44,r:12,t:14,b:28};if(!W)return;
 const ink=getComputedStyle(document.body).color,acc=getComputedStyle(document.documentElement).getPropertyValue('--brick').trim()||'#c8371e';
 let pts,tgt=0,bars=false;
 if(sub.stats==='social'){const by={};for(const r of D.social)if(r.date)by[r.date]=(by[r.date]||0)+num(r.views);pts=Object.entries(by).sort((a,b)=>a[0].localeCompare(b[0]))}
 else{bars=true;tgt=num(cfg().targetFps||60);pts=[...D.perf].sort((a,b)=>(a.date||'').localeCompare(b.date||'')).slice(-20).map(r=>[(r.date||'')+' '+(r.build||''),num(r.avg)])}
 const max=Math.max(1,tgt,...pts.map(p=>p[1]))*1.1,x=i=>P.l+(pts.length<2?0.5:i/(pts.length-1))*(W-P.l-P.r),y=v=>H-P.b-v/max*(H-P.t-P.b);
 const grid=[0,.5,1].map(f=>{const v=max*f;return `<line x1="${P.l}" x2="${W-P.r}" y1="${y(v)}" y2="${y(v)}" stroke="${ink}" stroke-opacity=".12"/><text x="${P.l-6}" y="${y(v)+4}" text-anchor="end" font-size="12" fill="${ink}" fill-opacity=".6">${Math.round(v)}</text>`}).join('');
 let marks;
 if(bars){const bw=Math.max(6,Math.min(40,(W-P.l-P.r)/pts.length-4));marks=pts.map((p,i)=>{const cx=P.l+(i+.5)*(W-P.l-P.r)/pts.length;return `<rect x="${cx-bw/2}" y="${y(p[1])}" width="${bw}" height="${H-P.b-y(p[1])}" rx="3" fill="${p[1]>=tgt?acc:ink}" fill-opacity="${p[1]>=tgt?1:.35}"><title>${esc(p[0])}: ${p[1]} FPS</title></rect>`}).join('')+`<line x1="${P.l}" x2="${W-P.r}" y1="${y(tgt)}" y2="${y(tgt)}" stroke="${acc}" stroke-dasharray="4 4" stroke-width="2"/><text x="${W-P.r}" y="${y(tgt)-6}" text-anchor="end" font-size="12" fill="${ink}">target ${tgt}</text>`}
 else marks=`<polyline fill="none" stroke="${acc}" stroke-width="2" points="${pts.map((p,i)=>x(i)+','+y(p[1])).join(' ')}"/>`+pts.map((p,i)=>`<circle cx="${x(i)}" cy="${y(p[1])}" r="5" fill="${acc}"><title>${esc(p[0])}: ${p[1].toLocaleString()} views</title></circle>`).join('');
 const lab=pts.length?`<text x="${P.l}" y="${H-8}" font-size="12" fill="${ink}" fill-opacity=".6">${esc(pts[0][0])}</text><text x="${W-P.r}" y="${H-8}" text-anchor="end" font-size="12" fill="${ink}" fill-opacity=".6">${esc(pts[pts.length-1][0])}</text>`:'';
 svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.innerHTML=grid+marks+lab;
}

V.research=()=>{
 const t=sub.research,tabs=[['reports','Reports'],['genre','Genre tracker'],['rsettings','What to track']].map(([k,l])=>`<button class="chip${k===t?' on':''}" data-sub="research:${k}">${l}</button>`).join('');
 let body;
 if(t==='reports')body=REPORTS.length?REPORTS.map((r,i)=>`<details class="card" style="margin:8px 0" data-rep="${esc(r.file)}"${i===0?' open':''}><summary><b>${esc(r.title)}</b> <span class="small muted">${esc(r.date)} · ${esc(r.kind)}</span></summary><div class="rbody small muted">Loading…</div></details>`).join(''):`<div class="card muted">No reports yet. They appear after the research jobs run in GitHub and this device syncs.${sync.token?'':' Add your GitHub token in Settings first.'}</div>`;
 else if(t==='genre'){const g=[...GENRE].sort((a,b)=>(b.checked||'').localeCompare(a.checked||''));body=g.length?`<div class="scroll"><table class="stack"><thead><tr><th>Checked</th><th>Genre</th><th>Game</th><th>Release</th><th>Price</th><th>Reviews</th><th>% positive</th></tr></thead><tbody>${g.map(r=>`<tr><td data-l="Checked">${esc(r.checked)}</td><td data-l="Genre">${esc(r.genre)}</td><td data-l="Game">${/^https:\/\//.test(r.url||'')?`<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.game)}</a>`:esc(r.game)}</td><td data-l="Release">${esc(r.release)}</td><td data-l="Price">${esc(r.price)}</td><td data-l="Reviews">${esc(r.reviews)}</td><td data-l="% positive">${esc(r.positive)}</td></tr>`).join('')}</tbody></table></div>`:'<div class="card muted">The monthly job fills this in.</div>'}
 else body=tableView('rsettings');
 return `<h1>Research</h1><div class="row">${tabs}<button class="chip" id="syncNow" style="margin-left:auto">Sync now</button></div>${body}`;
};
AFTER.research=()=>{
 $('#syncNow').onclick=()=>doSync(true);
 document.querySelectorAll('details[data-rep]').forEach(d=>{const load=async()=>{if(d.dataset.done)return;d.dataset.done=1;const box=d.querySelector('.rbody');try{const t=await reportText(d.dataset.rep);box.textContent='';box.className='';if(t)md(box,t);else box.textContent='Could not load this report (offline or no token).'}catch{box.textContent='Could not load this report.';delete d.dataset.done}};if(d.open)load();d.addEventListener('toggle',()=>d.open&&load())});
};

V.ideas=()=>`<h1>Ideas</h1>
 <div class="card"><h3>Inbox</h3><form id="ideaF" class="row" style="margin:0"><input id="ideaIn" placeholder="Raw idea, any language" aria-label="New idea" style="flex:1"><button class="pri" type="submit">Add</button></form>
 ${D.ideas.length?`<ul>${[...D.ideas].sort((a,b)=>a.created-b.created).map(i=>`<li>${esc(i.text)} <button class="chip" data-delidea="${esc(i._id)}" aria-label="Remove idea">×</button></li>`).join('')}</ul>`:'<p class="muted small">Inbox empty.</p>'}</div>
 <div class="row"><h2 style="margin:0;flex:1">Game projects</h2><button id="newProj">New project</button></div>
 ${D.projects.length?[...D.projects].sort((a,b)=>(a.created||0)-(b.created||0)).map(p=>`<details class="card" style="margin:8px 0"><summary><b>${esc(p.name)}</b></summary><div data-pmd="${esc(p._id)}"></div><button data-editproj="${esc(p._id)}">Edit text</button></details>`).join(''):'<div class="card muted">No projects yet.</div>'}`;
AFTER.ideas=()=>{
 $('#ideaF').onsubmit=e=>{e.preventDefault();const v=$('#ideaIn').value.trim();if(!v)return;$('#ideaIn').value='';put('ideas',uid(),{text:v,created:Date.now()})};
 $('#newProj').onclick=()=>editProject(null);
 document.querySelectorAll('[data-pmd]').forEach(el=>{const p=D.projects.find(x=>x._id===el.dataset.pmd);if(p)md(el,p.body)});
};
const TEMPLATE='### Pitch\n\nOne sentence.\n\n### Core mechanics\n\n- \n\n### Progression\n\n- \n\n### Tech & art constraints\n\n- Engine: Godot\n- Viewport:\n- Art style:\n\n### Scope\n\n- First playable:\n- Cut:\n\n### Open questions\n\n- ';
function editProject(id){const p=id?D.projects.find(x=>x._id===id):{name:'',body:TEMPLATE};
 dialog(`<form id="pf"><h2>${id?'Edit project':'New project'}</h2><label for="pn">Name</label><input id="pn" value="${esc(p.name)}"><label for="pb">Text (Markdown)</label><textarea id="pb" style="min-height:320px">${esc(p.body)}</textarea><div class="row"><button class="pri">Save</button><button type="button" data-close>Cancel</button>${id?'<button type="button" id="pdel" style="margin-left:auto">Delete</button>':''}</div></form>`);
 $('#pf').onsubmit=e=>{e.preventDefault();put('projects',id||uid(),{name:$('#pn').value.trim()||'Untitled',body:$('#pb').value,created:p.created||Date.now()});closeDlg()};
 if(id)$('#pdel').onclick=()=>{const b=$('#pdel');if(b.dataset.sure){del('projects',id);closeDlg()}else{b.dataset.sure=1;b.textContent='Tap again to delete'}};
}

const SET=[['hoursPerWeek','Course hours per week','number'],['stdSwim','Swim standard (from the official notice)','text'],['stdRun','Run standard','text'],['stdStrength','Strength standards','text'],['testDate','Test date','date'],['rate','Hourly rate (RON)','number'],['revPrice','Price per extra revision (RON)','number'],['hpmSimple','Hours per finished minute: Simple','number'],['hpmMedium','Hours per finished minute: Medium','number'],['hpmComplex','Hours per finished minute: Complex','number'],['rush3','Rush multiplier: 3 days','number'],['rush24','Rush multiplier: 24h','number'],['targetFps','Target FPS','number'],['minSpecGpu','Min-spec GPU','text']];
const SETDEF={hoursPerWeek:8,hpmSimple:1,hpmMedium:2,hpmComplex:4,rush3:1.2,rush24:1.5,targetFps:60};
V.settings=()=>`<h1>Settings</h1>
 <form id="syf" class="card"><h2>Sync between devices</h2><p class="small muted">Uses your private GitHub repository. Make a fine-grained token on GitHub (Settings → Developer settings → Fine-grained tokens) with access to only the data repository and "Contents: Read and write". It stays on this device.</p>
 <label for="y_owner">GitHub user</label><input id="y_owner" value="${esc(sync.owner)}" autocapitalize="off">
 <label for="y_repo">Data repository</label><input id="y_repo" value="${esc(sync.repo)}" autocapitalize="off">
 <label for="y_token">Token</label><input id="y_token" type="password" autocomplete="off" placeholder="${sync.token?'Saved (type to replace)':'github_pat_…'}">
 <div class="row"><button class="pri">Save and sync</button>${sync.token?'<button type="button" id="ytoff">Remove token</button>':''}<span class="small muted">Last sync: ${ago(sync.last)}</span></div></form>
 <form id="sf" class="card" style="margin-top:12px"><h2>Preferences</h2>${SET.map(([k,l,t])=>`<label for="s_${k}">${l}</label><input id="s_${k}" type="${t}"${t==='number'?' step="any" inputmode="decimal"':''} value="${esc(cfg()[k]??SETDEF[k]??'')}">`).join('')}<div class="row"><button class="pri">Save</button></div></form>
 <div class="card" style="margin-top:12px"><h2>Backup</h2><div class="row"><button id="exp">Export data</button><button id="imp">Import data</button></div><p class="small muted">Export copies everything as JSON. Import merges a JSON backup into this device.</p></div>`;
AFTER.settings=()=>{
 $('#syf').onsubmit=e=>{e.preventDefault();sync.owner=$('#y_owner').value.trim();sync.repo=$('#y_repo').value.trim();const t=$('#y_token').value.trim();if(t)sync.token=t;LS.set(SYNC_KEY,sync);render(true);doSync(true)};
 const off=$('#ytoff');if(off)off.onclick=()=>{sync.token='';LS.set(SYNC_KEY,sync);render(true);setStatus('Token removed from this device')};
 $('#sf').onsubmit=e=>{e.preventDefault();const o={...cfg()};delete o._u;for(const[k,,t]of SET){const v=$('#s_'+k).value.trim();o[k]=t==='number'?(v===''?null:+v):v}putConfig(o);setStatus('Saved')};
 $('#exp').onclick=()=>copy(JSON.stringify(state),'Backup copied: paste it somewhere safe');
 $('#imp').onclick=()=>{dialog(`<form id="impf"><h2>Import backup</h2><label for="impx">Paste the exported JSON</label><textarea id="impx"></textarea><div class="row"><button class="pri">Import</button><button type="button" data-close>Cancel</button></div></form>`);$('#impf').onsubmit=e=>{e.preventDefault();try{const j=JSON.parse($('#impx').value);if(!j.cols)throw 0;state=merge(state,j);saveState();closeDlg();COLS.concat('config').forEach(notify);queueSync();setStatus('Imported')}catch{setStatus('That is not a valid backup')}}};
};

// =============== Finish It workbook (questions paraphrased; one workbook per project)
const WB=[
 {n:'1 · Vision',when:'Big picture',parts:[
  ['What',[['s1_project','Your number-one project to finish'],['s1_onhold','Projects you are putting on hold for now'],['s1_feel','How you will feel when it is done'],['s1_great','What a great result looks like']]],
  ['Why',[['s1_day','Your perfect day'],['s1_dream','Your biggest dream for your life'],['s1_must','Why you absolutely have to finish this project']]],
  ['Who',[['s1_model','A role model'],['s1_respect','What you respect in them: attitudes, process, style'],['s1_hard','What they would do when things get hard'],['s1_connect','One way to learn more from them']]],
  ['How',[['s1_how','How you will make it: time and place, tools and tech, people and processes'],['s1_need','Things you still need to get'],['s1_env','Changes to your workspace so you stay focused'],['s1_change','Anything else that has to change']]],
  ['When',[['s1_besttime','The time of day you work best'],['s1_week','When in the week you will work on it'],['s1_milestones','The major milestones'],['s1_mtime','Rough date for the current milestone'],['s1_ptime','Rough date for the whole project']]]]},
 {n:'2 · Unblocking',when:'Today',parts:[
  ['What',[['s2_ideas','Clear your head: every project idea you have, and when (one per line)'],['s2_putoff','Everything, big or small, you have been putting off'],['s2_today','The one put-off thing you will finish today'],['s2_gaps','Skill or knowledge gaps that could stop this project'],['s2_learn','Training, practice or questions that would close them'],['s2_procr','What you usually do when you procrastinate'],['s2_effective','What you did the last time you were very effective'],['s2_mit','Your most important task right now'],['s2_next','The very next action for it'],['s2_next2','The action after that']]],
  ['Why',[['s2_failold','How you have defined failure for this project so far'],['s2_failnew','Your new definition of failure'],['s2_unsure','An upcoming task you are not sure how to do']]],
  ['Who',[['s2_tech','Someone you can ask for technical help'],['s2_bounce','Someone to bounce ideas off'],['s2_forums','Forums or groups for help and inspiration'],['s2_ask','What you will do today to ask for help']]],
  ['How',[['s2_distract','What you will do for the next 30 days to cut distractions'],['s2_flow','What got you into a state of flow before'],['s2_flowtoday','Something you can do today to get into flow']]],
  ['When',[['s2_promise','For 7 days, only promise what you are 100% sure you will do','yesno'],['s2_smart','A SMART goal: the specific action and when it will be done']]]]},
 {n:'3 · Momentum',when:'This week',parts:[
  ['What',[['s3_days','The single task to FINISH each working day, next 7 days (Day 1 … Day 7)'],['s3_stories','The same 7 days written as user stories']]],
  ['Why',[['s3_rewards','Rewards that would make you happy: today / this week / this year'],['s3_punish','Consequences you would hate: today / this week / this year']]],
  ['Who',[['s3_buddy','Who could be your accountability buddy'],['s3_freq','How often you will make commitments to each other'],['s3_conseq','The consequence attached to missing a commitment'],['s3_askby','When you will ask them']]],
  ['How',[['s3_inputs','Weekly inputs you commit to for the project (hours, sessions)'],['s3_otherinputs','Weekly inputs for the rest of your life'],['s3_envideas','Five ways to change your environment this week'],['s3_envtoday','The one change you will make today']]],
  ['When',[['s3_contacted','Contacted your buddy and made a commitment with a consequence?','yesno']]]]},
 {n:'4 · Habits',when:'Next 30 days',parts:[
  ['What',[['s4_mvp','The minimum viable version of the project (or its next big iteration)'],['s4_backlog','Where your prioritised backlog of user stories lives']]],
  ['Why',[['s4_milestone','The next milestone you could tie to an event'],['s4_event','What kind of event (jam, demo, playtest, stream, store page…)'],['s4_eventdate','The date for it'],['s4_commit','What you are committing to']]],
  ['Who',[['s4_shownow','What you could show people right now'],['s4_showweek','What you could show by the end of this week'],['s4_people','Who you will show it to this week']]],
  ['How',[['s4_interesting','What is interesting about the project'],['s4_objective','What you want from sharing it'],['s4_cut','A feature or piece of content you could cut and still have a great project'],['s4_decide','A choice between options you will have to make'],['s4_how','How you will decide']]],
  ['When',[['s4_reviewfreq','How often you will review the backlog or plan'],['s4_publicdate','When you will share it beyond close friends'],['s4_3actions','Three put-off things you will get done'],['s4_finish','Your target finish date'],['s4_hours','Hours per week you commit'],['s4_in30','Where the project will be in 30 days']]]]},
 {n:'5 · Results',when:'Next 90 days',parts:[
  ['What',[['s5_bad','Your life in 10 years if you keep not finishing things'],['s5_good','Your life in 10 years if you keep your word and finish what you start']]],
  ['Why',[['s5_whyme','Why not you: reasons you are capable of this'],['s5_whynow','Why not now: reasons this is a good time']]],
  ['Who',[['s5_like','Project tasks you like or are good at'],['s5_dislike','Project tasks you dislike or are bad at'],['s5_helper','Who could help with the second list'],['s5_action','What you will do about it']]],
  ['How',[['s5_sleep','Sleep: your commitment for the next 90 days'],['s5_exercise','Exercise: your commitment for the next 90 days'],['s5_food','Eating and drinking: your commitment for the next 90 days']]],
  ['When',[['s5_nextproj','The project you will most likely do after this one']]]]},
 {n:'6 · Ongoing',when:'Keep going',parts:[
  ['Notes',[['s6_notes','Reviews, updates and lessons (date each entry). Revisit the parts above when you feel stuck, and start a new workbook for each new project.']]]]}
];
const WBQ=WB.flatMap(s=>s.parts.flatMap(p=>p[1]));
let wbSel=LS.get('hq-wb-sel','');
const wbFilled=(w,qs)=>qs.filter(q=>String(w[q[0]]??'').trim()).length;
V.workbook=()=>{
 const books=[...D.workbook].sort((a,b)=>(a.created||0)-(b.created||0));
 let w=books.find(b=>b._id===wbSel)||books[0];
 if(!w)return `<h1>Finish It</h1><div class="card"><p>A six-part workbook for getting one project finished: big picture, unblocking, this week, the next 30 days, the next 90 days and keeping it going. Each part asks What, Why, Who, How and When.</p><button class="pri" id="wbNew">Start a workbook</button></div>`;
 wbSel=w._id;
 const total=WBQ.length,done=wbFilled(w,WBQ);
 return `<h1>Finish It</h1>
 <div class="row"><select id="wbPick" aria-label="Workbook" style="width:auto;flex:1">${books.map(b=>`<option value="${esc(b._id)}"${b._id===w._id?' selected':''}>${esc(b.name||'Untitled')}</option>`).join('')}</select><button id="wbNew">New</button><button id="wbRen">Rename</button><button id="wbDel">Delete</button></div>
 <div class="card"><div class="row" style="margin:0 0 8px"><b>${done} of ${total} answered</b><span class="small muted" style="margin-left:auto">Saves as you type</span></div><div class="bar"><i style="width:${done/total*100}%"></i></div></div>
 ${WB.map((sec,i)=>{const qs=sec.parts.flatMap(p=>p[1]);return `<details class="card" style="margin:10px 0" data-wbsec="${i}"${LS.get('hq-wb-open',[0]).includes(i)?' open':''}><summary><b>${esc(sec.n)}</b> <span class="small muted">${esc(sec.when)} · ${wbFilled(w,qs)}/${qs.length}</span></summary>
 ${sec.parts.map(([h,qs2])=>`<h3 style="margin:16px 0 4px">${esc(h)}</h3>${qs2.map(([k,l,t])=>t==='yesno'?`<label for="wb_${k}">${esc(l)}</label><select id="wb_${k}" data-wb="${k}" style="width:auto"><option value=""></option>${['Yes','No'].map(o=>`<option${w[k]===o?' selected':''}>${o}</option>`).join('')}</select>`:`<label for="wb_${k}">${esc(l)}</label><textarea id="wb_${k}" data-wb="${k}" rows="2" style="min-height:64px">${esc(w[k]||'')}</textarea>`).join('')}`).join('')}</details>`}).join('')}`;
};
let wbTimer=null;
function wbSave(){const w=D.workbook.find(b=>b._id===wbSel);if(!w)return;const o={...w};delete o._id;delete o._u;document.querySelectorAll('[data-wb]').forEach(el=>{o[el.dataset.wb]=el.value});put('workbook',wbSel,o)}
AFTER.workbook=()=>{
 const nw=$('#wbNew');if(nw)nw.onclick=()=>{const id=uid();const n=D.workbook.length?'Workbook '+(D.workbook.length+1):'My project';put('workbook',id,{name:n,created:Date.now()});wbSel=id;LS.set('hq-wb-sel',id);render(true)};
 const pk=$('#wbPick');if(pk)pk.onchange=()=>{wbSel=pk.value;LS.set('hq-wb-sel',wbSel);render(true)};
 const rn=$('#wbRen');if(rn)rn.onclick=()=>{const w=D.workbook.find(b=>b._id===wbSel);dialog(`<form id="wbRf"><h2>Rename workbook</h2><label for="wbRn">Project name</label><input id="wbRn" value="${esc(w.name||'')}"><div class="row"><button class="pri">Save</button><button type="button" data-close>Cancel</button></div></form>`);$('#wbRf').onsubmit=e=>{e.preventDefault();const o={...w};delete o._id;delete o._u;o.name=$('#wbRn').value.trim()||'Untitled';put('workbook',wbSel,o);closeDlg()}};
 const dl=$('#wbDel');if(dl)dl.onclick=()=>{if(dl.dataset.sure){del('workbook',wbSel);wbSel='';LS.set('hq-wb-sel','');}else{dl.dataset.sure=1;dl.textContent='Tap again to delete'}};
 document.querySelectorAll('[data-wb]').forEach(el=>{const ev=el.tagName==='SELECT'?'change':'input';el.addEventListener(ev,()=>{clearTimeout(wbTimer);wbTimer=setTimeout(wbSave,700)});el.addEventListener('blur',()=>{clearTimeout(wbTimer);wbSave()})});
 document.querySelectorAll('[data-wbsec]').forEach(d=>d.addEventListener('toggle',()=>{const open=[...document.querySelectorAll('[data-wbsec]')].filter(x=>x.open).map(x=>+x.dataset.wbsec);LS.set('hq-wb-open',open)}));
};

// =============== Roadmap (milestones paraphrased from a three-stage indie roadmap)
// task: [id, due position in the stage's base units, track, text, flag]  flag: lock | cf (crowdfunding only) | nocf (without crowdfunding only)
const RM={
 1:{name:'Game 1: learning release',base:5,unit:'week',weeks:5,cap:13,capMsg:'The course says not to spend more than 3 months on game 1.',t:[
  ['g1a',1,'dev','Set up your tools and do any tutorials you need'],
  ['g1b',1,'dev','Core design: pick the player experience (the feeling) and one core mechanic with a small twist','lock'],
  ['g1c',2,'dev','Prototype the mechanic quickly (hours, not a week) and iterate until it is fun'],
  ['g1d',2,'mkt','Playtest the mechanic with 1–3 friends who play this kind of game'],
  ['g1e',3,'dev','Content: enough variety, using free or placeholder assets'],
  ['g1f',3,'dev','A full loop: start, play, game over or win'],
  ['g1g',4,'dev','Bugs and polish (hit feedback, effects, sound)'],
  ['g1h',4,'mkt','Second playtest round'],
  ['g1i',5,'mkt','Release it publicly and get at least 10 people to play it'],
  ['g1j',5,'mkt','Write down the feedback and what you would do differently']]},
 2:{name:'Game 2: first earnings',base:12,unit:'week',weeks:12,cap:13,capMsg:'The course recommends 3 months or less for game 2.',t:[
  ['g2a',1,'dev','Lock genre, engine and language, and target platforms'],
  ['g2b',1,'dev','Write down the hook: what makes this game remarkable'],
  ['g2c',1,'dev','Decide how it earns money (price, ads, donations, in-app purchases)'],
  ['g2d',3,'dev','Start art concepting; talk to collaborators or outsourcers if you need them'],
  ['g2e',3,'dev','Prototype the core mechanic the cheap way (existing code, paper, editors)'],
  ['g2f',4,'mkt','Playtest the core with friends before locking it'],
  ['g2g',4,'dev','Lock the core mechanic','lock'],
  ['g2h',4,'dev','Map out the scope (minimum levels, enemies, abilities) in a small plan'],
  ['g2i',4,'dev','Lock the player experience; cut anything that does not serve it','lock'],
  ['g2j',5,'dev','Feature 2'],
  ['g2k',6,'dev','Feature 3 (skip it if feature 2 ran late)'],
  ['g2l',6,'dev','Content creation in earnest'],
  ['g2m',7,'mkt','Playtest with the target audience (forums, Reddit, social)'],
  ['g2n',7,'mkt','Start weekly public posts (e.g. Screenshot Saturday) and talk to players weekly'],
  ['g2o',8,'dev','Feature complete: no new features after this','lock'],
  ['g2p',9,'dev','Bug fixing, tuning and balancing'],
  ['g2q',10,'dev','Polish and audio in'],
  ['g2r',10,'mkt','Short pre-launch video ready'],
  ['g2s',10,'mkt','Send it to small and mid-size creators and press, about 2 weeks before launch'],
  ['g2t',11,'dev','Test upload or store submission (allow for review time, check servers)'],
  ['g2u',12,'mkt','Launch and tell everyone'],
  ['g2v',12,'dev','Post-launch fixes and support']]},
 3:{name:'Game 3: the big one',base:12,unit:'month',weeks:52,cap:52,capMsg:'The course recommends not going past a year.',t:[
  ['g3a',1,'dev','Lock genre, platform and tech'],
  ['g3b',1,'mkt','Concept test the pitch with friends; if it does not click, rethink and restart month 1','lock'],
  ['g3c',2,'dev','Prototype the core mechanic'],
  ['g3d',2,'mkt','Set up a private group with about 6 trusted testers for ongoing feedback'],
  ['g3e',2.5,'mkt','Short survey (3–4 questions) about games in your genre'],
  ['g3f',3,'dev','Supporting features in 2-week sprints (split any that would take longer)'],
  ['g3g',3,'dev','A goal or challenge in the build (it can be faked) so testers know what to do'],
  ['g3h',3,'dev','Art concepting starts'],
  ['g3i',4,'dev','A playable loop with a start, middle and end'],
  ['g3j',4,'dev','Indicative art in one area of the game'],
  ['g3k',4,'dev','Lock the player experience','lock'],
  ['g3l',4,'mkt','Start weekly public updates (e.g. Screenshot Saturday)'],
  ['g3m',4,'mkt','Press research: list at least 20 creators and sites that cover your genre'],
  ['g3n',5,'dev','One wow moment in the build'],
  ['g3o',5,'dev','Placeholder art throughout'],
  ['g3p',5,'mkt','Press connection: follow, comment, get on their radar (months 5–6)'],
  ['g3q',5,'mkt','Early gameplay video to share'],
  ['g3r',5,'mkt','Website and social pages ready to point people to'],
  ['g3s',6,'dev','More feature development'],
  ['g3t',6,'mkt','Playtests aimed at finding the talking points people love'],
  ['g3u',6,'mkt','Prepare the campaign material, set up the campaign page and test it','cf'],
  ['g3v',6,'mkt','Community growth becomes a standing job from here on'],
  ['g3w',7,'mkt','Run the crowdfunding campaign; keep posting and updating backers','cf'],
  ['g3w2',7,'mkt','Put a build in front of real players and collect their feedback','nocf'],
  ['g3x',8,'dev','Re-plan scope, time and team after the campaign','cf'],
  ['g3y',9,'dev','A fuller game: start to end, levels, tutorial, menus, win and lose'],
  ['g3z',9,'dev','Content production from here on (assets, enemies, effects, final UI)'],
  ['g3za',9,'mkt','Regular updates for backers','cf'],
  ['g3zb',10,'dev','Feature complete, no later than this','lock'],
  ['g3zc',11,'dev','Tune, polish, balance and fix bugs'],
  ['g3zd',11,'mkt','Soft launch or quiet release; aim for about 20 genuine reviews before the big launch'],
  ['g3ze',12,'mkt','Launch video ready'],
  ['g3zf',12,'mkt','Big launch: contact press again, push reviews and ratings'],
  ['g3zg',12,'dev','Post-launch fixes and updates']]}
};
const dParse=s=>{const[y,m,d]=String(s||today()).split('-').map(Number);return new Date(y,m-1,d||1)};
const dFmt=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const dNice=s=>dParse(s).toLocaleDateString(undefined,{day:'numeric',month:'short'});
const weekKey=d=>{const x=new Date(d);x.setHours(0,0,0,0);x.setDate(x.getDate()-((x.getDay()+6)%7));return dFmt(x)};
function rmTasks(r){
 const tp=RM[r.stage]||RM[1],len=Math.max(1,num(r.weeks)||tp.weeks)*7,st=dParse(r.start);
 return tp.t.filter(t=>!(t[4]==='cf'&&!r.crowdfund)&&!(t[4]==='nocf'&&r.crowdfund)).map(([id,pos,track,text,flag])=>{
  const due=new Date(st);due.setDate(due.getDate()+Math.round(pos/tp.base*len)-1);
  return {id,track,text,lock:flag==='lock',due:dFmt(due),done:!!(r.done||{})[id]}});
}
function rmSummary(r){
 const ts=rmTasks(r),t=today(),open=ts.filter(x=>!x.done);
 return {ts,open,overdue:open.filter(x=>x.due<t),next:open.sort((a,b)=>a.due.localeCompare(b.due))[0],nextLock:open.filter(x=>x.lock).sort((a,b)=>a.due.localeCompare(b.due))[0]};
}
function rmStreak(r){let n=0;const d=new Date();if(!(r.posted||{})[weekKey(d)])d.setDate(d.getDate()-7);while((r.posted||{})[weekKey(d)]){n++;d.setDate(d.getDate()-7)}return n}
let rmSel=LS.get('hq-rm-sel','');
const rmCur=()=>D.roadmaps.find(r=>r._id===rmSel)||[...D.roadmaps].sort((a,b)=>(a.created||0)-(b.created||0))[0];
function rmTaskRow(x,t){
 const late=!x.done&&x.due<t,soon=!x.done&&!late&&daysAgo(x.due)>-7;
 return `<label class="rmt${x.done?' done':''}"><input type="checkbox" data-rmtask="${x.id}"${x.done?' checked':''}><span>${esc(x.text)}<br><span class="small muted">${dNice(x.due)}${x.lock?' · <b>lock date</b>':''}${late?' · <span class="late">overdue</span>':soon?' · this week':''}</span></span></label>`;
}
function V_rmSchedule(){
 const books=[...D.roadmaps].sort((a,b)=>(a.created||0)-(b.created||0)),r=rmCur();
 if(!r)return `<div class="card"><p>A release schedule for one game. Pick the stage (Game 1, 2 or 3), the start date and how many weeks you can give it, and the milestones are spread across that time as two checklists: Development, and Marketing & community.</p><button class="pri" id="rmNew">New roadmap</button></div>`;
 rmSel=r._id;
 const tp=RM[r.stage]||RM[1],{ts,overdue,next,nextLock}=rmSummary(r),t=today(),wk=Math.max(1,num(r.weeks)||tp.weeks);
 const elapsed=Math.floor(daysAgo(r.start)/7)+1,doneN=ts.filter(x=>x.done).length;
 const tw=weekKey(new Date()),posted=!!(r.posted||{})[tw];
 const target=r.crowdfund&&num(r.goal)?Math.ceil(num(r.goal)/20000*1000):0;
 return `<div class="row"><select id="rmPick" aria-label="Roadmap" style="width:auto;flex:1">${books.map(b=>`<option value="${esc(b._id)}"${b._id===r._id?' selected':''}>${esc(b.name||'Untitled')}</option>`).join('')}</select><button id="rmNew">New</button><button id="rmEdit">Edit</button><button id="rmDel">Delete</button></div>
 ${wk>tp.cap?`<div class="card warnc">${esc(tp.capMsg)} This one is set to ${wk} weeks.</div>`:''}
 <div class="hero">
  <div class="card"><div class="muted small">${esc(tp.name)}${r.stage==3?(r.crowdfund?' · with crowdfunding':' · no crowdfunding'):''}</div><div class="big">${daysAgo(r.start)<0?'Starts '+dNice(r.start):'Week '+Math.min(elapsed,wk)+' / '+wk}</div><div class="small muted">${doneN} of ${ts.length} milestones done</div><div class="bar" style="margin-top:8px"><i style="width:${doneN/ts.length*100}%"></i></div></div>
  <div class="card"><div class="muted small">Overdue</div><div class="big"${overdue.length?' style="color:var(--brick)"':''}>${overdue.length}</div><div class="small muted">${next?'Next: '+esc(next.text.split(/[:(;]/)[0])+' · '+dNice(next.due):'All done'}</div></div>
  <div class="card"><div class="muted small">Next lock date</div><div style="font-size:20px;font-weight:700;margin:4px 0">${nextLock?dNice(nextLock.due):'none left'}</div><div class="small muted">${nextLock?esc(nextLock.text.split(/[:;(]/)[0]):''}</div></div>
  <div class="card"><div class="muted small">Weekly post (week of ${dNice(tw)})</div><label style="margin:8px 0;color:inherit;font-size:16px"><input type="checkbox" id="rmPost" style="width:auto;min-height:0"${posted?' checked':''}> Posted this week</label><div class="small muted">Streak: ${rmStreak(r)} week${rmStreak(r)===1?'':'s'}</div></div>
  ${target?`<div class="card"><div class="muted small">Community target before the campaign</div><div class="big">${commTotal().toLocaleString()} / ${target.toLocaleString()}</div><div class="small muted">about 1,000 engaged people per 20,000 raised</div></div>`:''}
 </div>
 <div class="row"><label style="margin:0;color:inherit"><input type="checkbox" id="rmHide" style="width:auto;min-height:0"${LS.get('hq-rm-hide',false)?' checked':''}> Hide done milestones</label></div>
 <div class="grid2">${[['dev','Development'],['mkt','Marketing & community']].map(([k,l])=>{const xs=ts.filter(x=>x.track===k&&!(x.done&&LS.get('hq-rm-hide',false)));return `<div class="card"><h3>${l}</h3>${xs.length?xs.map(x=>rmTaskRow(x,t)).join(''):'<div class="muted">All done.</div>'}</div>`}).join('')}</div>`;
}
function commLatest(){const m={};for(const r of D.community)if(r.platform&&(!m[r.platform]||(r.date||'')>(m[r.platform].date||'')))m[r.platform]=r;return m}
function commTotal(){return Object.values(commLatest()).reduce((s,r)=>s+num(r.count),0)}
function commSeries(){const rows=[...D.community].filter(r=>r.date&&r.platform).sort((a,b)=>a.date.localeCompare(b.date)),cur={},out=[];for(const r of rows){cur[r.platform]=num(r.count);const tot=Object.values(cur).reduce((s,v)=>s+v,0);if(out.length&&out[out.length-1][0]===r.date)out[out.length-1][1]=tot;else out.push([r.date,tot])}return out}
V.roadmap=()=>{
 const t=sub.roadmap||'schedule',tabs=[['schedule','Schedule'],['press','Press list'],['playtests','Playtests'],['community','Community']].map(([k,l])=>`<button class="chip${k===t?' on':''}" data-sub="roadmap:${k}">${l}</button>`).join('');
 let body='';
 if(t==='schedule')body=V_rmSchedule();
 else if(t==='press'){const p=D.press,act=p.filter(x=>!['Not interested'].includes(x.status)),due=p.filter(x=>x.next&&x.next<=today()&&!['Covered','Not interested'].includes(x.status));
  body=`<div class="hero"><div class="card"><div class="muted small">Creators on the list</div><div class="big">${act.length} / 20</div><div class="small muted">aim for at least 20 who cover your genre</div></div><div class="card"><div class="muted small">Follow-ups due</div><div class="big"${due.length?' style="color:var(--brick)"':''}>${due.length}</div><div class="small muted">${due.slice(0,3).map(x=>esc(x.name)).join(', ')}</div></div><div class="card"><div class="muted small">Replied or covered</div><div class="big">${p.filter(x=>['Replied','Covered'].includes(x.status)).length}</div></div></div>${tableView('press')}`}
 else if(t==='playtests'){const last=[...D.playtests].sort(S.playtests.sort)[0],d=last?Math.floor(daysAgo(last.date)):null;
  body=`${d!==null&&d>21?`<div class="card warnc">No playtest for ${d} days. The course stresses getting outside players on the game early and often.</div>`:''}<div class="hero"><div class="card"><div class="muted small">Last playtest</div><div class="big">${d===null?'none':d===0?'today':d+' d ago'}</div></div><div class="card"><div class="muted small">Sessions, last 30 days</div><div class="big">${D.playtests.filter(x=>daysAgo(x.date)<30).length}</div></div><div class="card"><div class="muted small">With target audience or public</div><div class="big">${D.playtests.filter(x=>['Target audience','Public'].includes(x.kind)).length}</div></div></div>${tableView('playtests')}`}
 else{const lat=commLatest(),ser=commSeries();
  body=`<div class="hero"><div class="card"><div class="muted small">Total right now (latest count per place)</div><div class="big">${commTotal().toLocaleString()}</div></div>${Object.values(lat).sort((a,b)=>num(b.count)-num(a.count)).slice(0,3).map(r=>`<div class="card"><div class="muted small">${esc(r.platform)}</div><div class="big">${num(r.count).toLocaleString()}</div><div class="small muted">as of ${esc(r.date)}</div></div>`).join('')}</div>
  ${ser.length>1?'<div class="card"><h3>Total over time</h3><svg class="chart" id="cch" role="img" aria-label="Community total over time"></svg></div>':''}<p class="small muted">Add a row whenever you check a number. The total adds up the latest count from each place.</p>${tableView('community')}`}
 return `<h1>Roadmap</h1><div class="row">${tabs}</div>${body}`;
};
function rmForm(id){
 const r=id?D.roadmaps.find(x=>x._id===id):{name:'',stage:1,start:today(),weeks:5,crowdfund:false,goal:''};
 dialog(`<form id="rmf"><h2>${id?'Edit roadmap':'New roadmap'}</h2>
 <label for="rmN">Game name (a working title is fine)</label><input id="rmN" value="${esc(r.name)}" required>
 <label for="rmS">Stage</label><select id="rmS">${[1,2,3].map(n=>`<option value="${n}"${+r.stage===n?' selected':''}>${esc(RM[n].name)}</option>`).join('')}</select>
 <label for="rmD">Start date</label><input id="rmD" type="date" value="${esc(r.start)}">
 <label for="rmW">Length in weeks</label><input id="rmW" type="number" min="1" step="1" inputmode="numeric" value="${esc(r.weeks)}"><div class="small muted" id="rmWh"></div>
 <div id="rmCf"><label><input type="checkbox" id="rmC" style="width:auto;min-height:0"${r.crowdfund?' checked':''}> Plan a crowdfunding campaign (month 7 of the schedule)</label><div id="rmGw"><label for="rmG">Funding goal</label><input id="rmG" type="number" min="0" step="any" inputmode="decimal" value="${esc(r.goal||'')}"></div></div>
 <div class="row" style="margin-top:16px"><button class="pri">Save</button><button type="button" data-close>Cancel</button></div></form>`);
 const upd=e=>{const st=+$('#rmS').value;if(e&&e.target.id==='rmS')$('#rmW').value=RM[st].weeks;$('#rmCf').hidden=st!==3;$('#rmGw').hidden=!$('#rmC').checked;$('#rmWh').textContent=st===1?'Course pace: about 5 weeks, 3 months (13 weeks) at most.':st===2?'Course pace: about 12 weeks.':'Course pace: up to a year (52 weeks). Milestones are spread evenly over what you set.'};
 $('#rmS').onchange=upd;$('#rmC').onchange=upd;upd();
 $('#rmf').onsubmit=e=>{e.preventDefault();const st=+$('#rmS').value,o={...(id?r:{}),name:$('#rmN').value.trim()||'Untitled',stage:st,start:$('#rmD').value||today(),weeks:Math.max(1,parseInt($('#rmW').value)||RM[st].weeks),crowdfund:st===3&&$('#rmC').checked,goal:$('#rmG').value===''?'':+$('#rmG').value,done:r.done||{},posted:r.posted||{},created:r.created||Date.now()};delete o._id;delete o._u;
  const nid=id||uid();put('roadmaps',nid,o);rmSel=nid;LS.set('hq-rm-sel',nid);closeDlg()};
}
function rmSave(patch){const r=rmCur();if(!r)return;const{_id,_u,...b}=r;put('roadmaps',_id,{...b,...patch})}
let rro=null;
AFTER.roadmap=()=>{
 const n=$('#rmNew');if(n)n.onclick=()=>rmForm();
 const e=$('#rmEdit');if(e)e.onclick=()=>rmForm(rmSel);
 const pk=$('#rmPick');if(pk)pk.onchange=()=>{rmSel=pk.value;LS.set('hq-rm-sel',rmSel);render(true)};
 const dl=$('#rmDel');if(dl)dl.onclick=()=>{if(dl.dataset.sure){del('roadmaps',rmSel);rmSel='';LS.set('hq-rm-sel','')}else{dl.dataset.sure=1;dl.textContent='Tap again to delete'}};
 document.querySelectorAll('[data-rmtask]').forEach(c=>c.onchange=()=>{const r=rmCur();rmSave({done:{...(r.done||{}),[c.dataset.rmtask]:c.checked}})});
 const ps=$('#rmPost');if(ps)ps.onchange=()=>{const r=rmCur(),p={...(r.posted||{})};if(ps.checked)p[weekKey(new Date())]=true;else delete p[weekKey(new Date())];rmSave({posted:p})};
 const hd=$('#rmHide');if(hd)hd.onchange=()=>{LS.set('hq-rm-hide',hd.checked);render(true)};
 const svg=$('#cch');if(rro)rro.disconnect();if(svg){rro=new ResizeObserver(()=>drawLine(svg,commSeries(),'people'));rro.observe(svg)}
};
function drawLine(svg,pts,unit){
 const W=svg.clientWidth,H=220,P={l:52,r:12,t:14,b:28};if(!W||!pts.length)return;
 const ink=getComputedStyle(document.body).color,acc=getComputedStyle(document.documentElement).getPropertyValue('--brick').trim()||'#c8371e';
 const max=Math.max(1,...pts.map(p=>p[1]))*1.1,x=i=>P.l+(pts.length<2?0.5:i/(pts.length-1))*(W-P.l-P.r),y=v=>H-P.b-v/max*(H-P.t-P.b);
 const grid=[0,.5,1].map(f=>{const v=max*f;return `<line x1="${P.l}" x2="${W-P.r}" y1="${y(v)}" y2="${y(v)}" stroke="${ink}" stroke-opacity=".12"/><text x="${P.l-6}" y="${y(v)+4}" text-anchor="end" font-size="12" fill="${ink}" fill-opacity=".6">${Math.round(v).toLocaleString()}</text>`}).join('');
 const marks=`<polyline fill="none" stroke="${acc}" stroke-width="2" points="${pts.map((p,i)=>x(i)+','+y(p[1])).join(' ')}"/>`+pts.map((p,i)=>`<circle cx="${x(i)}" cy="${y(p[1])}" r="5" fill="${acc}"><title>${esc(p[0])}: ${p[1].toLocaleString()} ${unit}</title></circle>`).join('');
 const lab=`<text x="${P.l}" y="${H-8}" font-size="12" fill="${ink}" fill-opacity=".6">${esc(pts[0][0])}</text><text x="${W-P.r}" y="${H-8}" text-anchor="end" font-size="12" fill="${ink}" fill-opacity=".6">${esc(pts[pts.length-1][0])}</text>`;
 svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.innerHTML=grid+marks+lab;
}

// =============== Shortcuts
const SC_PROGS=Object.entries(typeof SC_DATA==='object'?SC_DATA:{}).map(([k,v])=>({k,...v}));
const scMac=(prog,w,m)=>m||(prog.mac==='same'?w:String(w).replace(/\bCtrl\b/g,'Cmd').replace(/\bAlt\b/g,'Opt').replace(/\bBackspace\b/g,'Delete'));
const scSlug=v=>String(v).toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,60);
let SC_ROWS=null;
function scBuiltin(){if(SC_ROWS)return SC_ROWS;SC_ROWS=[];for(const p of SC_PROGS)for(const line of p.rows.split('\n')){if(!line.trim())continue;const[g,a,w,m]=line.split('|');SC_ROWS.push({id:p.k+'-'+scSlug(g+'-'+a),prog:p.k,progName:p.name,group:g,action:a,win:w,mac:scMac(p,w,m)})}return SC_ROWS}
const scProgKey=name=>(SC_PROGS.find(p=>p.name===name)||{}).k||'other';
let scSearch='';
const kbd=k=>esc(k).split(' / ').map(part=>part.split(/\+(?=.)/).map(x=>`<kbd>${x}</kbd>`).join('+')).join(' <span class="muted">/</span> ');
V.shortcuts=()=>{
 const sel=LS.get('hq-sc-prog','blender'),os=LS.get('hq-sc-os',/Mac|iPad|iPhone/.test(navigator.userAgent)?'mac':'win'),favOnly=LS.get('hq-sc-fav',false);
 const favs=new Set(D.scfav.filter(f=>f.fav).map(f=>f._id));
 const mine=D.shortcuts.map(r=>({id:'u-'+r._id,uid:r._id,prog:scProgKey(r.program),progName:r.program||'Other',group:r.group||'My keys',action:r.action||'',win:r.win||'',mac:r.mac||scMac({},r.win||''),notes:r.notes,yours:true}));
 const q=scSearch.trim().toLowerCase();
 let rows=[...mine,...scBuiltin()].filter(r=>(q?true:(sel==='all'||r.prog===sel))&&(!favOnly||favs.has(r.id)));
 if(q)rows=rows.filter(r=>(r.action+' '+r.group+' '+r.progName+' '+r.win+' '+r.mac+' '+(r.notes||'')).toLowerCase().includes(q)&&(sel==='all'||r.prog===sel));
 const prog=SC_PROGS.find(p=>p.k===sel);
 const fav=rows.filter(r=>favs.has(r.id)),rest=rows.filter(r=>!favs.has(r.id));
 const groups={};for(const r of rest){const g=(sel==='all'||q?r.progName+' · ':'')+r.group;(groups[g]=groups[g]||[]).push(r)}
 const row=r=>`<tr${r.yours?` data-edit="shortcuts" data-id="${esc(r.uid)}"`:''}><td>${esc(r.action)}${r.yours?' <span class="tag">yours</span>':''}${r.notes?`<div class="small muted">${esc(r.notes)}</div>`:''}</td><td class="sck">${kbd(os==='mac'?r.mac:r.win)}</td><td class="scs"><button class="star${favs.has(r.id)?' on':''}" data-scfav="${esc(r.id)}" aria-label="${favs.has(r.id)?'Unstar':'Star'} ${esc(r.action)}" aria-pressed="${favs.has(r.id)}">${favs.has(r.id)?'★':'☆'}</button></td></tr>`;
 const table=(title,list)=>`<div class="card scg"><h3>${esc(title)}</h3><table><tbody>${list.map(row).join('')}</tbody></table></div>`;
 return `<h1>Shortcuts</h1>
 <div class="row">${[['all','All'],...SC_PROGS.map(p=>[p.k,p.name])].map(([k,l])=>`<button class="chip${k===sel?' on':''}" data-scprog="${k}">${esc(l)}</button>`).join('')}</div>
 <div class="row"><input id="scq" type="search" placeholder="Search by action or key, e.g. extrude or Ctrl+K" value="${esc(scSearch)}" style="flex:1;min-width:200px" aria-label="Search shortcuts">
 <button class="chip${os==='win'?' on':''}" data-scos="win">Windows</button><button class="chip${os==='mac'?' on':''}" data-scos="mac">macOS</button>
 <label style="margin:0;color:inherit"><input type="checkbox" id="scfo" style="width:auto;min-height:0"${favOnly?' checked':''}> Starred only</label><button class="pri" data-add="shortcuts">Add your own</button></div>
 ${prog&&!q?`<p class="small muted">Defaults for current versions; they can change between releases. <a href="${esc(prog.url)}" target="_blank" rel="noopener">Official ${esc(prog.name)} reference</a>.${os==='mac'&&prog.macNote?' '+esc(prog.macNote):''}</p>`:''}
 ${fav.length?table('★ Starred',fav):''}
 ${Object.entries(groups).map(([g,l])=>table(g,l)).join('')}
 ${rows.length?'':`<div class="card muted">${q?'No shortcut matches that search.':favOnly?'No starred shortcuts here yet. Tap ☆ next to one to star it.':'Nothing here yet.'}</div>`}`;
};
AFTER.shortcuts=()=>{
 const i=$('#scq');if(i)i.oninput=()=>{scSearch=i.value;const k=i.selectionStart;render(true);const n=$('#scq');n.focus();n.setSelectionRange(k,k)};
 document.querySelectorAll('[data-scprog]').forEach(b=>b.onclick=()=>{LS.set('hq-sc-prog',b.dataset.scprog);render(true)});
 document.querySelectorAll('[data-scos]').forEach(b=>b.onclick=()=>{LS.set('hq-sc-os',b.dataset.scos);render(true)});
 const fo=$('#scfo');if(fo)fo.onchange=()=>{LS.set('hq-sc-fav',fo.checked);render(true)};
 document.querySelectorAll('[data-scfav]').forEach(b=>b.onclick=e=>{e.stopPropagation();const id=b.dataset.scfav,on=D.scfav.some(f=>f._id===id&&f.fav);if(on)del('scfav',id);else put('scfav',id,{fav:true})});
};

V.help=()=>`<h1>Help</h1>${HELP.map(([h,t])=>`<div class="card" style="margin:8px 0"><h3>${esc(h)}</h3><div>${esc(t)}</div></div>`).join('')}`;

// =============== events
document.addEventListener('click',e=>{
 const t=e.target.closest('[data-add],[data-edit],[data-sub],[data-close],[data-delidea],[data-editproj]');if(!t)return;
 if(t.dataset.add)openForm(t.dataset.add);
 else if(t.dataset.edit)openForm(t.dataset.edit,t.dataset.id);
 else if(t.dataset.sub){const[a,b]=t.dataset.sub.split(':');sub[a]=b;LS.set('hq-sub',sub);search='';render(true)}
 else if('close' in t.dataset){e.preventDefault();closeDlg()}
 else if(t.dataset.delidea)del('ideas',t.dataset.delidea);
 else if(t.dataset.editproj)editProject(t.dataset.editproj);
});
document.addEventListener('change',e=>{const s=e.target.closest('[data-status]');if(!s)return;const c=D.courses.find(x=>x._id===s.dataset.status);if(!c)return;const{_id,_u,...body}=c;put('courses',_id,{...body,status:s.value})});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&Date.now()-sync.last>60000)doSync()});
setInterval(()=>{if(document.visibilityState==='visible')doSync()},5*60000);

// =============== boot
render(true);setStatus();
if(sync.token)doSync();
if('serviceWorker' in navigator&&location.protocol==='https:'&&!window.Capacitor)navigator.serviceWorker.register('sw.js').catch(()=>{});
}
