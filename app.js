'use strict';
// Dependency-free UI. Each event owns its questions, invitations, check-in rounds,
// media and agenda. A round's checkIns maps employee IDs to arrival timestamps.
const $ = (s, root=document) => root.querySelector(s);
const app = $('#app'), dialog = $('#dialog'), form = $('#modal-form');
const KEY = 'company-events-demo-v1';
let seed, db, route='manage', role='admin', employeeId='EMP005', eventId=null, tab='Information', filter='All', search='', roundId=null, employeeSearch='', photoFilter='all', photoMode='tagged', viewerIndex=0, modalSubmit=null, toastTimer;
let checkinFilter='All',rosterPage=0;
const rosterSize=20;
let eventYear='', peopleFilter=new Set(), galleryFilter=new Set();
const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = p => p+'-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7);
const emp = id => db.employees.find(x=>x.id===id);
const event = () => db.events.find(e=>e.id===eventId);
const invitation = e => e.participants.find(p=>p.employeeId===employeeId);
const accepted = e=>e.participants.filter(p=>p.rsvp==='Accepted');
const attended = e=>new Set(e.rounds.flatMap(r=>Object.keys(r.checkIns)));
const hasAttended=(e,id)=>attended(e).has(id);
const isAdmin=()=>role==='admin';
const adminDetail=()=>route==='detail'&&isAdmin()&&detailFrom==='manage';
let detailFrom='events',albumId='';
const canSeeEvent=e=>isAdmin()||(!['Draft','Cancelled'].includes(e.status)&&(e.access!=='private'||!!invitation(e)));
const accessLabel=e=>e.access==='private'?'Private':'Public';
let lastEmployee='EMP001';
const guestRows=(e,p)=>(e.guests||[]).filter(g=>g.employeeId===p.employeeId);
const defaultGuestLimit=2;
function minimumGuestLimit(e){
 const counts=new Map();
 for(const g of e?.guests||[])counts.set(g.employeeId,(counts.get(g.employeeId)||0)+1);
 return Math.max(1,...counts.values());
}
function addGuestButton(e,count,variant=''){
 const full=count>=e.guestLimit;
 return btn(full?'Guest limit reached':'+ Add guest','add-guest',variant,disabled(full));
}
const guestList=rows=>'<ol class="guest-list">'+rows.map(g=>'<li>'+esc(g.fullName)+'</li>').join('')+'</ol>';
const isCompleted=e=>e.status==='Completed';
const fmtDate=e=>e.date+(e.endDate&&e.endDate!==e.date?' '+e.start+' to '+e.endDate+' '+e.end:e.start?', '+e.start+(e.end?' to '+e.end:''):e.end?', '+e.end:'');
const status = s=>'<span class="status '+esc(s.toLowerCase().replace(/\s+/g,'-'))+'">'+esc(s)+'</span>';
const disabled = v=>v?' disabled':'';
const btn=(label,action,variant='',attrs='')=>'<button type="button" class="btn '+variant+'" data-action="'+action+'" '+attrs+'>'+esc(label)+'</button>';
const link=(label,action,attrs='')=>'<button type="button" class="link" data-action="'+action+'" '+attrs+'>'+esc(label)+'</button>';
const empty=(msg,sub='')=>'<div class="empty">'+esc(msg)+(sub?'<small>'+esc(sub)+'</small>':'')+'</div>';
const sel=(v,x)=>v===x?' selected':'';
const checked=v=>v?' checked':'';
const opt=(v,l=v,chosen='')=>'<option value="'+esc(v)+'"'+sel(v,chosen)+'>'+esc(l)+'</option>';
const cellEmpty=(n,msg='No data')=>'<tr><td class="center muted" colspan="'+n+'">'+esc(msg)+'</td></tr>';
const table=(heads,body)=>'<div class="table-wrap"><table><thead><tr>'+heads.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div>';
const input=(name,value='',type='text',attrs='')=>'<input id="f-'+name+'" name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+attrs+'>';
const field=(label,name,control,required=false)=>'<div class="field"><label class="'+(required?'required':'')+'" for="f-'+name+'">'+esc(label)+'</label>'+control+'</div>';
const fInput=(label,name,value='',type='text',required=false,attrs='')=>field(label,name,input(name,value,type,(required?'required ':'')+attrs),required);
const textarea=(name,value='')=>'<textarea id="f-'+name+'" name="'+name+'">'+esc(value)+'</textarea>';
const fSelect=(label,name,options,value,required=false)=>field(label,name,'<select id="f-'+name+'" name="'+name+'" '+(required?'required':'')+'>'+options.map(o=>Array.isArray(o)?opt(o[0],o[1],value):opt(o,o,value)).join('')+'</select>',required);
function notify(msg){const t=$('#toast');t.textContent=msg;t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,3400)}
function save(){try{localStorage.setItem(KEY,JSON.stringify(db));return true}catch{notify('Changes kept for this session. Browser storage is full or unavailable.');return false}}
function commit(msg){render();if(save()&&msg)notify(msg)}
function go(r,keepFilters=false){
 if(!keepFilters){filter='All';search='';eventYear='';peopleFilter.clear();photoFilter='all'}
 route=isAdmin()?'manage':r==='manage'?'events':r;eventId=null;employeeSearch='';roundId=null;render()
}
function openEvent(id,from=route){const target=db.events.find(x=>x.id===id);if(!target||!canSeeEvent(target))return;albumId='';checkinFilter='All';rosterPage=0;eventId=id;route='detail';detailFrom=from==='manage'?'manage':from==='invitations'?'invitations':'events';tab='Information';roundId=null;employeeSearch='';galleryFilter=new Set(peopleFilter);render()}
function header(title,actions='',back=false){return '<div class="page-header"><div>'+(back?link('‹','back','aria-label="Back"'):'')+'</div><h1>'+esc(title)+'</h1><div class="header-actions">'+actions+'</div></div>'}
function renderNav(){
 const items=isAdmin()?[['manage','⚙','Manage Events']]:[['events','▣','Events'],['invitations','✉','My Invitations'],['photos','▧','My Photos']];
 $('#role').options[0].textContent='Admin (005)';
 $('#notifications').hidden=isAdmin();
 $('#nav').innerHTML=items.map(([r,i,l])=>'<button data-action="nav" data-value="'+r+'" class="'+((route===r||(route==='detail'&&detailFrom===r))?'active':'')+'"><span class="nav-icon">'+i+'</span>'+l+'</button>').join('');
 $('#role').value=role;$('#employee-wrap').hidden=isAdmin();$('#employee').innerHTML=db.employees.map(e=>opt(e.id,e.name,employeeId)).join('');
}
function render(){renderNav();if(route==='detail'&&event()){renderDetail(event());return}if(route==='photos'){renderPhotos();return}renderEvents()}
function eventStatus(e){if(route==='manage')return e.status;if(isCompleted(e))return 'Past event';const p=invitation(e);return !p?'Available':p.rsvp==='Accepted'?'Attending':p.rsvp}
const startYear=e=>e.date.slice(0,4);
const matchesYear=e=>!eventYear||startYear(e)===eventYear;
const matchesPeople=(m,ids)=>!ids.size||(m.type==='image'&&m.tags?.some(id=>ids.has(id)));
function yearSelect(events){
 const years=[...new Set(events.map(startYear))].sort().reverse();
 if(!years.includes(eventYear))eventYear='';
 return '<select id="event-year" aria-label="Filter by event year">'+opt('','All years',eventYear)+years.map(y=>opt(y,y,eventYear)).join('')+'</select>';
}
function peopleControls(ids){
 const names=[...ids].map(id=>emp(id)?.name||id);
 return btn('Tagged people'+(ids.size?' ('+ids.size+')':''),'filter-people',ids.size?'active-filter':'','aria-haspopup="dialog"')+
  (ids.size?'<span class="filter-names" title="'+esc(names.join(', '))+'">'+esc(names.slice(0,2).join(', '))+(ids.size>2?' +'+(ids.size-2):'')+'</span>'+link('Clear','clear-people','aria-label="Clear tagged people"'):'');
}
function availableEvents(){
 return db.events.filter(e=>route==='manage'||(e.status!=='Draft'&&e.status!=='Cancelled'&&canSeeEvent(e)&&(route!=='invitations'||invitation(e))));
}
function listItems(){
 let list=availableEvents().filter(matchesYear);
 if(peopleFilter.size)list=list.filter(e=>e.media.some(m=>canViewMedia(m)&&matchesPeople(m,peopleFilter)));
 if(filter==='Upcoming')list=list.filter(e=>!isCompleted(e)&&e.status!=='Cancelled');
 if(filter==='Past')list=list.filter(isCompleted);
 const s=search.toLowerCase();return list.filter(e=>(e.title+' '+e.venue).toLowerCase().includes(s));
}
function eventCards(){return listItems().map(e=>'<button class="event-card" data-action="open" data-id="'+esc(e.id)+'"><span class="venue">'+esc(e.venue)+(e.access==='private'?' · Private':'')+'</span><div class="title">'+esc(e.title)+'</div><div class="bottom"><span class="date">'+esc(fmtDate(e))+'</span>'+status(eventStatus(e))+'</div><span class="chevron">›</span></button>').join('')||empty('No events found')}
function renderEvents(){
 const title=route==='manage'?'Manage Events':route==='invitations'?'My Invitations':'Events';
 const periods=['All','Upcoming','Past'].map(f=>'<button data-action="filter" data-value="'+f+'" class="'+(filter===f?'active':'')+'" aria-pressed="'+(filter===f)+'">'+f+'</button>').join('');
 app.innerHTML=header(title,route==='manage'?btn('Create Event','create','primary'):'')+
  '<div class="content"><div class="search"><input id="event-search" aria-label="Search events" placeholder="Search events" value="'+esc(search)+'"></div>'+
  '<div class="row filter-bar"><div class="segmented">'+periods+'</div>'+yearSelect(availableEvents())+peopleControls(peopleFilter)+'</div>'+
  '<div class="event-list" id="event-list">'+eventCards()+'</div></div>';
}
function renderDetail(e){
 const p=invitation(e),admin=adminDetail();
 if(!admin&&e.status==='Published'&&p?.rsvp!=='Accepted'){renderInvitation(e,p);return}
 const tabs=admin?['Information','Questionnaire','Participants','Live Check-in','Gallery','Statistics']:['Information',...(p?.rsvp==='Accepted'&&e.questions.length?['Questionnaire']:[]),...(p?.rsvp==='Accepted'&&(e.allowGuests||guestRows(e,p).length)?['Guests']:[]),'Gallery'];
 if(!tabs.includes(tab))tab='Information';
 const actions=admin?link('Edit event','edit-event',disabled(e.status==='Cancelled'))+(e.status==='Draft'?link('Publish / Send invitations','publish'):''):'';
 const content=tab==='Information'?information(e,admin):tab==='Questionnaire'?questions(e,admin):tab==='Guests'?myGuests(e,p):tab==='Participants'?participants(e):tab==='Live Check-in'?checkin(e):tab==='Gallery'?gallery(e):statistics(e);
 app.innerHTML=header(e.title,actions,true)+'<div class="content detail"><div class="event-meta">'+status(admin?e.status:isCompleted(e)?'Past event':p?.rsvp==='Accepted'?'Attending':e.status)+' · '+accessLabel(e)+'<br>'+esc(fmtDate(e))+'<br>'+esc(e.venue)+'</div><div class="tabs" role="tablist">'+tabs.map(t=>'<button role="tab" aria-selected="'+(t===tab)+'" class="'+(t===tab?'active':'')+'" data-action="tab" data-value="'+esc(t)+'">'+esc(t)+'</button>').join('')+'</div><section class="tab-body">'+content+'</section></div>';
}
function renderInvitation(e,p){
 const title=p?.rsvp==='Declined'?'Invitation declined':p?'Awaiting your response':'You are not invited to this event';
 app.innerHTML=header(e.title,'',true)+'<div class="content"><div class="invite-block"><h2 class="invitation-title">Event invitation</h2>'+status(title)+ '<p class="muted">When: '+esc(fmtDate(e))+'<br>Venue: '+esc(e.venue)+'</p><p>'+esc(e.description)+'</p>'+(p?'<p>Please let us know whether you can attend.</p>'+btn('Accept invitation','accept','primary')+' '+btn('Decline invitation','decline','',disabled(p.rsvp==='Declined'))+(p.reason?'<p>Reason: '+esc(p.reason)+'</p>':''):'')+'</div></div>';
}
function information(e,admin){
 const agenda=Object.entries(Object.groupBy?Object.groupBy(e.agenda,a=>a.date):e.agenda.reduce((o,a)=>((o[a.date]??=[]).push(a),o),{})).map(([date,rows])=>'<div class="agenda-date">'+esc(new Date(date+'T12:00:00').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'}))+'</div>'+table(['Time','Activity',...(admin?['Action']:[])],rows.map(a=>'<tr><td>'+esc(a.time)+'</td><td>'+esc(a.activity)+'</td>'+(admin?'<td>'+link('Remove','remove-agenda','data-index="'+e.agenda.indexOf(a)+'"')+'</td>':'')+'</tr>').join(''))).join('');
 const p=invitation(e);
 const settings=admin?'<div class="event-policy"><strong>'+accessLabel(e)+'</strong><span>Invitation required</span>'+
  '<span>Guests · '+(e.allowGuests?'Max '+e.guestLimit+' per employee':'Off')+'</span>'+
  '<span>Uploads · '+(e.uploads==='admin'?'Admin only':approvalMode(e)==='direct'?'Publish immediately':'Admin approval')+'</span>'+
  '<span>Tagging · '+(e.tagging==='admin'?'Admin only':'Admin + attendees')+'</span>'+
  link('⚙ Settings','edit-settings',disabled(e.status==='Cancelled'))+'</div>':'';
 const guestAction=!admin&&e.allowGuests&&p?.rsvp==='Accepted'&&e.status==='Published'?'<div class="toolbar"><strong>Guests ('+guestRows(e,p).length+' / '+e.guestLimit+')</strong>'+addGuestButton(e,guestRows(e,p).length)+'</div>':'';
 return settings+guestAction+(admin?btn('Edit','edit-info'):'')+(!admin&&p?.rsvp==='Accepted'&&e.status==='Published'&&!hasAttended(e,employeeId)?' '+btn('Cancel attendance','decline'):'')+'<p>'+esc(e.description||'No description')+'</p><div class="toolbar"><h2>Agenda</h2>'+(admin?btn('+ Add agenda','add-agenda'):'')+'</div>'+(agenda||empty('No agenda yet'))+'<div class="section-label">Arrival instructions</div><div class="muted">'+esc(e.arrival||'—')+'</div><div class="section-label">Dress code</div><div class="muted">'+esc(e.dress||'—')+'</div><div class="section-label">Attachments</div>'+(admin?btn('Add attachments','attachments'):'')+'<div style="margin-top:10px">'+(e.attachments.length?table(['File','Action'],e.attachments.map((a,i)=>'<tr><td>'+esc(a.name)+'</td><td>'+btn('Download','download-attachment','','data-index="'+i+'"')+(admin?' '+link('Remove','remove-attachment','data-index="'+i+'"'):'')+'</td></tr>').join('')):empty('No attachments yet'))+'</div>';
}
const typeNames={text:'Text (open-ended)',single:'Radio button (choose one)',multiple:'Checkbox (choose multiple)',rating:'Rating (1 to 5)',date:'Date',number:'Number',tel:'Telephone',yesno:'Yes or no'};
function questions(e,admin){
 if(!admin){let p=invitation(e);return '<div class="toolbar"><h2>My answers</h2>'+(e.status==='Published'?btn('Answer questions','answer'):'')+'</div>'+(e.questions.map(q=>'<div class="q-card">'+esc(q.title)+'<p class="muted">'+esc(formatAnswer(p?.answers?.[q.id]))+'</p>'+'</div>').join('')||empty('No questions'))}
 return '<div class="row" style="margin-bottom:12px">'+btn('+ Add question','add-question')+(['Draft','Published'].includes(e.status)?btn('Copy from Past Event','copy-questions'):'')+btn('Results','results')+exportButton()+'</div>'+(e.questions.map(q=>'<div class="q-card"><div>'+esc(q.title)+'</div><p class="muted">'+esc(typeNames[q.type])+'</p><p class="subtle">'+(q.required?'Required':'Optional')+'</p>'+((q.start||q.end)?'<p class="subtle">'+esc((q.start||'Any time')+' – '+(q.end||'No deadline'))+'</p>':'')+((q.options||[]).length?'<div class="q-choices">'+q.options.map(o=>esc(o)).join('<br>')+'</div>':'')+'<div class="row">'+btn('Edit','edit-question','mini','data-id="'+q.id+'"'+disabled(questionLocked(e,q.id)))+btn('Delete','delete-question','mini','data-id="'+q.id+'"'+disabled(questionLocked(e,q.id)))+'</div></div>').join('')||empty('No questions yet'));
}
const exportButton=()=>btn('Export Excel','export-excel');
function participants(e){
 const showGuests=e.allowGuests||e.guests.length>0;
 const buttons=btn('Invite employees','invite','',disabled(!['Draft','Published'].includes(e.status)))+
  btn('Send reminder','remind','',disabled(e.status!=='Published'||!e.participants.some(p=>p.rsvp==='Pending')));
 const heads=['Employee','RSVP',...(showGuests?['Guests','Total']:[]),'Reason'];
 const rows=e.participants.map(p=>{
  const n=guestRows(e,p).length;
  const count=n?link(n+' · View guests','view-guests','data-id="'+esc(p.employeeId)+'"'):'0';
  const guests=p.rsvp==='Accepted'?'<td>'+count+'</td><td>'+(n+1)+'</td>':'<td>—</td><td>—</td>';
  return '<tr><td>'+esc(emp(p.employeeId)?.name||p.employeeId)+'</td><td>'+status(p.rsvp)+'</td>'+(showGuests?guests:'')+'<td>'+esc(p.reason||'')+'</td></tr>';
 }).join('');
 return '<div class="stack"><div class="row">'+buttons+exportButton()+'</div>'+table(heads,rows||cellEmpty(heads.length))+'</div>';
}
const guestGenders=['Female','Male','Other','Prefer not to say'];
function guestDetails(g){
 return '<div class="guest-details"><p>Age: '+esc(g.age??'—')+' · Gender: '+esc(g.gender||'—')+'</p><p>Notes: '+esc(g.notes||'—')+'</p></div>';
}
function guestFields(g){
 return fInput('Guest full name','guestName',g.fullName,'text',true,'maxlength="120"')+
  '<div class="field-inline">'+fInput('Age (years)','guestAge',g.age,'number',true,'min="0" step="1" inputmode="numeric"')+
  fSelect('Gender','guestGender',[['','Select gender'],...guestGenders],g.gender,true)+'</div>'+
  field('Notes (optional)','guestNotes',textarea('guestNotes',g.notes));
}
function viewGuests(e,id){
 const p=accepted(e).find(x=>x.employeeId===id);if(!p)return;
 const rows=guestRows(e,p);
 showModal('Registered guests','<strong>'+esc(emp(id)?.name||id)+'</strong>'+rows.map(g=>'<div class="q-card"><strong>'+esc(g.fullName)+'</strong>'+guestDetails(g)+'</div>').join('')+'<div class="notice">1 employee + '+rows.length+' guests = '+(1+rows.length)+' people</div>');
}

const canOperateRound=(e,r)=>adminDetail()&&e.status==='Published'&&!!r?.open;
const actualGuests=(e,p)=>guestRows(e,p).length===0?0:Number.isInteger(p.guestActualQty)?p.guestActualQty:null;
function attendanceTotals(e){
 const people=accepted(e),present=people.filter(p=>hasAttended(e,p.employeeId));
 const registered=people.reduce((n,p)=>n+guestRows(e,p).length,0);
 const unknown=present.some(p=>actualGuests(e,p)===null);
 const actual=present.reduce((n,p)=>n+(actualGuests(e,p)||0),0);
 return {employees:people.length,arrived:present.length,registered,actual:unknown?null:actual};
}
function attendanceSummary(e,totals=attendanceTotals(e)){
 const {employees,arrived,registered,actual}=totals,unknown=actual===null;
 const rows=[['Employees',employees,arrived],['Guests',registered,actual],['Total',employees+registered,unknown?null:arrived+actual]];
 const body=rows.map(([label,n,x])=>'<tr><td>'+label+'</td><td>'+n+'</td><td>'+(x??'—')+'</td><td>'+(x===null?'—':n-x)+'</td><td>'+(x===null||!n?'—':Math.round(x/n*100)+'%')+'</td></tr>').join('');
 return '<div class="attendance-summary"><h2>Event attendance <span class="muted">· All rounds</span></h2>'+table(['Group','Registered','Attended','Not arrived','Rate'],body)+
 '<p class="muted">Each employee and their guests count once per event.'+(unknown?' Some earlier check-ins have no guest count. Use Edit count to record it.':'')+'</p></div>';
}
function checkin(e){
 const rounds=[...e.rounds].sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));
 const r=rounds.find(x=>x.id===roundId)||rounds[0];roundId=r?.id||null;
 const editable=['Draft','Published'].includes(e.status),people=accepted(e);
 const done=r?people.filter(p=>r.checkIns[p.employeeId]).length:0;
 const pct=people.length?Math.round(done/people.length*100):0;
 const head='<div class="toolbar"><h2>Live Check-in</h2><div class="row">'+exportButton()+btn('+ Add round','add-round','',disabled(!editable))+'</div></div>';
 if(!r)return '<div class="checkin">'+head+empty('No check-in rounds yet','Choose + Add round to set the name, date and time.')+attendanceSummary(e)+'</div>';
 const selector='<div><div class="ci-label"><label for="round-select">Check-in round</label>'+link('Edit round','edit-round',disabled(!editable))+'</div><select id="round-select">'+rounds.map(x=>opt(x.id,x.name+' · '+x.date+' ('+x.start+' – '+x.end+')',r.id)).join('')+'</select></div>';
 const progress='<div class="ci-progress"><div class="ci-label"><span>'+done+' / '+people.length+' employees checked in</span><b>'+pct+'%</b></div><progress max="'+(people.length||1)+'" value="'+done+'" aria-label="Employees checked in this round"></progress></div>';
 const control='<div class="ci-action">'+status(r.open?'Open':'Closed')+btn(r.open?'Close round':'Open round','toggle-round',r.open?'':'primary',disabled(e.status!=='Published'))+'</div>';
 const panel='<section class="ci-panel"><div class="ci-round">'+selector+progress+control+'</div>'+(!r.open||e.status!=='Published'?'<div class="notice">'+(e.status==='Draft'?'Publish the event before opening check-in.':e.status!=='Published'?'This event is closed for check-in.':'This round is closed. Choose Open round when staff are ready.')+'</div>':'')+'</section>';
 const filters=['All','Waiting','Arrived'].map((f,i)=>'<button data-action="checkin-filter" data-value="'+f+'" aria-pressed="'+(f===checkinFilter)+'" class="'+(f===checkinFilter?'active':'')+'">'+f+' ('+[people.length,people.length-done,done][i]+')</button>').join('');
 const tools='<div class="toolbar ci-tools"><h2>Employees</h2><div class="segmented">'+filters+'</div><div class="search"><input type="search" id="employee-search" autocomplete="off" enterkeyhint="go" aria-label="Search employees" placeholder="Search name or ID" value="'+esc(employeeSearch)+'"></div></div>';
 const roster='<div id="ci-results">'+rosterResults(e,r)+'</div>';
 return '<div class="checkin">'+head+panel+'<div class="ci-search-panel">'+tools+'<div class="muted">Press Enter to check in a single match. Press Esc to clear.</div></div>'+roster+attendanceSummary(e)+'</div>';
}
function rosterResults(e,r){
 const list=matchingEmployees(e,r);
 rosterPage=Math.min(rosterPage,Math.max(0,Math.ceil(list.length/rosterSize)-1));
 const start=rosterPage*rosterSize,end=Math.min(start+rosterSize,list.length);
 const pager='<div class="toolbar ci-pager"><span aria-live="polite">'+(list.length?(start+1)+'–'+end+' of '+list.length:'0 matches')+'</span>'+
  (list.length>rosterSize?'<div class="row">'+btn('Previous','ci-prev','',disabled(!start))+btn('Next','ci-next','',disabled(end===list.length))+'</div>':'')+'</div>';
 return pager+'<table class="ci-roster" aria-label="Employee check-in"><thead><tr><th>Employee</th><th>Guests · All rounds</th><th>Round status</th><th>Action</th></tr></thead><tbody id="checkin-rows">'+employeeRows(e,r,list.slice(start,end))+'</tbody></table>';
}
function matchingEmployees(e,r){
 const query=employeeSearch.trim().toLowerCase();
 const list=accepted(e).filter(p=>{
  const person=emp(p.employeeId),at=r?.checkIns[p.employeeId];
  return (checkinFilter!=='Waiting'||!at)&&(checkinFilter!=='Arrived'||!!at)&&
   [person?.name,p.employeeId].join(' ').toLowerCase().includes(query);
 });
 const exact=list.find(p=>p.employeeId.toLowerCase()===query);
 return exact?[exact]:list;
}
function employeeRows(e,r,list){
 return list.map(p=>{
  const id=esc(p.employeeId),person=emp(p.employeeId),at=r?.checkIns[p.employeeId],n=guestRows(e,p).length,seen=hasAttended(e,p.employeeId),actual=actualGuests(e,p);
  const guests=n?(seen?(actual===null?'Not recorded':actual+' / '+n+' present'):n+' registered'):'None';
  const edit=n&&seen&&canOperateRound(e,r)?'<div>'+link('Edit count','edit-guest-count','data-id="'+id+'"')+'</div>':'';
  const time=at?new Date(at).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):'';
  const label=at?'Undo':n&&!seen?'Check in…':'Check in';
  return '<tr><td><strong>'+esc(person?.name||p.employeeId)+'</strong><span class="muted">'+id+'</span></td>'+
   '<td><span class="ci-mobile-label">Guests · </span>'+guests+edit+'</td><td>'+status(at?'Checked in':'Waiting')+(at?' · '+esc(time):'')+'</td>'+
   '<td>'+btn(label,at?'undo':'check-in','','data-id="'+id+'"'+disabled(!canOperateRound(e,r)))+'</td></tr>';
 }).join('')||cellEmpty(4,accepted(e).length?'No employees match this filter.':'No accepted employees yet.');
}
function refreshRoster(){
 const e=event(),r=e.rounds.find(x=>x.id===roundId);
 $('#ci-results').innerHTML=rosterResults(e,r);
}
function finishCheckIn(id,edit=false){
 const searched=!edit&&employeeSearch.trim();
 if(searched){employeeSearch='';rosterPage=0}
 commit((emp(id)?.name||id)+(edit?' · Guest count updated':' · Checked in'));
 if(searched)requestAnimationFrame(()=>$('#employee-search')?.focus());
}
document.addEventListener('keydown',ev=>{
 if(ev.target.id!=='employee-search'||ev.isComposing||ev.repeat||!adminDetail())return;
 if(ev.key==='Escape'){ev.preventDefault();ev.target.value=employeeSearch='';rosterPage=0;refreshRoster();return}
 if(ev.key!=='Enter'||!employeeSearch.trim())return;
 ev.preventDefault();
 const e=event(),r=e.rounds.find(x=>x.id===roundId);
 if(!canOperateRound(e,r))return notify('Open the round first');
 const matches=matchingEmployees(e,r);
 if(matches.length!==1)return notify(matches.length?'Refine your search or choose an employee':'No matching employee');
 const id=matches[0].employeeId;
 if(r.checkIns[id])return notify('Already checked in');
 checkInEmployee(e,r,id);
});
function checkInEmployee(e,r,id,edit=false){
 const p=accepted(e).find(x=>x.employeeId===id);
 if(!p||!canOperateRound(e,r))return;
 if(edit&&!hasAttended(e,id))return;
 if(!edit&&r.checkIns[id])return;
 const count=guestRows(e,p).length;
 const first=!hasAttended(e,id);
 if(count&&(first||edit||actualGuests(e,p)===null)){
  showModal(edit?'Edit guest count':'Confirm check-in','<strong>'+esc(emp(id)?.name||id)+'</strong>'+guestList(guestRows(e,p))+
   '<label for="f-actual-guests">Guests present (excluding employee)</label><div class="row ci-amount"><div class="ci-step">'+
   '<button type="button" id="guest-minus" aria-label="Decrease guests">−</button>'+input('actual-guests',edit?p.guestActualQty??0:0,'number','required min="0" max="'+count+'" step="1" inputmode="numeric" aria-describedby="guest-limit"')+
   '<button type="button" id="guest-plus" aria-label="Increase guests">+</button></div><button type="button" class="link" id="guest-all">All ('+count+')</button></div>'+
   '<p class="muted" id="guest-limit">Enter 0 to '+count+' for the whole event, including earlier rounds.</p><div id="guest-party" class="notice" aria-live="polite"></div>',fd=>{
    if(!canOperateRound(e,r)||!accepted(e).includes(p)){modalError('This round is no longer available for check-in.');return false}
    const n=Number(value(fd,'actual-guests'));
    if(!Number.isInteger(n)||n<0||n>count){modalError('Enter a whole number from 0 to '+count+'.');return false}
    p.guestActualQty=n;
    if(!edit)r.checkIns[id]??=new Date().toISOString();
    finishCheckIn(id,edit);
   },edit?'Save':'Confirm check-in');
  const qty=$('#f-actual-guests'),minus=$('#guest-minus'),plus=$('#guest-plus');
  const sync=()=>{
   const n=qty.valueAsNumber,valid=qty.validity.valid;
   minus.disabled=valid&&n===0;plus.disabled=valid&&n===count;
   $('#guest-party').textContent=valid?'Party total · '+(n+1)+' including the employee':'Enter a whole number from 0 to '+count+'.';
  };
  const adjust=delta=>{qty.value=Math.min(count,Math.max(0,Math.trunc(qty.valueAsNumber||0)+delta));sync()};
  minus.onclick=()=>adjust(-1);plus.onclick=()=>adjust(1);$('#guest-all').onclick=()=>{qty.value=count;sync()};
  qty.addEventListener('input',sync);sync();qty.focus();qty.select();
 }else if(!edit){r.checkIns[id]=new Date().toISOString();finishCheckIn(id)}
}

function statistics(e){
 const totals=attendanceTotals(e);
 const {employees,arrived,registered,actual}=totals;
 const count=status=>e.participants.filter(p=>p.rsvp===status).length;
 const unsent=count('Not sent');
 const card=(title,rows)=>'<section class="stats-group"><h2>'+title+'</h2><dl>'+
  rows.map(([label,n])=>'<div><dt>'+label+'</dt><dd>'+(n??'—')+'</dd></div>').join('')+'</dl></section>';
 const invitations=card('Invited employees',[
  ['Invited',e.participants.length-unsent],
  ...(e.status==='Draft'||unsent?[['Not sent',unsent]]:[]),
  ['Accepted',employees],
  ...(e.status==='Draft'?[]:[['Pending',count('Pending')]]),
  ['Declined',count('Declined')],
  ['Attended',arrived],['Accepted, not arrived',employees-arrived]
 ]);
 const guests=card('Guests',[
  ['Registered guests',registered],
  ['Employees bringing guests',accepted(e).filter(p=>guestRows(e,p).length).length],
  ['Attended',actual],['Not arrived',actual===null?null:registered-actual]
 ]);
 return '<div class="stats-groups">'+invitations+guests+'</div><div class="row">'+btn('View survey responses','results')+exportButton()+'</div>'+attendanceSummary(e,totals)+(e.rounds.length?'<div class="section-gap"><h2>Attendance by round</h2>'+table(['Round','Date','Employees checked in','Status'],e.rounds.map(r=>'<tr><td>'+esc(r.name)+'</td><td>'+esc(r.date)+'</td><td>'+Object.keys(r.checkIns).length+' / '+employees+'</td><td>'+status(r.open?'Open':'Closed')+'</td></tr>').join(''))+'</div>':'');
}
const actorId=()=>employeeId;
const isMediaOwner=m=>!!m?.owner&&m.owner===actorId();
const canManageMedia=m=>!!m&&(isAdmin()||isMediaOwner(m));
const canViewMedia=m=>!!m&&(isAdmin()||isMediaOwner(m)||m.visibility==='published');
const canTagMedia=(e,m)=>canSeeEvent(e)&&canViewMedia(m)&&m.type==='image'&&(isAdmin()||(e.tagging!=='admin'&&invitation(e)?.rsvp==='Accepted'));
const uploaderName=m=>m.owner==='ADMIN'?'Admin':emp(m.owner)?.name||m.owner||'Unknown uploader';
const mediaType=m=>({image:'Photo',video:'Video',youtube:'YouTube',file:'File'})[m.type]||'Media';
function albumPath(e,id){
 const path=[];
 while(id){
  const a=(e.albums||[]).find(x=>x.id===id);
  if(!a||path.includes(a))break;
  path.unshift(a);id=a.parentId;
 }
 return path;
}
const albumName=(e,id)=>albumPath(e,id).map(x=>x.name).join(' / ');
const validAlbum=(e,id)=>!id||(e.albums||[]).some(a=>a.id===id);
function albumSelect(e,id){
 const options=(e.albums||[]).map(a=>[a.id,albumName(e,a.id)]).sort((a,b)=>a[1].localeCompare(b[1]));
 return options.length?fSelect('Album','album',[['','Unfiled'],...options],id||''):'';
}
function uploadOptions(e){
 return albumSelect(e,albumId)+'<div class="notice">'+(uploadVisibility(e)==='pending'?'Only you and admins can see this upload until an admin approves it.':'This upload will be published immediately in the event gallery.')+'</div>';
}
function editAlbum(e,album){
 const parent=album?album.parentId:albumId;
 showModal(album?'Rename album':'New album','<p class="muted">'+esc(['Gallery',albumName(e,parent)].filter(Boolean).join(' / '))+'</p>'+
  fInput('Album name','album-name',album?.name,'text',true,'maxlength="80"'),fd=>{
   const name=value(fd,'album-name');
   if(!adminDetail()||!validAlbum(e,parent))return false;
   if(!name||name.includes('/')){modalError('Enter an album name without a slash.');return false}
   const albums=e.albums??=[];
   if(albums.some(x=>x!==album&&x.parentId===parent&&x.name.toLowerCase()===name.toLowerCase())){
    modalError('This folder already contains an album with that name.');return false;
   }
   if(album)album.name=name;
   else {albumId=uid('AL');albums.push({id:albumId,parentId:parent,name})}
   commit(album?'Album renamed':'Album created');
  },album?'Save':'Create');
}
function removeAlbum(e,album){
 if(!album)return;
 confirmModal('Remove album','Move the contents of “'+album.name+'” to the parent folder and remove this album? All media will be kept.',()=>{
  if(!adminDetail())return false;
  const children=e.albums.filter(a=>a.parentId===album.id);
  if(children.some(child=>e.albums.some(a=>a!==album&&a.parentId===album.parentId&&a.name.toLowerCase()===child.name.toLowerCase()))){
   modalError('Rename the matching sub-album before removing this album.');return false;
  }
  children.forEach(a=>a.parentId=album.parentId);
  e.media.forEach(m=>{if(m.albumId===album.id)m.albumId=album.parentId});
  e.albums=e.albums.filter(a=>a!==album);
  albumId=album.parentId;commit('Album removed. Media kept.');
 },'Remove');
}
function visibleMedia(e){
 return e.media.filter(m=>canViewMedia(m)&&matchesPeople(m,galleryFilter)&&(!albumId||albumPath(e,m.albumId).some(a=>a.id===albumId)));
}
function canUpload(e){return canSeeEvent(e)&&e.status!=='Cancelled'&&(isAdmin()||(e.uploads!=='admin'&&invitation(e)?.rsvp==='Accepted'))}
const approvalMode=e=>e?.approval||'direct';
const uploadVisibility=e=>isAdmin()||approvalMode(e)==='direct'?'published':'pending';
function personalMedia(e){
 return e.media.filter(m=>matchesPeople(m,peopleFilter)&&(photoMode==='uploads'?isMediaOwner(m):m.type==='image'&&m.visibility==='published'&&(m.tags||[]).includes(employeeId)&&e.status!=='Draft'));
}
function preview(m,action='',attrs=''){
 const cls='media-preview '+(m.type==='youtube'||m.type==='video'?'youtube-preview':'photo-'+(m.placeholder??0));
 let inner=m.type==='image'&&m.data?'<img alt="'+esc(m.title)+'" src="'+esc(m.data)+'">':m.type==='youtube'||m.type==='video'?'<span class="play-icon">▶</span>':m.type==='file'?'<span class="placeholder">▤</span>':'<span class="placeholder" aria-hidden="true">▧</span>';
 return action?'<button type="button" class="'+cls+'" data-action="'+action+'" '+attrs+' aria-label="View '+esc(m.title)+'">'+inner+'</button>':'<div class="'+cls+'">'+inner+'</div>';
}
function mediaCard(e,m){
 const attrs='data-id="'+esc(m.id)+'" data-event="'+esc(e.id)+'"';
 const owner=isMediaOwner(m),manage=canManageMedia(m);
 return '<article class="media-card">'+preview(m,'view-media',attrs)+'<div class="media-info"><button class="media-title" data-action="view-media" '+attrs+'>'+esc(m.title)+'</button>'+
 '<div class="media-type muted">'+esc(mediaType(m))+(m.visibility==='pending'?' <span class="media-pending">Pending approval</span>':'')+'</div>'+
 '<div class="media-uploader"><span class="media-uploader-label">Uploaded by</span><span class="media-uploader-name">'+esc(uploaderName(m))+(owner?' <span class="subtle">(You)</span>':'')+'</span></div>'+
 (route==='photos'?'<div class="subtle media-event">'+esc(e.title)+'</div>':'')+
 (m.albumId?'<div class="subtle album-path">'+esc(albumName(e,m.albumId))+'</div>':'')+
 (m.caption?'<p class="media-caption">'+esc(m.caption)+'</p>':'')+
 (manage?'<div class="media-card-actions">'+btn('Manage','view-media','mini',attrs+' aria-label="Manage '+esc(m.title)+'"')+'</div>':'')+'</div></article>';
}
const selectableMedia=(e,m)=>!!m.data||(e.albums?.length&&canManageMedia(m));
function selectMedia(e){
 const items=visibleMedia(e).filter(m=>selectableMedia(e,m));
 if(!items.length)return;
 const body=$('.tab-body');
 body.innerHTML='<div class="toolbar"><label class="check-field"><input id="media-all" type="checkbox"> Select all ('+items.length+')</label>'+
  '<div class="row">'+btn('Download','download-selected','primary','disabled')+btn('Move to…','move-selected','','disabled')+link('Cancel','cancel-selection')+'</div></div>'+
  '<p class="muted" id="selection-hint" aria-live="polite"></p>'+
  '<div class="gallery-grid" id="media-selection">'+items.map(m=>
   '<label class="media-card media-choice">'+preview(m)+'<span class="media-info">'+
   '<span class="check-field"><input type="checkbox" value="'+esc(m.id)+'"><strong>'+esc(m.title)+'</strong></span>'+
   '<span class="muted">'+esc(albumName(e,m.albumId)||'Unfiled')+(m.data?'':' · No file to download')+'</span></span></label>').join('')+'</div>';
 const all=$('#media-all'),grid=$('#media-selection'),move=$('[data-action="move-selected"]');
 const boxes=[...grid.querySelectorAll('input')],saveFiles=$('[data-action="download-selected"]');
 move.hidden=!e.albums?.length||!items.some(canManageMedia);
 function update(){
  const selected=items.filter((m,i)=>boxes[i].checked),n=selected.length;
  const files=selected.filter(m=>m.data).length;
  saveFiles.disabled=!files;
  saveFiles.textContent=(files>1?'Download ZIP':'Download')+' ('+files+')';
  const hints=[];
  if(files<n)hints.push('YouTube links and sample previews have no file to download.');
  if(!move.hidden&&selected.some(m=>!canManageMedia(m)))hints.push('Select only your own uploads to move them.');
  $('#selection-hint').textContent=hints.join(' ');
  all.checked=n===boxes.length;
  all.indeterminate=n>0&&n<boxes.length;
  move.disabled=!n||!selected.every(canManageMedia);
  move.textContent='Move to… ('+n+')';
 }
 grid.onchange=update;
 all.onchange=()=>{boxes.forEach(b=>b.checked=all.checked);update()};
 all.focus();
}
function moveSelected(e){
 const ids=new Set([...document.querySelectorAll('#media-selection input:checked')].map(b=>b.value));
 if(!ids.size)return;
 const options=(e.albums||[]).map(a=>[a.id,albumName(e,a.id)]).sort((a,b)=>a[1].localeCompare(b[1]));
 showModal('Move selected media','<p>'+ids.size+' selected · '+esc(e.title)+'</p>'+
  fSelect('Destination album','destination',[['','Choose an album'],['root','Unfiled'],...options],'',true),fd=>{
   const destination=value(fd,'destination');
   if(!destination)return false;
   const next=destination==='root'?'':destination;
   const selected=visibleMedia(e).filter(m=>ids.has(m.id)&&canManageMedia(m));
   if(!validAlbum(e,next)||selected.length!==ids.size){modalError('Check the selection and destination.');return false}
   const moving=selected.filter(m=>(m.albumId||'')!==next);
   if(!moving.length){modalError('All selected items are already here. Choose a different album.');return false}
   moving.forEach(m=>m.albumId=next);
   albumId=next;
   commit('Moved '+moving.length+' to '+(albumName(e,next)||'Unfiled'));
  },'Move');
}
function gallery(e){
 const list=visibleMedia(e),albums=e.albums||[],path=albumPath(e,albumId),current=path.at(-1);
 const children=albums.filter(a=>a.parentId===albumId);
 const crumbs=[{id:'',name:'All media'},...path].map(a=>a.id===albumId?'<strong>'+esc(a.name)+'</strong>':link(a.name,'open-album','data-id="'+esc(a.id)+'"')).join(' <span class="muted">/</span> ');
 const folders=children.map(a=>'<button class="album" data-action="open-album" data-id="'+esc(a.id)+'"><span class="folder-icon" aria-hidden="true"></span>'+esc(a.name)+'</button>').join('');
 const select=list.some(m=>selectableMedia(e,m))?btn('Select media','select-media'):'';
 const tools=adminDetail()?btn('+ New album','new-album')+(current?link('Rename','rename-album')+link('Remove album','remove-album'):''):'';
 return '<div class="upload-controls">'+(canUpload(e)?btn('Choose files','upload')+btn('+ Add YouTube URL','youtube'):'')+tools+select+'</div>'+
  (albums.length?'<div class="row album-crumbs">'+crumbs+'</div><div class="row">'+folders+'</div>':'')+
  '<div class="section-gap"><div class="toolbar"><h2>Event gallery ('+list.length+')</h2><div class="row">'+peopleControls(galleryFilter)+'</div></div>'+
  (list.length?'<div class="gallery-grid">'+list.map(m=>mediaCard(e,m)).join('')+'</div>':empty(galleryFilter.size?'No matching photos':'No media yet'))+'</div>';
}
function renderPhotos(){
 const uploads=photoMode==='uploads';
 const events=db.events.filter(e=>canSeeEvent(e)&&(e.status!=='Draft'||(uploads&&e.media.some(isMediaOwner))));
 const year=yearSelect(events);
 const filters=events.filter(matchesYear);
 if(photoFilter!=='all'&&!filters.some(e=>e.id===photoFilter))photoFilter='all';
 const items=filters.filter(e=>photoFilter==='all'||e.id===photoFilter).flatMap(e=>personalMedia(e).map(m=>({e,m})));
 app.innerHTML=header('My Photos')+'<div class="content"><div class="segmented media-mode" role="group" aria-label="My media">'+
 [['tagged','Tagged photos'],['uploads','My uploads']].map(([v,label])=>'<button type="button" data-action="photo-mode" data-value="'+v+'" class="'+(photoMode===v?'active':'')+'" aria-pressed="'+(photoMode===v)+'">'+label+'</button>').join('')+'</div>'+
 '<div class="row filter-bar">'+year+'<select id="photo-filter" aria-label="Filter by event">'+opt('all','All events',photoFilter)+filters.map(e=>opt(e.id,e.title,photoFilter)).join('')+'</select>'+peopleControls(peopleFilter)+'</div><div class="section-gap">'+
 (items.length?'<div class="gallery-grid">'+items.map(({e,m})=>mediaCard(e,m)).join('')+'</div>':empty(peopleFilter.size?'No matching photos':uploads?'No media uploaded by you':'No tagged photos'))+'</div></div>';
}

// Dialogs share one native dialog, with browser validation and explicit Save/Cancel.
function showModal(title,body,submit=null,submitLabel='Save',wide=false){
 form.noValidate=false;$('#dialog-title').textContent=title;$('#dialog-body').innerHTML=body;dialog.classList.toggle('wide',wide);
 $('#dialog-actions').innerHTML=(submit?'<button type="submit" class="btn primary">'+esc(submitLabel)+'</button>':'')+'<button type="button" data-action="close-modal" class="link">'+(submit?'Cancel':'Close')+'</button>';
 modalSubmit=submit;if(!dialog.open)dialog.showModal();
}
function closeModal(){if(dialog.open)dialog.close();modalSubmit=null}
function modalError(msg){let div=$('#dialog-body .error');if(!div){div=document.createElement('div');div.className='error';$('#dialog-body').append(div)}div.textContent=msg}
form.addEventListener('submit',async ev=>{
 ev.preventDefault();if(!modalSubmit)return;
 const submitButton=form.querySelector('button[type=submit]');
 try{submitButton.disabled=true;let ok=await modalSubmit(new FormData(form));if(ok!==false)closeModal()}catch(err){modalError(err.message||'Unable to save. Please try again.')}finally{if(submitButton.isConnected)submitButton.disabled=false}
});
function confirmModal(title,msg,action,label='Confirm'){showModal(title,'<p>'+esc(msg)+'</p>',()=>action(),label)}
const value=(fd,k)=>String(fd.get(k)??'').trim();
function eventSettings(e){
 return '<fieldset class="event-settings"><legend>Event settings</legend>'+
  fSelect('Event visibility','access',[['public','Public — All employees'],['private','Private — Invitees only']],e?.access||'public')+
  '<p class="muted">An invitation is required to register for either option.</p>'+
  fSelect('Guest registration','guest-mode',[['off','No guests'],['optional','Allow guests']],e?.allowGuests?'optional':'off')+
  fInput('Maximum guests per employee','guest-limit',e?.guestLimit??defaultGuestLimit,'number',true,'min="'+minimumGuestLimit(e)+'" max="'+Number.MAX_SAFE_INTEGER+'" step="1" inputmode="numeric"')+
  '<p class="muted">After accepting, employees can add guests and answer the questionnaire for each one. Turning this off keeps existing registrations.</p>'+
  fSelect('Who can upload media?','uploads',[['accepted','Admin + attendees'],['admin','Admin only']],e?.uploads||'accepted')+
  fSelect('Employee photos, videos, files and YouTube links','approval',[['review','Require admin approval'],['direct','Publish immediately']],approvalMode(e))+
  fSelect('Who can tag photos?','tagging',[['accepted','Admin + attendees'],['admin','Admin only']],e?.tagging||'accepted')+
  '<p class="muted">Attendees are employees who accepted. Only attendees can be tagged.</p></fieldset>';
}
function readSettings(fd){
 return {access:value(fd,'access'),uploads:value(fd,'uploads'),approval:value(fd,'approval'),tagging:value(fd,'tagging'),allowGuests:value(fd,'guest-mode')==='optional',...(fd.has('guest-limit')?{guestLimit:Number(value(fd,'guest-limit'))}:{})};
}
function bindSettings(){
 const mode=$('#f-guest-mode'),limit=$('#f-guest-limit');
 const syncLimit=()=>{limit.disabled=mode.value==='off';limit.closest('.field').hidden=limit.disabled};
 mode.addEventListener('change',syncLimit);syncLimit();
 limit.addEventListener('invalid',()=>{
  const panel=$('#event-options');
  if(panel?.hidden){panel.hidden=false;$('[data-action="toggle-settings"]').setAttribute('aria-expanded','true')}
  if(limit.validity.rangeUnderflow&&Number(limit.min)>1)limit.setCustomValidity('An employee already registered '+limit.min+' guests. Set the limit to at least '+limit.min+'.');
 });
 limit.addEventListener('input',()=>limit.setCustomValidity(''));
 const sync=()=>$('#f-approval').closest('.field').hidden=$('#f-uploads').value==='admin';
 $('#f-uploads').addEventListener('change',sync);sync();
}
function editSettings(e){
 showModal('Settings · '+e.title,eventSettings(e),fd=>{Object.assign(e,readSettings(fd));commit('Settings saved')});
 bindSettings();
}
function editEvent(e=null){
 const dateOnly=e&&!e.start&&!e.end;
 showModal(e?'Edit event':'Create event','<div class="toolbar">'+btn('⚙ Settings','toggle-settings','','aria-expanded="false" aria-controls="event-options"')+'</div><div class="event-editor"><div>'+fInput('Title','title',e?.title,'text',true)+
 '<div class="field-inline">'+fInput('Start date','date',e?.date,'date',true)+fInput('Start time','start',e?.start,'time',!dateOnly)+'</div>'+
 '<div class="field-inline">'+fInput('End date (optional)','endDate',e?.endDate,'date')+fInput('End time','end',e?.end,'time',!dateOnly)+'</div>'+
 fInput('Venue or address','venue',e?.venue,'text',true)+field('Description','description',textarea('description',e?.description))+'</div><div id="event-options" hidden>'+eventSettings(e)+'</div></div>'+
 (e&&['Draft','Published'].includes(e.status)?'<div class="section-gap row">'+(e.status==='Published'?btn('Complete event','complete-event'):'')+btn('Cancel event','cancel-event','danger')+'</div>':''),
 fd=>{const date=value(fd,'date'),endDate=value(fd,'endDate')||date,start=value(fd,'start'),end=value(fd,'end');
 if(!value(fd,'title')||!value(fd,'venue')){modalError('Title and venue are required.');return false}
 if(!!start!==!!end){modalError('Enter both start and end times.');return false}
 if(endDate<date||(start&&date===endDate&&end<=start)){modalError('Event end must be after its start.');return false}
 const v={...readSettings(fd),title:value(fd,'title'),date,start,endDate:value(fd,'endDate'),end,venue:value(fd,'venue'),description:value(fd,'description')};
 const target=e||{id:uid('EV'),status:'Draft',arrival:'',dress:'',agenda:[],attachments:[],questions:[],participants:[],guests:[],rounds:[],albums:[],media:[]};
 Object.assign(target,v);

 if(!e){db.events.push(target);openEvent(target.id,'manage')}
 commit(e?'Event updated':'Event created as draft')},
 'Save',true);
 bindSettings();
}
function editInfo(e){showModal('Edit event information',field('Description','description',textarea('description',e.description))+field('Arrival instructions','arrival',textarea('arrival',e.arrival))+field('Dress code','dress',textarea('dress',e.dress)),fd=>{for(const k of ['description','arrival','dress'])e[k]=value(fd,k);commit('Information updated')})}
function addAgenda(e){showModal('Add agenda',fInput('Date','date',e.date,'date',true)+fInput('Time','time','09:00','time',true)+fInput('Activity','activity','','text',true),fd=>{let date=value(fd,'date');if(date<e.date||date>(e.endDate||e.date)){modalError('Agenda date must be within the event.');return false}if(!value(fd,'activity'))return false;e.agenda.push({date,time:value(fd,'time'),activity:value(fd,'activity')});e.agenda.sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));commit('Agenda added')})}
function copyQuestions(target){
 const sources=db.events.filter(e=>isCompleted(e)&&e.id!==target.id&&e.questions.length)
  .sort((a,b)=>b.date.localeCompare(a.date));
 const title='Copy from Past Event';
 if(!sources.length){
  showModal(title,empty('No questions available','Only completed events with questions appear here.'));
  return;
 }
 const years=[...new Set(sources.map(startYear))];
 const signature=q=>JSON.stringify([q.title.trim().toLowerCase(),q.type,q.options||[],!!q.required]);
 const existing=new Set(target.questions.map(signature));
 const body='<div class="field-inline">'+fSelect('Year','copy-year',[['','All years'],...years],'')+
  fSelect('Past event','copy-event',[])+'</div>'+
  '<p class="muted">Questions, choices and required settings will be added to '+esc(target.title)+'. Answers and answer periods stay with the original event.</p>'+
  '<div class="toolbar"><label class="check-field"><input type="checkbox" id="copy-all"> Select all</label>'+
  '<span id="copy-count" class="muted" aria-live="polite"></span></div><div id="copy-list"></div>';
 showModal(title,body,fd=>{
  const selected=new Set(fd.getAll('copy-question'));
  const copies=source().questions.filter(q=>selected.has(q.id)&&!existing.has(signature(q)))
   .map(q=>({id:uid('Q'),title:q.title,type:q.type,required:!!q.required,options:[...(q.options||[])],start:'',end:''}));
  if(!copies.length)return false;
  target.questions.push(...copies);
  commit(copies.length===1?'1 question copied':copies.length+' questions copied');
 },'Copy',true);
 const year=$('#f-copy-year'),picker=$('#f-copy-event'),all=$('#copy-all'),list=$('#copy-list');
 const submit=$('#dialog-actions [type=submit]');
 const source=()=>sources.find(e=>e.id===picker.value);
 const available=()=>[...list.querySelectorAll('input:enabled')];
 function update(){
  const inputs=available(),n=inputs.filter(el=>el.checked).length;
  all.disabled=!inputs.length;
  all.checked=n>0&&n===inputs.length;
  all.indeterminate=n>0&&n<inputs.length;
  $('#copy-count').textContent=inputs.length?n+' of '+inputs.length+' selected':'All questions already added';
  submit.disabled=!n;
  submit.textContent='Copy ('+n+')';
 }
 function draw(){
  list.innerHTML=source().questions.map(q=>{
   const duplicate=existing.has(signature(q));
   return '<label class="q-card check-field"><input type="checkbox" name="copy-question" value="'+esc(q.id)+'"'+disabled(duplicate)+'>'+
    '<span>'+esc(q.title)+'<br><span class="muted">'+esc(typeNames[q.type])+' · '+(q.required?'Required':'Optional')+
    (duplicate?' · Already added':'')+'</span>'+((q.options||[]).length?'<br><span class="subtle">'+esc(q.options.join(' · '))+'</span>':'')+'</span></label>';
  }).join('');
  update();
 }
 function filterSources(){
  picker.innerHTML=sources.filter(e=>!year.value||startYear(e)===year.value).map(e=>opt(e.id,e.title+' · '+e.date)).join('');
  draw();
 }
 year.onchange=filterSources;
 picker.onchange=draw;
 list.onchange=update;
 all.onchange=()=>{available().forEach(el=>el.checked=all.checked);update()};
 filterSources();
}
function questionDialog(e,q=null){
 const body=fInput('Question','question',q?.title,'text',true)+fSelect('Answer type','type',Object.entries(typeNames),q?.type||'text')+'<div id="options-group"'+((q?.type==='single'||q?.type==='multiple')?'':' hidden')+'>'+field('Choices (one per line)','options',textarea('options',q?.options?.join('\n')||''))+'</div><label class="check-field"><input type="checkbox" name="required"'+checked(q?.required??true)+'> Required</label><div class="field-inline">'+fInput('Answer opens (optional)','start',q?.start,'datetime-local')+fInput('Answer closes (optional)','end',q?.end,'datetime-local')+'</div>';
 showModal(q?'Edit question':'Add question',body,fd=>{const type=value(fd,'type'),options=['single','multiple'].includes(type)?[...new Set(value(fd,'options').split('\n').map(v=>v.trim()).filter(Boolean))]:type==='yesno'?['Yes','No']:[];
 if(!value(fd,'question')){modalError('Question is required.');return false}if(['single','multiple'].includes(type)&&options.length<2){modalError('Enter at least two choices.');return false}if(value(fd,'start')&&value(fd,'end')&&value(fd,'end')<=value(fd,'start')){modalError('Answer closing time must be after opening time.');return false}const fields={title:value(fd,'question'),type,options,required:fd.has('required'),start:value(fd,'start'),end:value(fd,'end')};if(q)Object.assign(q,fields);else e.questions.push({id:uid('Q'),...fields});commit(q?'Question updated':'Question added')});
 const type=$('#f-type');
 const syncType=()=>{$('#options-group').hidden=!['single','multiple'].includes(type.value)};
 type.addEventListener('change',syncType);syncType();
}
function inviteDialog(e){
 employeePicker({
  title:'Invite employees',actionLabel:e.status==='Published'?'Send invitations':'Add employees',requireSelection:true,allowInviteAll:true,
  invited:new Set(e.participants.map(p=>p.employeeId)),existingLabel:e.status==='Draft'?'Already added':'Already invited',
  onApply(ids){
   const rsvp=e.status==='Draft'?'Not sent':'Pending';
   ids.forEach(employeeId=>e.participants.push({employeeId,rsvp,reason:'',answers:{}}));
   commit(e.status==='Published'?'Invitations sent to '+ids.length+' employee(s) (demo)':ids.length+' employee(s) added to draft');
  }
 });
}
function setPeopleFilter(ids){
 if(route==='detail')galleryFilter=new Set(ids);
 else peopleFilter=new Set(ids);
 render();
}
function filterPeople(){
 employeePicker({
  title:'Filter by tagged people',actionLabel:'Apply',initial:route==='detail'?galleryFilter:peopleFilter,
  hint:route==='photos'||route==='detail'?'Show photos tagged with any selected employee.':'Show events with a photo tagged with any selected employee.',
  onApply:setPeopleFilter
 });
}
function employeePicker({title,actionLabel,employees=db.employees,initial=[],invited=new Set(),existingLabel='',requireSelection=false,allowInviteAll=false,hint:selectionHint,onApply}){
 const personById=new Map(employees.map(person=>[person.id,person]));
 const invitees=allowInviteAll?[...personById.keys()].filter(id=>!invited.has(id)):[];
 const selected=new Set([...initial].filter(id=>personById.has(id)));
 const members=team=>[...new Set(team.memberIds||[])].map(id=>personById.get(id)).filter(Boolean);
 const teams=db.teams.filter(team=>members(team).length);
 const eligible=team=>members(team).filter(person=>!invited.has(person.id));
 const expanded=new Set(teams.length?[teams[0].id]:[]);
 const searchCollapsed=new Set();
 let mode=teams.length?'teams':'employees',query='',review=false;
 const body='<div class="invite-picker"><div class="toolbar invite-toolbar">'+
  '<div class="segmented invite-modes" role="group" aria-label="Select by"><button type="button" data-invite-mode="teams" class="active" aria-pressed="true">Project / Team</button><button type="button" data-invite-mode="employees" aria-pressed="false">Employee</button></div>'+
  (allowInviteAll?'<button type="button" id="invite-all" class="btn"></button>':'')+'</div>'+
  '<div class="search invite-search"><input id="invite-search" type="search" placeholder="Search project, team or employee" aria-label="Search project, team or employee"></div><div id="invite-list" class="invite-list" role="region" aria-label="Selectable employees"></div><p class="muted invite-hint" id="invite-hint"></p></div>';
 showModal(title,body,()=>{
  const ids=[...selected].filter(id=>personById.has(id)&&!invited.has(id));
  if(requireSelection&&!ids.length){modalError('Select at least one employee.');return false}
  return onApply(ids);
 },actionLabel,true);
 const root=$('.invite-picker',form),searchBox=$('#invite-search',root),list=$('#invite-list',root),hint=$('#invite-hint',root);
 const actions=$('#dialog-actions'),submit=actions.querySelector('button[type=submit]');
 actions.insertAdjacentHTML('afterbegin','<div class="invite-summary"><strong id="invite-count" aria-live="polite">0 selected</strong><button type="button" class="link" id="invite-review" aria-pressed="false">View selected</button></div>');
 const count=$('#invite-count'),reviewBtn=$('#invite-review'),inviteAll=$('#invite-all',root);
 const norm=v=>String(v??'').toLowerCase();
 const employeeMatch=person=>norm([person.name,person.id].join(' ')).includes(query);
 const groupMatch=team=>norm([team.name,team.type].join(' ')).includes(query);
 const initials=person=>/^Employee \d+$/.test(person.name)?person.id.slice(-2):person.name.split(/\s+/).filter(Boolean).map(w=>w[0]).slice(0,2).join('').toUpperCase();
 function personRow(person,inTeam=false,reviewRow=false){
  const already=invited.has(person.id),chosen=selected.has(person.id);
  const project=teams.find(t=>t.id===person.primaryProjectId);
  const key=esc(person.id);
  const detail=esc(person.id)+(project?' <span class="invite-primary">Primary project: '+esc(project.name)+'</span>':'');
  const tag=reviewRow?'div':'label';
  return '<'+tag+' class="invite-person '+(inTeam?'invite-member ':'')+(chosen?'invite-selected ':'')+(already?'invite-already':'')+'">'+
   (reviewRow?'<span class="invite-review-space"></span>':'<input type="checkbox" data-invite-person="'+key+'" aria-label="Select '+esc(person.name)+'"'+checked(chosen)+disabled(already)+'>')+
   '<span class="invite-avatar" aria-hidden="true">'+esc(initials(person))+'</span><span class="invite-person-text"><span class="invite-name">'+esc(person.name)+'</span><span class="muted invite-person-meta">'+detail+'</span></span>'+
   (already?'<span class="invite-already-label">'+existingLabel+'</span>':reviewRow?'<button class="link" type="button" data-invite-remove="'+key+'" aria-label="Remove '+esc(person.name)+'">Remove</button>':'')+'</'+tag+'>';
 }
 function teamRow(team){
  const people=members(team),selectable=eligible(team),n=selectable.filter(x=>selected.has(x.id)).length,total=people.length,unavailable=total-selectable.length;
  const all=selectable.length>0&&n===selectable.length,partial=n>0&&!all;
  const open=query?!searchCollapsed.has(team.id):expanded.has(team.id);
  const filtered=(!query||groupMatch(team))?people:people.filter(employeeMatch);
  const stat=n?n+' of '+selectable.length+' selected':total+' '+(total===1?'member':'members');
  return '<section class="invite-team"><div class="invite-team-head '+(n?'invite-selected':'')+'"><button type="button" class="invite-expand" data-invite-expand="'+esc(team.id)+'" aria-expanded="'+open+'" aria-label="'+(open?'Collapse ':'Expand ')+esc(team.name)+'">'+(open?'&#9662;':'&#9656;')+'</button>'+
   '<label class="invite-team-label"><input type="checkbox" data-invite-team="'+esc(team.id)+'" data-partial="'+partial+'" aria-label="Select all members of '+esc(team.name)+'"'+checked(all)+disabled(!selectable.length)+'><span class="invite-team-title">'+esc(team.name)+'<small>'+esc(team.type||'Team')+'</small></span></label><span class="invite-team-count">'+esc(stat)+(unavailable?'<small>'+unavailable+' '+existingLabel.toLowerCase()+'</small>':'')+'</span></div>'+
   (open?'<div class="invite-members">'+(filtered.map(x=>personRow(x,true)).join('')||empty('No matching employees'))+'</div>':'')+'</section>';
 }
 function draw(focusKey=null){
  root.querySelectorAll('[data-invite-mode]').forEach(b=>{const active=b.dataset.inviteMode===mode;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))});
  root.querySelector('.invite-toolbar').hidden=review;
  if(inviteAll){
   inviteAll.disabled=!invitees.length;
   inviteAll.textContent=invitees.length&&selected.size===invitees.length?'Clear selection':'Invite all ('+invitees.length+')';
  }
  searchBox.closest('.invite-search').hidden=review;
  if(review){
   list.innerHTML='<div class="invite-review-title">Selected employees</div>'+([...selected].map(id=>personById.get(id)).filter(Boolean).map(x=>personRow(x,false,true)).join('')||empty('No employees selected'));
   hint.textContent=selectionHint||'Remove any employee before sending or adding.';
  }else if(mode==='teams'){
   const filtered=teams.filter(team=>!query||groupMatch(team)||members(team).some(employeeMatch));
   list.innerHTML=filtered.map(teamRow).join('')||empty('No matching projects or teams');
   list.querySelectorAll('[data-partial="true"]').forEach(x=>x.indeterminate=true);
   hint.textContent=selectionHint||'Select a team to select all its available members, or expand it to choose individual members.';
  }else{
   const people=employees.filter(employeeMatch);
   list.innerHTML=people.map(x=>personRow(x)).join('')||empty('No matching employees');
   hint.textContent=selectionHint||'Selection is shared with Project / Team. Existing participants cannot be selected again.';
  }
  if(inviteAll&&!review&&!invitees.length)hint.textContent='No more employees to invite.';
  count.textContent=selected.size+' selected';
  reviewBtn.textContent=review?'Back to selection':'View selected';
  reviewBtn.setAttribute('aria-pressed',String(review));
  reviewBtn.disabled=!selected.size&&!review;
  submit.textContent=actionLabel+' ('+selected.size+')';
  submit.disabled=requireSelection&&!selected.size;
  if(focusKey){const [attr,id]=focusKey;[...list.querySelectorAll('['+attr+']')].find(x=>x.getAttribute(attr)===id)?.focus({preventScroll:true})}
 }
 inviteAll?.addEventListener('click',()=>{
  if(selected.size===invitees.length)selected.clear();
  else invitees.forEach(id=>selected.add(id));
  query='';searchBox.value='';searchCollapsed.clear();list.scrollTop=0;draw();
 });
 root.addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b)return;
  if(b.dataset.inviteMode){mode=b.dataset.inviteMode;query='';searchBox.value='';searchCollapsed.clear();searchBox.placeholder=mode==='teams'?'Search project, team or employee':'Search employee name or ID';searchBox.setAttribute('aria-label',searchBox.placeholder);list.scrollTop=0;draw()}
  else if(b.dataset.inviteExpand){const id=b.dataset.inviteExpand,set=query?searchCollapsed:expanded;set.has(id)?set.delete(id):set.add(id);draw(['data-invite-expand',id])}
  else if(b.dataset.inviteRemove){selected.delete(b.dataset.inviteRemove);draw()}
 });
 list.addEventListener('change',ev=>{
  const el=ev.target;
  if(personById.has(el.dataset.invitePerson)&&!invited.has(el.dataset.invitePerson)){const id=el.dataset.invitePerson;el.checked?selected.add(id):selected.delete(id);draw(['data-invite-person',id])}
  else if(el.dataset.inviteTeam){const id=el.dataset.inviteTeam,team=teams.find(t=>t.id===id);if(team){eligible(team).forEach(x=>el.checked?selected.add(x.id):selected.delete(x.id));draw(['data-invite-team',id])}}
 });
 searchBox.addEventListener('input',()=>{query=norm(searchBox.value.trim());searchCollapsed.clear();list.scrollTop=0;draw()});
 searchBox.addEventListener('keydown',ev=>{if(ev.key==='Enter')ev.preventDefault()});
 reviewBtn.addEventListener('click',()=>{review=!review;list.scrollTop=0;draw()});
 draw();
}
function publish(e){
 if(e.status!=='Draft')return;
 confirmModal('Publish / Send invitations','Publish this event and send invitations to the selected employees?',()=>{
  if(e.status!=='Draft')return;
  e.participants.forEach(p=>{if(p.rsvp==='Not sent')p.rsvp='Pending'});
  e.status='Published';
  commit('Event published · invitations sent (demo)');
 },'Publish');
}
const isChoice=q=>['single','multiple','yesno','rating'].includes(q.type);
function answerOptions(q){
 if(q.type==='yesno')return ['Yes','No'];
 if(q.type==='rating')return ['1','2','3','4','5'];
 return q.options||[];
}
function questionLocked(e,id){return !!e.questions.find(q=>q.id===id)?.locked||[...e.participants,...e.guests].some(p=>hasAnswer(p.answers?.[id]))}
function hasAnswer(v){return Array.isArray(v)?v.length>0:v!==undefined&&v!==null&&String(v).trim()!==''}
function formatAnswer(v){return hasAnswer(v)?(Array.isArray(v)?v.join(', '):String(v)):'Not answered'}
function questionAvailable(q){const now=new Date();return (!q.start||now>=new Date(q.start))&&(!q.end||now<=new Date(q.end))}
// Guest rows are separate from numeric answers and scoped to the event + employee.
function answerControl(q,p){
 const old=p.answers?.[q.id],name='q-'+q.id,req=q.required?'required':'';
 if(!questionAvailable(q))return '<div class="locked-answer"><span>'+esc(formatAnswer(old))+'</span><small>Answer period is closed or has not started.</small></div>';
 if(isChoice(q)){
  const multi=q.type==='multiple',rating=q.type==='rating';
  const options=answerOptions(q).map((o,i)=>{
   const id='f-'+name+'-'+i,chosen=multi?(Array.isArray(old)&&old.includes(o)):String(old??'')===String(o);
   return '<label for="'+id+'" class="'+(rating?'rating-option':'check-field answer-choice')+'"><input id="'+id+'" name="'+name+'" type="'+(multi?'checkbox':'radio')+'" value="'+esc(o)+'"'+checked(chosen)+' '+(!multi&&q.required?'required':'')+'><span>'+esc(o)+'</span></label>';
  }).join('');
  return (rating?'<div class="rating-hint subtle">1 = Lowest, 5 = Highest</div>':'')+'<div class="'+(rating?'rating answer-rating':'answer-choices')+'">'+options+'</div>'+(!q.required&&!multi?'<button type="button" class="link clear-answer" data-clear-answer="'+name+'">Clear selection</button>':'');
 }
 if(q.type==='text')return '<textarea id="f-'+name+'" name="'+name+'" rows="3" placeholder="Enter your answer" '+req+'>'+esc(old??'')+'</textarea>';
 if(q.type==='number')return input(name,old??'','number',req+' step="any" placeholder="Enter a number"');
 if(q.type==='tel')return input(name,old??'','tel',req+' inputmode="tel" placeholder="e.g. 0812345678"');
 if(q.type==='date')return input(name,old??'','date',req);
 return input(name,old??'','text',req);
}
function answerField(q,p){
 const name='q-'+q.id,group=isChoice(q)||!questionAvailable(q);
 const title=esc(q.title)+(q.required?' <span class="required-mark" aria-label="required">*</span>':' <span class="subtle">(Optional)</span>');
 const control=answerControl(q,p);
 const err='<div class="answer-error" role="alert" hidden></div>';
 return group?'<fieldset class="answer-field" data-question="'+esc(q.id)+'"><legend>'+title+'</legend>'+control+err+'</fieldset>':'<div class="answer-field" data-question="'+esc(q.id)+'"><label for="f-'+name+'">'+title+'</label>'+control+err+'</div>';
}
function readAnswer(q,fd,control){
 const k='q-'+q.id;
 const ans=q.type==='multiple'?fd.getAll(k):value(fd,k);
 if(control?.validity?.badInput)return {error:q.type==='date'?'Enter a valid date.':'Enter a valid number.'};
 if(!hasAnswer(ans))return q.required?{error:q.type==='multiple'?'Select at least one option.':q.type==='rating'?'Select a rating.':isChoice(q)?'Select one option.':'Enter an answer.'}:{skip:true};
 if(q.type==='multiple'){
  if(ans.some(a=>!answerOptions(q).includes(a)))return {error:'Choose from the available options.'};
  return {value:ans};
 }
 if(isChoice(q)){
  if(!answerOptions(q).includes(ans))return {error:'Choose from the available options.'};
  return {value:q.type==='rating'?Number(ans):ans};
 }
 if(q.type==='number'){
  const n=Number(ans);return Number.isFinite(n)?{value:n}:{error:'Enter a valid number.'};
 }
 if(q.type==='date'&&(control?.validity?.valid===false||!/^\d{4}-\d{2}-\d{2}$/.test(ans)))return {error:'Enter a valid date.'};
 if(q.type==='tel'&&(!/^\+?[\d ()-]+$/.test(ans)||ans.replace(/\D/g,'').length<3))return {error:'Enter a valid telephone number.'};
 return {value:ans};
}
function answerError(card,msg){
 card.classList.add('invalid-answer');
 const err=card.querySelector('.answer-error');err.hidden=false;err.textContent=msg;
 card.querySelectorAll('input,textarea').forEach(x=>x.setAttribute('aria-invalid','true'));
}
function resetAnswerError(card){
 card.classList.remove('invalid-answer');
 const err=card.querySelector('.answer-error');err.hidden=true;err.textContent='';
 card.querySelectorAll('input,textarea').forEach(x=>x.removeAttribute('aria-invalid'));
}
function myGuests(e,p){
 const rows=guestRows(e,p),active=e.status==='Published'&&e.allowGuests;
 return '<div class="toolbar"><h2>My guests ('+rows.length+(active?' / '+e.guestLimit:'')+')</h2>'+(active?addGuestButton(e,rows.length,'primary'):'')+'</div>'+
  '<p class="muted">'+(active?'Guests are optional. Complete a separate questionnaire for each guest.':'Guest registration is closed.')+'</p>'+
  (rows.map(g=>'<div class="q-card"><div class="toolbar"><strong>'+esc(g.fullName)+'</strong>'+(active?link('Edit guest','guest-answers','data-id="'+esc(g.guestNo)+'"'):'')+'</div>'+
   guestDetails(g)+e.questions.map(q=>'<p>'+esc(q.title)+' · '+esc(formatAnswer(g.answers?.[q.id]))+'</p>').join('')+'</div>').join('')||empty('No guests registered'));
}
function guestDialog(e,id){
 const host=invitation(e);
 if(isAdmin()||!e.allowGuests||e.status!=='Published'||host?.rsvp!=='Accepted')return;
 const rows=guestRows(e,host);
 if(!id&&rows.length>=e.guestLimit)return notify('Guest limit reached');
 const guest=id?rows.find(g=>String(g.guestNo)===id):{employeeId,guestNo:Math.max(0,...rows.map(g=>g.guestNo))+1,answers:{}};
 if(guest)answerDialog(e,false,guest);
}
function answerDialog(e,register=false,guest=null){
 const host=invitation(e),p=guest||host,adding=guest&&!e.guests.includes(guest);
 if(isAdmin()||!host||(!register&&host.rsvp!=='Accepted'))return;
 if(!guest&&!e.questions.length){if(register){p.rsvp='Accepted';p.reason='';commit('Invitation accepted')}else notify('No questions');return}
 const identity=guest?guestFields(guest):'';
 showModal(adding?'Add guest':guest?'Edit guest':'Registration questions',identity+'<p class="muted answer-intro">Please complete the required questions marked with an asterisk (*).</p>'+e.questions.map(q=>answerField(q,p)).join(''),fd=>{
  const answers={...p.answers};const cards=[...form.querySelectorAll('.answer-field')];let firstError=null;
  if(adding&&(!e.allowGuests||guestRows(e,host).length>=e.guestLimit)){modalError('Guest limit reached.');return false}
  let details;
  if(guest){
   const fullName=value(fd,'guestName'),age=value(fd,'guestAge'),gender=value(fd,'guestGender'),notes=value(fd,'guestNotes');
   const invalid=(name,message)=>{
    const control=$('#f-'+name);
    control.setCustomValidity(message);control.reportValidity();
    control.addEventListener('input',()=>control.setCustomValidity(''),{once:true});
    return false;
   };
   if(!fullName||fullName.length>120)return invalid('guestName','Enter a full name (up to 120 characters).');
   if(!age||!Number.isSafeInteger(Number(age))||Number(age)<0)return invalid('guestAge','Enter age in whole years, starting at 0.');
   if(!guestGenders.includes(gender))return invalid('guestGender','Select a gender option.');
   details={fullName,age:Number(age),gender,notes};
  }
  e.questions.forEach((q,i)=>{
   const card=cards[i];resetAnswerError(card);
   let error;

   if(!questionAvailable(q)){
    if((register||guest)&&q.required&&!hasAnswer(answers[q.id]))error='This required question is not currently open for answers.';
   }else{
    const result=readAnswer(q,fd,card.querySelector('input,textarea'));
    if(result.error)error=result.error;
    else if(result.skip)delete answers[q.id];
    else answers[q.id]=result.value;
   }
   if(error){answerError(card,error);firstError??=card;}
  });
  if(firstError){firstError.scrollIntoView({block:'center'});firstError.querySelector('input,textarea')?.focus({preventScroll:true});return false}
  e.questions.forEach(q=>{if(hasAnswer(p.answers?.[q.id])||hasAnswer(answers[q.id]))q.locked=true});
  if(guest)Object.assign(guest,details);
  if(adding){e.guests.push(guest);tab='Guests'}
  p.answers=answers;if(register){p.rsvp='Accepted';p.reason=''}commit(adding?'Guest added':guest?'Guest updated':register?'Invitation accepted':'Answers saved')
 },'Submit',true);
 form.noValidate=true;
 form.querySelectorAll('.answer-field').forEach(card=>{

  card.addEventListener('input',()=>resetAnswerError(card));
  card.querySelector('[data-clear-answer]')?.addEventListener('click',()=>{card.querySelectorAll('input[type=radio]').forEach(x=>x.checked=false);resetAnswerError(card)});
 });
}
function decline(e){const p=invitation(e);if(!p||hasAttended(e,employeeId))return;showModal('Decline invitation',field('Reason','reason','<textarea id="f-reason" name="reason" required></textarea>',true),fd=>{if(!value(fd,'reason')){modalError('Please enter a reason.');return false}p.rsvp='Declined';p.reason=value(fd,'reason');commit('Invitation declined')},'Submit')}

function addRound(e,r=null){
 if(!adminDetail()||!['Draft','Published'].includes(e.status))return;
 showModal(r?'Edit check-in round':'Add check-in round',
  fInput('Round name','name',r?.name,'text',true,'maxlength="64"')+
  fInput('Date','date',r?.date||e.date,'date',true,'min="'+esc(e.date)+'" max="'+esc(e.endDate||e.date)+'"')+
  '<div class="field-inline">'+fInput('Start time','start',r?.start,'time',true)+fInput('End time','end',r?.end,'time',true)+'</div>'+
  '<div class="notice">'+(r?'Editing keeps the round status and all check-ins.':'New rounds start closed. Times are for scheduling only. Open and close each round manually.')+'</div>',fd=>{
   if(!adminDetail()||!['Draft','Published'].includes(e.status))return false;
   const name=value(fd,'name'),date=value(fd,'date'),start=value(fd,'start'),end=value(fd,'end');
   if(!name){modalError('Round name is required.');return false}
   if(end<=start){modalError('End time must be after start time.');return false}
   if(date<e.date||date>(e.endDate||e.date)){modalError('Round date must be within the event.');return false}
   if(e.rounds.some(x=>x!==r&&x.name.toLowerCase()===name.toLowerCase())){modalError('A round with this name already exists.');return false}
   const target=r||{id:uid('R'),open:false,checkIns:{}};
   Object.assign(target,{name,date,start,end});
   if(!r)e.rounds.push(target);
   roundId=target.id;checkinFilter='All';rosterPage=0;employeeSearch='';
   commit(r?'Round updated':'Round added · Closed');
  },r?'Save':'Add round');
}

function results(e){
 const respondents=[...e.participants,...e.guests.filter(g=>accepted(e).some(p=>p.employeeId===g.employeeId))];
 const summary=e.questions.map(q=>{
  const responses=respondents.filter(p=>hasAnswer(p.answers?.[q.id]));
  const options=isChoice(q)?answerOptions(q):[];
  return '<div class="q-card"><b>'+esc(q.title)+'</b><div class="muted" style="margin:7px 0">Responses: '+responses.length+' · Guests: '+responses.filter(p=>p.fullName).length+'</div>'+(options.length?'<div>'+options.map(o=>esc(o)+': '+responses.filter(p=>Array.isArray(p.answers[q.id])?p.answers[q.id].includes(o):String(p.answers[q.id])===String(o)).length).join('<br>')+'</div>':'')+'</div>';
 }).join('');
 const rows=respondents.filter(p=>e.questions.some(q=>hasAnswer(p.answers?.[q.id]))).map(p=>'<tr><td>'+esc(emp(p.employeeId)?.name||p.employeeId)+'</td><td>'+esc(p.fullName||'—')+'</td>'+e.questions.map(q=>'<td>'+esc(formatAnswer(p.answers?.[q.id]))+'</td>').join('')+'</tr>').join('');
 showModal('Survey responses',(summary||empty('No questions'))+'<h2>Individual responses</h2>'+(rows?table(['Employee','Guest',...e.questions.map(q=>q.title)],rows):empty('No responses yet')),null,'',true);
}
// Files are mocked locally as data URLs. No actual upload or API call is performed.
const readFile=file=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(new Error('Unable to read '+file.name));r.readAsDataURL(file)});
function fileDialog(e,attachments=false){
 showModal(attachments?'Add attachments':'Upload media',field('Choose files','files','<input id="f-files" name="files" type="file" multiple required '+(attachments?'':'accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip"')+'>',true)+(attachments?'':uploadOptions(e))+'<p class="muted">Local demo files only. Maximum 2 MB per file.</p>',async fd=>{if(!attachments&&(!canUpload(e)||!validAlbum(e,value(fd,'album'))))return false;
 let files=fd.getAll('files').filter(f=>f.size&&f.name);if(!files.length){modalError('Choose at least one file.');return false}if(files.some(f=>f.size>2*1024*1024)){modalError('Use files up to 2 MB for this local demo.');return false}const items=await Promise.all(files.map(async f=>({id:uid('M'),title:f.name,name:f.name,data:await readFile(f),mime:f.type,type:f.type.startsWith('image/')?'image':f.type.startsWith('video/')?'video':'file',owner:actorId(),caption:'',tags:[],visibility:attachments?'published':uploadVisibility(e),albumId:value(fd,'album')})));if(attachments)e.attachments.push(...items);else e.media.push(...items);commit(items.length+' file(s) added')},'Upload')
}
function parseYouTube(raw){try{const u=new URL(raw);if(!['https:','http:'].includes(u.protocol))return null;const h=u.hostname.toLowerCase().replace(/^www\./,'').replace(/^m\./,'');let id=h==='youtu.be'?u.pathname.split('/')[1]:h==='youtube.com'||h==='youtube-nocookie.com'?u.pathname==='/watch'?u.searchParams.get('v'):['embed','shorts','live'].includes(u.pathname.split('/')[1])?u.pathname.split('/')[2]:null:null;return /^[\w-]{11}$/.test(id||'')?id:null}catch{return null}}
function youtubeDialog(e){
 showModal('Add YouTube URL',fInput('YouTube URL','url','','url',true,'placeholder="https://youtu.be/..."')+fInput('Video title','title','','text',true)+'<div id="yt-preview" class="notice">Paste a YouTube link to preview.</div>'+uploadOptions(e),fd=>{if(!canUpload(e)||!validAlbum(e,value(fd,'album')))return false;let id=parseYouTube(value(fd,'url'));if(!id){modalError('Enter a valid YouTube video URL.');return false}if(!value(fd,'title')){modalError('Enter a video title.');return false}e.media.push({id:uid('M'),type:'youtube',title:value(fd,'title'),videoId:id,owner:actorId(),caption:'',tags:[],visibility:uploadVisibility(e),albumId:value(fd,'album')});commit('YouTube link added')},'Add to gallery');
 const update=()=>{const id=parseYouTube($('#f-url').value);$('#yt-preview').innerHTML=id?'<div class="row">'+preview({type:'youtube',title:''})+'<div>Video preview<br><b>'+esc($('#f-title').value||'YouTube video')+'</b><br><span class="muted">YouTube · '+id+'</span></div></div>':'Paste a valid YouTube link to preview.';const thumb=$('#yt-preview .media-preview');if(thumb){thumb.style.width='160px';thumb.style.flexShrink='0'}};
 $('#f-url').addEventListener('input',update);$('#f-title').addEventListener('input',update)
}
let viewer={eventId:null,ids:[],index:0};
function openViewer(e,m){
 if(!canSeeEvent(e)||!canViewMedia(m))return;
 const items=route==='photos'?personalMedia(e):visibleMedia(e);
 const ids=items.map(x=>x.id),index=ids.indexOf(m.id);
 if(index<0)return;
 viewer={eventId:e.id,ids,index};
 drawViewer();
}
function drawViewer(){
 const {e,m}=currentMedia();
 if(!e||!m||!canSeeEvent(e)||!canViewMedia(m)){closeModal();return}
 const manage=canManageMedia(m),canTag=canTagMedia(e,m);
 const taggedOnly=!manage&&m.type==='image'&&m.tags?.includes(employeeId);
 const item=m.type==='image'&&m.data?'<img alt="'+esc(m.title)+'" src="'+esc(m.data)+'">':m.type==='video'&&m.data?'<video controls src="'+esc(m.data)+'"></video>':m.type==='youtube'&&m.videoId?'<div style="width:100%">'+preview(m,'play-youtube','data-id="'+esc(m.videoId)+'"')+'<div class="center" style="padding:8px"><a target="_blank" rel="noopener noreferrer" href="https://www.youtube.com/watch?v='+esc(m.videoId)+'">Open in YouTube &#8599;</a></div></div>':preview(m);
 const navigation=(viewer.index>0?'<button type="button" class="nav-arrow prev" data-action="previous" aria-label="Previous media">&#8249;</button>':'')+item+(viewer.index<viewer.ids.length-1?'<button type="button" class="nav-arrow next" data-action="next" aria-label="Next media">&#8250;</button>':'');
 const toolbar='<div class="media-viewer-info"><div class="muted">'+(viewer.index+1)+' / '+viewer.ids.length+' &middot; '+esc(e.title)+'</div><div class="media-viewer-uploader">Uploaded by <b>'+esc(uploaderName(m))+'</b>'+(isMediaOwner(m)?' <span class="subtle">(You)</span>':'')+(m.visibility==='pending'?' <span class="media-pending">Pending approval</span>':'')+'</div>'+(m.caption?'<p class="media-viewer-caption">'+esc(m.caption)+'</p>':'')+'</div>'+
 '<div class="toolbar media-viewer-actions"><div class="row">'+(canTag?btn('Tag people','tag'):'')+(m.data?btn('Download','download-media'):'')+'</div><div class="row">'+(isAdmin()&&m.visibility==='pending'?btn('Approve','approve-media','primary'):'')+
 (manage?btn('Edit details','edit-media')+btn('Delete','delete-media','danger'):'')+'</div></div>';
 showModal(m.title,'<div class="viewer" id="viewer-body">'+navigation+'</div>'+toolbar+
 (m.type==='image'?'<div class="tag-list">'+((m.tags||[]).map(id=>'<span class="tag">'+esc(emp(id)?.name||id)+'</span>').join('')||'<span class="muted">No people tagged</span>')+'</div>':'')+
 (taggedOnly?'<div class="muted">Only the uploader or an admin can delete this photo.</div>':''),null,'',true)
}
function currentMedia(){const e=db.events.find(x=>x.id===viewer.eventId);return {e,m:e?.media.find(x=>x.id===viewer.ids[viewer.index])}}
function editMedia(e,m){
 if(!canManageMedia(m)||!canViewMedia(m))return;
 const type=mediaType(m),originalVideo=m.videoId;
 const youtube=m.type==='youtube'?fInput('YouTube URL','media-url',m.videoId?'https://www.youtube.com/watch?v='+m.videoId:'','url',false,'placeholder="https://youtu.be/..."'):'';
 showModal('Edit media details','<p class="muted">'+esc(type)+' &middot; Uploaded by '+esc(uploaderName(m))+'</p>'+
 fInput('Title','media-title',m.title,'text',true,'maxlength="160"')+
 field('Description (optional)','media-caption','<textarea id="f-media-caption" name="media-caption" rows="3" maxlength="1000">'+esc(m.caption||'')+'</textarea>')+youtube+albumSelect(e,m.albumId)+
 (m.name&&m.type!=='youtube'?'<p class="subtle">Original file: '+esc(m.name)+'</p>':''),
 fd=>{
  if(!canManageMedia(m)||!validAlbum(e,value(fd,'album')))return false;
  const title=value(fd,'media-title'),caption=value(fd,'media-caption');
  if(!title){modalError('Enter a title.');return false}
  if(m.type==='youtube'){
   const raw=value(fd,'media-url');
   const id=raw?parseYouTube(raw):'';
   if(raw&&!id){modalError('Enter a valid YouTube video URL.');return false}
   if(!raw&&m.videoId){modalError('Keep or enter a valid YouTube video URL.');return false}
   m.videoId=id;
  }
  if(!isAdmin()&&approvalMode(e)!=='direct'&&(title!==m.title||caption!==(m.caption||'')||m.videoId!==originalVideo))m.visibility='pending';
  m.albumId=value(fd,'album');m.title=title;m.caption=caption;
  commit('Media details updated');
 },'Save');
}
function deleteMedia(e,m){
 if(!e||!canManageMedia(m)||!e.media.includes(m))return;
 confirmModal('Delete media','Delete “'+m.title+'” from the gallery for everyone?',()=>{
  const index=e.media.indexOf(m);
  if(index<0||!canManageMedia(e.media[index])){
   modalError('This item is unavailable or you no longer have permission to delete it.');
   return false;
  }
  e.media.splice(index,1);commit('Media removed')
 },'Delete');
}
function tagPeople(e,m){
 if(!canTagMedia(e,m))return;
 const acceptedIds=new Set(accepted(e).map(p=>p.employeeId));
 const employees=db.employees.filter(person=>acceptedIds.has(person.id));
 const initial=m.tags||[];
 const hint='Only employees who accepted this event can be tagged. Check-in is optional.';
 if(!employees.length&&!initial.length){
  showModal('Tag people',empty('No employees have accepted this event yet.',hint));
  return;
 }
 employeePicker({
  title:'Tag people',actionLabel:'Save',employees,initial,
  hint:hint+(initial.some(id=>!acceptedIds.has(id))?' Saving will remove tags for employees who have not accepted.':''),
  onApply(ids){
   if(!canTagMedia(e,m))return false;
   const current=new Set(accepted(e).map(p=>p.employeeId));
   m.tags=ids.filter(id=>current.has(id));
   commit(m.tags.length?'People tagged':'Tags removed');
  }
 });
}
// ZIP store mode keeps original bytes and works offline in the standalone demo.
function exportEvent(e){
 const people=accepted(e),arrivals=attended(e),totals=attendanceTotals(e);
 const guestCount=p=>guestRows(e,p).length;
 const present=p=>arrivals.has(p.employeeId);
 const info=p=>[p.employeeId,emp(p.employeeId)?.name||''];
 const timestamp=raw=>{
  if(!raw)return '';
  const d=new Date(raw);
  return d.toLocaleDateString('sv-SE')+' '+d.toLocaleTimeString('en-GB',{hour12:false});
 };
 const {employees,arrived,registered,actual}=totals;
 const sheets=[
  ['Summary',[['Event metric','Value'],['Event',e.title],['Event ID',e.id],['Status',e.status],['Date',e.date],['Venue',e.venue],
   ['Exported',timestamp(new Date())],['Time zone',Intl.DateTimeFormat().resolvedOptions().timeZone],
   ['Invited',e.participants.filter(p=>p.rsvp!=='Not sent').length],
   ...['Not sent','Pending','Declined'].map(s=>[s,e.participants.filter(p=>p.rsvp===s).length]),
   ['Maximum guests per employee',e.allowGuests?e.guestLimit:0],['Registered employees',employees],['Registered guests',registered],['Registered total',employees+registered],
   ['Employees attended',arrived],['Guests attended',actual??'Not recorded'],['Total attended',actual===null?'Not recorded':arrived+actual]]],
  ['Registered',[['Employee ID','Employee name','Guests registered','Party size','Attended','Guests present','Rounds attended'],
   ...people.map(p=>[...info(p),guestCount(p),1+guestCount(p),present(p)?'Yes':'No',present(p)?actualGuests(e,p)??'Not recorded':0,e.rounds.filter(r=>r.checkIns[p.employeeId]).length])]],
  ['Invitations',[['Employee ID','Employee name','RSVP','Reason'],...e.participants.map(p=>[...info(p),p.rsvp,p.reason])]],
  ['Guests',[['Host ID','Host name','Guest no.','Guest name','Age','Gender','Notes'],...people.flatMap(p=>guestRows(e,p).map(g=>[...info(p),g.guestNo,g.fullName,g.age,g.gender,g.notes]))]],
  ['Questions',[['Question ID','Question','Type','Required','Choices','Opens','Closes'],...e.questions.map(q=>[q.id,q.title,typeNames[q.type],q.required?'Yes':'No',(q.options||[]).join(' | '),q.start,q.end])]],
  ['Answers',[['Employee ID','Employee name','Respondent','Guest no.','Guest name',...e.questions.map(q=>q.title)],
   ...people.flatMap(p=>[p,...guestRows(e,p)].map(x=>[...info(p),x===p?'Employee':'Guest',x.guestNo,x.fullName,...e.questions.map(q=>hasAnswer(x.answers?.[q.id])?formatAnswer(x.answers[q.id]):'')]))]],
  ['Rounds',[['Round ID','Round','Date','Start','End','Status','Checked in','Waiting'],...e.rounds.map(r=>{
   const n=people.filter(p=>r.checkIns[p.employeeId]).length;
   return [r.id,r.name,r.date,r.start,r.end,r.open?'Open':'Closed',n,employees-n];
  })]],
  ['Check-ins',[['Employee ID','Employee name','Round ID','Round','Round date','Status','Check-in time (local)'],
   ...e.rounds.flatMap(r=>people.map(p=>[...info(p),r.id,r.name,r.date,r.checkIns[p.employeeId]?'Checked in':'Waiting',timestamp(r.checkIns[p.employeeId])]))]]
 ];
 const url=URL.createObjectURL(excelWorkbook(sheets));
 download(url,e.title+' - '+e.date+'.xlsx');
 setTimeout(()=>URL.revokeObjectURL(url),60000);
}

// Minimal offline OOXML workbook. User text is always an inline string, never a formula.
function excelWorkbook(sheets){
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
 const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const pkg='http://schemas.openxmlformats.org/package/2006';
 const mime='application/vnd.openxmlformats-officedocument.spreadsheetml';
 const files=[];
 const add=(path,xml)=>files.push({path,xml:'<?xml version="1.0" encoding="UTF-8"?>'+xml});
 const relationships=items=>'<Relationships xmlns="'+pkg+'/relationships">'+items.map(([type,path],i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/'+type+'" Target="'+path+'"/>').join('')+'</Relationships>';
 const parts=[['workbook','sheet.main'],['styles','styles'],...sheets.map((_,i)=>['worksheets/sheet'+(i+1),'worksheet'])];
 add('[Content_Types].xml','<Types xmlns="'+pkg+'/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+parts.map(([path,type])=>'<Override PartName="/xl/'+path+'.xml" ContentType="'+mime+'.'+type+'+xml"/>').join('')+'</Types>');
 add('_rels/.rels',relationships([['officeDocument','xl/workbook.xml']]));
 add('xl/_rels/workbook.xml.rels',relationships([...sheets.map((_,i)=>['worksheet','worksheets/sheet'+(i+1)+'.xml']),['styles','styles.xml']]));
 add('xl/workbook.xml','<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+sheets.map(([name],i)=>'<sheet name="'+esc(name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>');
 add('xl/styles.xml','<styleSheet xmlns="'+ns+'">'+
  '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts>'+
  '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF354A5F"/></patternFill></fill></fills>'+
  '<borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'+
  '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"><alignment vertical="center" wrapText="1"/></xf></cellXfs>'+
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
 const column=n=>n>26?column(Math.floor((n-1)/26))+String.fromCharCode(65+(n-1)%26):String.fromCharCode(64+n);
 const clean=v=>esc(String(v??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'').slice(0,32767));
 sheets.forEach(([,rows],i)=>{
  const cols=rows[0].map((h,j)=>{
   const width=rows.reduce((w,r)=>Math.max(w,Math.min(54,String(r[j]??'').length+4)),Math.min(54,Math.max(15,h.length+6)));
   return '<col min="'+(j+1)+'" max="'+(j+1)+'" width="'+width+'" customWidth="1"/>';
  }).join('');
  const data=rows.map((row,y)=>'<row r="'+(y+1)+'"'+(y?'':' ht="32" customHeight="1"')+'>'+row.map((v,x)=>{
   const cell='<c r="'+column(x+1)+(y+1)+'" s="'+(y?0:1)+'"';
   return typeof v==='number'?cell+'><v>'+v+'</v></c>':cell+' t="inlineStr"><is><t xml:space="preserve">'+clean(v)+'</t></is></c>';
  }).join('')+'</row>').join('');
  add('xl/worksheets/sheet'+(i+1)+'.xml','<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+cols+'</cols><sheetData>'+data+'</sheetData><autoFilter ref="A1:'+column(rows[0].length)+rows.length+'"/></worksheet>');
 });
 return zipArchive(files,mime+'.sheet');
}
function mediaZip(files){return zipArchive(files)}
function zipArchive(files,mime='application/zip'){
 const records=[],directory=[],encoder=new TextEncoder(),names=new Set();
 let offset=0;
 const now=new Date(),date=((now.getFullYear()-1980)<<9)|((now.getMonth()+1)<<5)|now.getDate();
 const time=(now.getHours()<<11)|(now.getMinutes()<<5)|(now.getSeconds()>>1);
 for(const file of files){
  const base=(file.name||file.title||file.path).replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').replace(/[. ]+$/,'')||'file';
  const dot=base.lastIndexOf('.')>0?base.lastIndexOf('.'):base.length;
  let name=base;
  for(let n=2;names.has(name.toLowerCase());n++)name=base.slice(0,dot)+' ('+n+')'+base.slice(dot);
  names.add(name.toLowerCase());
  const filename=encoder.encode(file.path||name);
  const bytes=file.path?encoder.encode(file.xml):Uint8Array.from(atob(file.data.split(',')[1]),c=>c.charCodeAt(0));
  let crc=-1;
  for(const byte of bytes){
   crc^=byte;
   for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  const local=new DataView(new ArrayBuffer(30));
  local.setUint32(0,0x04034b50,true);
  local.setUint16(4,20,true);
  local.setUint16(6,0x800,true); // UTF-8 filename
  local.setUint16(10,time,true);
  local.setUint16(12,date,true);
  local.setUint32(14,~crc,true);
  local.setUint32(18,bytes.length,true);
  local.setUint32(22,bytes.length,true);
  local.setUint16(26,filename.length,true);
  records.push(local,filename,bytes);
  const entry=new DataView(new ArrayBuffer(46));
  entry.setUint32(0,0x02014b50,true);
  entry.setUint16(4,20,true);
  new Uint8Array(entry.buffer).set(new Uint8Array(local.buffer,4),6);
  entry.setUint32(42,offset,true);
  directory.push(entry,filename);
  offset+=30+filename.length+bytes.length;
 }
 const end=new DataView(new ArrayBuffer(22));
 end.setUint32(0,0x06054b50,true);
 end.setUint16(8,files.length,true);
 end.setUint16(10,files.length,true);
 end.setUint32(12,directory.reduce((sum,part)=>sum+part.byteLength,0),true);
 end.setUint32(16,offset,true);
 return new Blob([...records,...directory,end],{type:mime});
}
function downloadSelected(e){
 const ids=new Set([...document.querySelectorAll('#media-selection input:checked')].map(b=>b.value));
 const files=visibleMedia(e).filter(m=>ids.has(m.id)&&m.data);
 if(!files.length)return;
 if(files.length===1)return download(files[0].data,files[0].name||files[0].title);
 const url=URL.createObjectURL(mediaZip(files));
 download(url,e.title+'.zip');
 setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function download(data,name){const a=document.createElement('a');a.href=data;a.download=name;document.body.append(a);a.click();a.remove()}
function help(){showModal('Demo guide','<ol class="stack"><li><b>Admin</b> → Manage Events → Customer Service Workshop (Draft). Add check-in rounds, questions, agenda and invite employees.</li><li>Publish / Send invitations. Switch to <b>Employee</b> (choose an invited employee). Open My Invitations and accept after answering required questions. If enabled, use Guests to add each guest and answer on their behalf.</li><li>Switch back to Admin → Manage Events → Live Check-in. Choose a round, Open / Close, Check in or Undo. A person can check in once in each round.</li><li>Gallery: select files or add a YouTube link. Preview media, tag employees, approve uploads and use My Photos.</li><li>Statistics: review RSVP, unique attendance, round counts and questionnaire answers.</li></ol><p class="muted">All events, uploads and invitations are simulated locally. Reset demo data restores the original JSON.</p>',null,'',true)}

// Delegated actions use IDs, so the DOM is always regenerated from JSON state.
async function act(a,b){
 const e=event(),id=b.dataset.id,ix=Number(b.dataset.index),r=e?.rounds.find(x=>x.id===roundId),admin=adminDetail();
 switch(a){
 case 'nav':go(b.dataset.value);break;
 case 'open':openEvent(id);break;
 case 'back':go(detailFrom,true);break;
 case 'filter':filter=b.dataset.value;render();break;
 case 'filter-people':filterPeople();break;
 case 'clear-people':setPeopleFilter([]);break;
 case 'photo-mode':if(route==='photos'&&['tagged','uploads'].includes(b.dataset.value)){photoMode=b.dataset.value;photoFilter='all';renderPhotos()}break;
 case 'tab':tab=b.dataset.value;roundId=null;employeeSearch='';checkinFilter='All';rosterPage=0;render();break;
 case 'create':if(isAdmin())editEvent();break;
 case 'edit-event':if(admin)editEvent(e);break;
 case 'edit-settings':if(admin&&e.status!=='Cancelled')editSettings(e);break;
 case 'toggle-settings':if(isAdmin()){
  const panel=$('#event-options');panel.hidden=!panel.hidden;
  b.setAttribute('aria-expanded',String(!panel.hidden));
  if(!panel.hidden)$('#f-access').focus();
 }break;
 case 'add-guest':guestDialog(e);break;
 case 'guest-answers':guestDialog(e,id);break;
 case 'complete-event':if(admin&&e.status==='Published')confirmModal('Complete event','Mark the event as completed and close all check-in rounds?',()=>{e.status='Completed';e.rounds.forEach(r=>r.open=false);commit('Event completed')},'Complete');break;
 case 'cancel-event':if(admin&&['Draft','Published'].includes(e.status))confirmModal('Cancel event','Cancel this event and close all check-in rounds?',()=>{e.status='Cancelled';e.rounds.forEach(r=>r.open=false);commit('Event cancelled')},'Cancel event');break;
 case 'edit-info':if(admin)editInfo(e);break;
 case 'add-agenda':if(admin)addAgenda(e);break;
 case 'remove-agenda':if(admin)confirmModal('Remove agenda','Remove this agenda item?',()=>{e.agenda.splice(ix,1);commit('Agenda removed')},'Remove');break;
 case 'attachments':if(admin)fileDialog(e,true);break;
 case 'download-attachment':download(e.attachments[ix].data,e.attachments[ix].name);break;
 case 'remove-attachment':if(admin)confirmModal('Remove attachment','Remove this demo attachment?',()=>{e.attachments.splice(ix,1);commit('Attachment removed')},'Remove');break;
 case 'copy-questions':if(admin&&['Draft','Published'].includes(e.status))copyQuestions(e);break;
 case 'add-question':if(admin)questionDialog(e);break;
 case 'edit-question':if(admin&&!questionLocked(e,id))questionDialog(e,e.questions.find(q=>q.id===id));break;
 case 'delete-question':if(admin&&!questionLocked(e,id))confirmModal('Delete question','Delete this question?',()=>{e.questions=e.questions.filter(q=>q.id!==id);commit('Question deleted')},'Delete');break;
 case 'view-guests':if(admin)viewGuests(e,id);break;
 case 'invite':if(admin&&['Draft','Published'].includes(e.status))inviteDialog(e);break;
 case 'remind':if(admin)notify('Reminder sent to '+e.participants.filter(p=>p.rsvp==='Pending').length+' employees (demo)');break;
 case 'publish':if(admin)publish(e);break;
 case 'accept':if(e?.status==='Published')answerDialog(e,true);break;
 case 'answer':if(e?.status==='Published')answerDialog(e,false);break;
 case 'decline':if(e?.status==='Published')decline(e);break;
 case 'add-round':if(admin)addRound(e);break;
 case 'edit-round':if(admin&&r)addRound(e,r);break;
 case 'export-excel':if(admin)exportEvent(e);break;
 case 'ci-next':case 'ci-prev':if(admin&&r){rosterPage=Math.max(0,rosterPage+(a==='ci-next'?1:-1));refreshRoster()}break;
 case 'checkin-filter':if(admin){rosterPage=0;checkinFilter=b.dataset.value;render()}break;
 case 'edit-guest-count':if(admin)checkInEmployee(e,r,id,true);break;
 case 'select-round':roundId=id;employeeSearch='';render();break;
 case 'toggle-round':if(admin&&r&&e.status==='Published'){r.open=!r.open;commit('Registration '+(r.open?'opened':'closed'))}break;
 case 'check-in':if(admin)checkInEmployee(e,r,id);break;
 case 'undo':if(canOperateRound(e,r)&&r.checkIns[id]){delete r.checkIns[id];if(!hasAttended(e,id)){const p=e.participants.find(x=>x.employeeId===id);if(p)delete p.guestActualQty}commit('Check-in undone')}break;
 case 'results':if(admin)results(e);break;
 case 'select-media':if(e&&tab==='Gallery'&&canSeeEvent(e))selectMedia(e);break;
 case 'download-selected':if(e&&tab==='Gallery'&&canSeeEvent(e))downloadSelected(e);break;
 case 'move-selected':if(e&&tab==='Gallery'&&canSeeEvent(e))moveSelected(e);break;
 case 'cancel-selection':render();break;
 case 'open-album':if(e&&validAlbum(e,id)){albumId=id;render()}break;
 case 'new-album':if(admin)editAlbum(e);break;
 case 'rename-album':if(admin&&albumId)editAlbum(e,e.albums.find(x=>x.id===albumId));break;
 case 'remove-album':if(admin&&albumId)removeAlbum(e,e.albums.find(x=>x.id===albumId));break;
 case 'upload':if(canUpload(e))fileDialog(e);break;
 case 'youtube':if(canUpload(e))youtubeDialog(e);break;
 case 'view-media':{let ev=db.events.find(x=>x.id===b.dataset.event),m=ev?.media.find(x=>x.id===id);if(m&&canSeeEvent(ev)&&canViewMedia(m))openViewer(ev,m);break}
 case 'previous':if(viewer.index>0){viewer.index--;drawViewer()}break;
 case 'next':if(viewer.index<viewer.ids.length-1){viewer.index++;drawViewer()}break;
 case 'play-youtube':if(/^[\w-]{11}$/.test(id)){b.outerHTML='<iframe title="YouTube player" src="https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1" allow="autoplay;encrypted-media;picture-in-picture" allowfullscreen></iframe>'}break;
 case 'tag':{let {e,m}=currentMedia();if(e&&m&&canTagMedia(e,m))tagPeople(e,m);break}
 case 'download-media':{let {m}=currentMedia();if(m?.data&&canViewMedia(m))download(m.data,m.name||m.title);break}
 case 'approve-media':{let {m}=currentMedia();if(isAdmin()&&m?.visibility==='pending'){m.visibility='published';commit('Media approved');drawViewer()}break}
 case 'edit-media':{let {e,m}=currentMedia();if(e&&canManageMedia(m))editMedia(e,m);break}
 case 'delete-media':{const {e,m}=currentMedia();deleteMedia(e,m);break}
 case 'close-modal':closeModal();break;
 }
}
document.addEventListener('click',async ev=>{const b=ev.target.closest('button[data-action]');if(!b||b.disabled)return;try{await act(b.dataset.action,b)}catch(err){notify('Demo error: '+err.message);console.error(err)}});
document.addEventListener('input',ev=>{if(ev.target.id==='event-search'){search=ev.target.value;$('#event-list').innerHTML=eventCards()}else if(ev.target.id==='employee-search'){employeeSearch=ev.target.value;rosterPage=0;refreshRoster()}});
document.addEventListener('change',ev=>{if(ev.target.id==='role'){if(!isAdmin())lastEmployee=employeeId;role=ev.target.value;employeeId=isAdmin()?'EMP005':lastEmployee;go(role==='admin'?'manage':'events')}else if(ev.target.id==='employee'){employeeId=ev.target.value;go('invitations')}else if(ev.target.id==='round-select'){roundId=ev.target.value;employeeSearch='';checkinFilter='All';rosterPage=0;render()}else if(ev.target.id==='photo-filter'){photoFilter=ev.target.value;renderPhotos()}else if(ev.target.id==='event-year'){eventYear=ev.target.value;render();$('#event-year').focus()}});
$('#menu').addEventListener('click',()=>$('#sidebar').classList.toggle('collapsed'));
$('#help').addEventListener('click',help);
$('#notifications').addEventListener('click',()=>{const pending=db.events.filter(e=>e.status==='Published'&&invitation(e)?.rsvp==='Pending');showModal('Notifications',pending.length?pending.map(e=>'<div class="q-card">'+esc(e.title)+'<div class="muted">Invitation awaiting response</div></div>').join(''):empty('No pending invitations'))});
$('#reset').addEventListener('click',()=>confirmModal('Reset demo data','Restore the original mock JSON? All locally created demo changes will be cleared.',()=>{db=JSON.parse(JSON.stringify(seed));try{localStorage.removeItem(KEY)}catch{}role='admin';employeeId='EMP005';lastEmployee='EMP001';go('manage');notify('Demo reset')},'Reset'));
async function init(){
 try{const embedded=$('#mock-json');seed=embedded?JSON.parse(embedded.textContent):null;if(!seed){const res=await fetch('./mock-data.json');if(!res.ok)throw Error('Unable to load mock JSON');seed=await res.json()}
 try{db=JSON.parse(localStorage.getItem(KEY))||JSON.parse(JSON.stringify(seed));if(!Array.isArray(db.events)||!Array.isArray(db.employees))throw Error()}catch{db=JSON.parse(JSON.stringify(seed))}
 // Earlier versions marked draft invitees as pending before publication.
 for(const e of db.events){
  // Supply the example once for older demo saves without replacing custom questions.
  if(e.id==='EV003'&&!e.sportsQuestionsSeeded){
   if(!e.questions.length&&e.title==='Company Sports Day')e.questions=structuredClone(seed.events.find(x=>x.id===e.id).questions);
   e.sportsQuestionsSeeded=true;
  }
  // Retire the old count question without discarding saved answers or names.
  const legacy=q=>q.type==='guest'||(e.id==='EV001'&&q.id==='Q-NUMBER'&&q.title==='How many guests might you bring?');
  e.guests??=[];
  e.guestLimit??=Math.max(defaultGuestLimit,minimumGuestLimit(e));
  e.allowGuests??=e.questions.some(legacy)||e.guests.length>0;
  e.questions=e.questions.filter(q=>!legacy(q));
  for(const m of e.media)if(m.owner==='ADMIN')m.owner='EMP005';
  if(e.status==='Draft')e.participants.forEach(p=>{if(p.rsvp==='Pending')p.rsvp='Not sent'});
 }
 if(!Array.isArray(db.teams))db.teams=JSON.parse(JSON.stringify(seed.teams||[]));
 db.employees.forEach(person=>{if(!person.primaryProjectId){const base=seed.employees.find(x=>x.id===person.id);if(base?.primaryProjectId)person.primaryProjectId=base.primaryProjectId}});
 render();if(innerWidth<=680)$('#sidebar').classList.add('collapsed');
 }catch(err){app.innerHTML='<div class="content"><h2>Unable to load demo</h2><p>'+esc(err.message)+'</p><p>Open CompanyEventsDemo.html directly, or start a local HTTP server from the source folder.</p></div>'}
}
init();
