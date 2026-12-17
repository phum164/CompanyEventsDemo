'use strict';
// Dependency-free UI. Each event owns its questions, invitations, check-in rounds,
// media and agenda. A round's checkIns maps employee IDs to arrival timestamps.
const $ = (s, root=document) => root.querySelector(s);
const app = $('#app'), dialog = $('#dialog'), form = $('#modal-form');
const KEY = 'company-events-demo-v1';
let seed, db, route='events', role='admin', employeeId='EMP001', eventId=null, tab='Information', filter='All', search='', roundId=null, employeeSearch='', photoFilter='all', photoMode='tagged', viewerIndex=0, modalSubmit=null, toastTimer;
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
let detailFrom='events';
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
 route=r;eventId=null;employeeSearch='';roundId=null;render()
}
function openEvent(id,from=route){eventId=id;route='detail';detailFrom=from==='manage'?'manage':from==='invitations'?'invitations':'events';tab='Information';roundId=null;employeeSearch='';galleryFilter=new Set(peopleFilter);render()}
function header(title,actions='',back=false){return '<div class="page-header"><div>'+(back?link('‹','back','aria-label="Back"'):'')+'</div><h1>'+esc(title)+'</h1><div class="header-actions">'+actions+'</div></div>'}
function renderNav(){
 const items=[['events','▣','Events'],['invitations','✉','My Invitations'],['photos','▧','My Photos'],...(isAdmin()?[['manage','⚙','Manage Events']]:[])];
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
 return db.events.filter(e=>route==='manage'||(e.status!=='Draft'&&e.status!=='Cancelled'&&(route!=='invitations'||invitation(e))));
}
function listItems(){
 let list=availableEvents().filter(matchesYear);
 if(peopleFilter.size)list=list.filter(e=>e.media.some(m=>canViewMedia(m)&&matchesPeople(m,peopleFilter)));
 if(filter==='Upcoming')list=list.filter(e=>!isCompleted(e)&&e.status!=='Cancelled');
 if(filter==='Past')list=list.filter(isCompleted);
 const s=search.toLowerCase();return list.filter(e=>(e.title+' '+e.venue).toLowerCase().includes(s));
}
function eventCards(){return listItems().map(e=>'<button class="event-card" data-action="open" data-id="'+esc(e.id)+'"><span class="venue">'+esc(e.venue)+'</span><div class="title">'+esc(e.title)+'</div><div class="bottom"><span class="date">'+esc(fmtDate(e))+'</span>'+status(eventStatus(e))+'</div><span class="chevron">›</span></button>').join('')||empty('No events found')}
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
 const tabs=admin?['Information','Questionnaire','Participants','Live Check-in','Gallery','Statistics']:['Information',...(p?.rsvp==='Accepted'&&e.questions.length?['Questionnaire']:[]),'Gallery'];
 if(!tabs.includes(tab))tab='Information';
 const actions=admin?link('Edit event','edit-event',disabled(e.status==='Cancelled'))+(e.status==='Draft'?link('Publish / Send invitations','publish'):''):'';
 const content=tab==='Information'?information(e,admin):tab==='Questionnaire'?questions(e,admin):tab==='Participants'?participants(e):tab==='Live Check-in'?checkin(e):tab==='Gallery'?gallery(e):statistics(e);
 app.innerHTML=header(e.title,actions,true)+'<div class="content detail"><div class="event-meta">'+status(admin?e.status:isCompleted(e)?'Past event':p?.rsvp==='Accepted'?'Attending':e.status)+'<br>'+esc(fmtDate(e))+'<br>'+esc(e.venue)+'</div><div class="tabs" role="tablist">'+tabs.map(t=>'<button role="tab" aria-selected="'+(t===tab)+'" class="'+(t===tab?'active':'')+'" data-action="tab" data-value="'+esc(t)+'">'+esc(t)+'</button>').join('')+'</div><section class="tab-body">'+content+'</section></div>';
}
function renderInvitation(e,p){
 const title=p?.rsvp==='Declined'?'Invitation declined':p?'Awaiting your response':'You are not invited to this event';
 app.innerHTML=header(e.title,'',true)+'<div class="content"><div class="invite-block"><h2 class="invitation-title">Event invitation</h2>'+status(title)+ '<p class="muted">When: '+esc(fmtDate(e))+'<br>Venue: '+esc(e.venue)+'</p><p>'+esc(e.description)+'</p>'+(p?'<p>Please let us know whether you can attend.</p>'+btn('Accept invitation','accept','primary')+' '+btn('Decline invitation','decline','',disabled(p.rsvp==='Declined'))+(p.reason?'<p>Reason: '+esc(p.reason)+'</p>':''):'')+'</div></div>';
}
function information(e,admin){
 const agenda=Object.entries(Object.groupBy?Object.groupBy(e.agenda,a=>a.date):e.agenda.reduce((o,a)=>((o[a.date]??=[]).push(a),o),{})).map(([date,rows])=>'<div class="agenda-date">'+esc(new Date(date+'T12:00:00').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'}))+'</div>'+table(['Time','Activity',...(admin?['Action']:[])],rows.map(a=>'<tr><td>'+esc(a.time)+'</td><td>'+esc(a.activity)+'</td>'+(admin?'<td>'+link('Remove','remove-agenda','data-index="'+e.agenda.indexOf(a)+'"')+'</td>':'')+'</tr>').join(''))).join('');
 const p=invitation(e);
 return (admin?btn('Edit','edit-info'):'')+(!admin&&p?.rsvp==='Accepted'&&e.status==='Published'&&!hasAttended(e,employeeId)?' '+btn('Cancel attendance','decline'):'')+'<p>'+esc(e.description||'No description')+'</p><div class="toolbar"><h2>Agenda</h2>'+(admin?btn('+ Add agenda','add-agenda'):'')+'</div>'+(agenda||empty('No agenda yet'))+'<div class="section-label">Arrival instructions</div><div class="muted">'+esc(e.arrival||'—')+'</div><div class="section-label">Dress code</div><div class="muted">'+esc(e.dress||'—')+'</div><div class="section-label">Attachments</div>'+(admin?btn('Add attachments','attachments'):'')+'<div style="margin-top:10px">'+(e.attachments.length?table(['File','Action'],e.attachments.map((a,i)=>'<tr><td>'+esc(a.name)+'</td><td>'+btn('Download','download-attachment','','data-index="'+i+'"')+(admin?' '+link('Remove','remove-attachment','data-index="'+i+'"'):'')+'</td></tr>').join('')):empty('No attachments yet'))+'</div>';
}
const typeNames={text:'Text (open-ended)',single:'Radio button (choose one)',multiple:'Checkbox (choose multiple)',rating:'Rating (1 to 5)',date:'Date',number:'Number',tel:'Telephone',yesno:'Yes or no'};
function questions(e,admin){
 if(!admin){let p=invitation(e);return '<div class="toolbar"><h2>My answers</h2>'+(e.status==='Published'?btn('Answer questions','answer'):'')+'</div>'+(e.questions.map(q=>'<div class="q-card">'+esc(q.title)+'<p class="muted">'+esc(formatAnswer(p?.answers?.[q.id]))+'</p></div>').join('')||empty('No questions'))}
 return '<div class="row" style="margin-bottom:12px">'+btn('+ Add question','add-question')+btn('Results','results')+'</div>'+(e.questions.map(q=>'<div class="q-card"><div>'+esc(q.title)+'</div><p class="muted">'+esc(typeNames[q.type])+'</p><p class="subtle">'+(q.required?'Required':'Optional')+'</p>'+((q.start||q.end)?'<p class="subtle">'+esc((q.start||'Any time')+' – '+(q.end||'No deadline'))+'</p>':'')+((q.options||[]).length?'<div class="q-choices">'+q.options.map(o=>esc(o)).join('<br>')+'</div>':'')+'<div class="row">'+btn('Edit','edit-question','mini','data-id="'+q.id+'"'+disabled(questionLocked(e,q.id)))+btn('Delete','delete-question','mini','data-id="'+q.id+'"'+disabled(questionLocked(e,q.id)))+'</div></div>').join('')||empty('No questions yet'));
}
function participants(e){return '<div class="stack"><div><div class="row">'+btn('Invite employees','invite')+'</div><div class="row" style="margin-top:6px">'+btn('Send reminder','remind','',disabled(e.status!=='Published'||!e.participants.some(p=>p.rsvp==='Pending')))+ '</div></div>'+table(['Employee','RSVP','Reason'],e.participants.map(p=>'<tr><td>'+esc(emp(p.employeeId)?.name||p.employeeId)+'</td><td>'+status(p.rsvp)+'</td><td>'+esc(p.reason||'')+'</td></tr>').join('')||cellEmpty(3))+'</div>'}
function checkin(e){
 let r=e.rounds.find(r=>r.id===roundId)||e.rounds[0];roundId=r?.id||null;
 const eligible=accepted(e);
 const rounds=e.rounds.length?'<div class="table-wrap"><table class="round-table"><thead><tr><th>Round</th><th>Date</th><th>Check-in time</th><th>Status</th><th>Checked in</th></tr></thead><tbody>'+e.rounds.map(x=>'<tr class="'+(r?.id===x.id?'selected':'')+'"><td>'+link(x.name,'select-round','data-id="'+x.id+'"')+'</td><td>'+esc(x.date)+'</td><td>'+esc(x.start+' – '+x.end)+'</td><td>'+status(x.open?'Open':'Closed')+'</td><td>'+Object.keys(x.checkIns).length+' / '+eligible.length+'</td></tr>').join('')+'</tbody></table></div>':table(['Round','Date','Check-in time','Status','Checked in'],'<tr><td colspan="5">'+empty('No check-in rounds yet','Select + Add round to set the first check-in time.')+'</td></tr>');
 const allow=e.status==='Published';
 return '<div class="toolbar"><h2>Check-in rounds</h2>'+btn('+ Add round','add-round','',disabled(e.status==='Completed'||e.status==='Cancelled'))+'</div>'+rounds+'<section class="section-gap"><div class="toolbar"><h2>Registration counter</h2>'+(r?'<div class="row"><select id="round-select" aria-label="Check-in round">'+e.rounds.map(x=>opt(x.id,x.name+' · '+x.start+' – '+x.end,r.id)).join('')+'</select>'+btn('Open / Close','toggle-round','',disabled(!allow))+'</div>':'')+'</div><div class="muted">Registration '+(r?.open&&allow?'open':'closed')+'</div><div class="search counter-search"><input id="employee-search" aria-label="Search employees" placeholder="Employee name or ID" value="'+esc(employeeSearch)+'"'+disabled(!r)+'></div>'+table(['Employee','RSVP','Arrival','Action'],employeeRows(e,r))+'</section>';
}
function employeeRows(e,r){let list=r?accepted(e).filter(p=>(emp(p.employeeId)?.name+' '+p.employeeId).toLowerCase().includes(employeeSearch.toLowerCase())):[];return list.map(p=>{const at=r.checkIns[p.employeeId];return '<tr><td><strong>'+esc(emp(p.employeeId)?.name||p.employeeId)+'</strong><div class="muted">'+esc(p.employeeId)+'</div></td><td>Accepted</td><td>'+esc(at?new Date(at).toLocaleString('en-GB',{hour12:false}):'')+'</td><td>'+btn(at?'Undo':'Check in',at?'undo':'check-in','mini','data-id="'+p.employeeId+'"'+disabled(e.status!=='Published'||!r.open))+'</td></tr>'}).join('')||cellEmpty(4)}
function statistics(e){
 const unsent=e.participants.filter(p=>p.rsvp==='Not sent').length;
 const counts={
  Invited:e.participants.length-unsent,
  ...(e.status==='Draft'||unsent?{'Not sent':unsent}:{}),
  Accepted:accepted(e).length,
  ...(e.status==='Draft'?{}:{Pending:e.participants.filter(p=>p.rsvp==='Pending').length}),
  Declined:e.participants.filter(p=>p.rsvp==='Declined').length,
  'Actual attendance':attended(e).size,
  'Accepted not arrived':accepted(e).filter(p=>!hasAttended(e,p.employeeId)).length
 };
 return '<div class="stats">'+Object.entries(counts).map(([k,v])=>esc(k)+': <b>'+v+'</b><br>').join('')+'</div>'+btn('View survey responses','results')+(e.rounds.length?'<div class="section-gap"><h2>Attendance by round</h2>'+table(['Round','Date','Checked in','Status'],e.rounds.map(r=>'<tr><td>'+esc(r.name)+'</td><td>'+esc(r.date)+'</td><td>'+Object.keys(r.checkIns).length+' / '+counts.Accepted+'</td><td>'+status(r.open?'Open':'Closed')+'</td></tr>').join(''))+'</div>':'');
}
const actorId=()=>isAdmin()?'ADMIN':employeeId;
const isMediaOwner=m=>!!m?.owner&&m.owner===actorId();
const canManageMedia=m=>!!m&&(isAdmin()||isMediaOwner(m));
const canViewMedia=m=>!!m&&(isAdmin()||isMediaOwner(m)||m.visibility==='published');
const canTagMedia=(e,m)=>canViewMedia(m)&&m.type==='image'&&(canManageMedia(m)||invitation(e)?.rsvp==='Accepted');
const uploaderName=m=>m.owner==='ADMIN'?'Admin':emp(m.owner)?.name||m.owner||'Unknown uploader';
const mediaType=m=>({image:'Photo',video:'Video',youtube:'YouTube',file:'File'})[m.type]||'Media';
function visibleMedia(e){return e.media.filter(m=>canViewMedia(m)&&matchesPeople(m,galleryFilter))}
function canUpload(e){return e.status!=='Cancelled'&&(adminDetail()||(e.status!=='Draft'&&invitation(e)?.rsvp==='Accepted'))}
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
 (m.caption?'<p class="media-caption">'+esc(m.caption)+'</p>':'')+
 (manage?'<div class="media-card-actions">'+btn('Manage','view-media','mini',attrs+' aria-label="Manage '+esc(m.title)+'"')+'</div>':'')+'</div></article>';
}
function gallery(e){
 let list=visibleMedia(e);
 return '<div class="upload-controls"><input class="file-display" readonly aria-label="Selected files" value=""'+disabled(!canUpload(e))+'>'+btn('Choose files','upload','',''+disabled(!canUpload(e)))+btn('+ Add YouTube URL','youtube','',disabled(!canUpload(e)))+'</div>'+
  '<div class="section-gap"><div class="toolbar"><h2>Event gallery ('+list.length+')</h2><div class="row">'+peopleControls(galleryFilter)+'</div></div>'+
  (list.length?'<div class="gallery-grid">'+list.map(m=>mediaCard(e,m)).join('')+'</div>':empty(galleryFilter.size?'No matching photos':'No media yet'))+'</div>';
}
function renderPhotos(){
 const uploads=photoMode==='uploads';
 const events=db.events.filter(e=>e.status!=='Draft'||(uploads&&e.media.some(isMediaOwner)));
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
function editEvent(e=null){
 showModal(e?'Edit event':'Create event',fInput('Title','title',e?.title,'text',true)+
 fInput('Start date','date',e?.date,'date',true)+fInput('Start time','start',e?.start,'time',true)+fInput('End date (optional)','endDate',e?.endDate,'date')+fInput('End time','end',e?.end,'time',true)+fInput('Venue or address','venue',e?.venue,'text',true)+field('Description','description',textarea('description',e?.description))+(e&&['Draft','Published'].includes(e.status)?'<div class="section-gap row">'+(e.status==='Published'?btn('Complete event','complete-event'):'')+btn('Cancel event','cancel-event','danger')+'</div>':''),
 fd=>{const date=value(fd,'date'),endDate=value(fd,'endDate')||date,start=value(fd,'start'),end=value(fd,'end');if(!value(fd,'title')||!value(fd,'venue')){modalError('Title and venue are required.');return false}if(endDate+'T'+end<=date+'T'+start){modalError('Event end must be after its start.');return false}
 const v={title:value(fd,'title'),date,start,endDate:value(fd,'endDate'),end,venue:value(fd,'venue'),description:value(fd,'description')};if(e){Object.assign(e,v);commit('Event updated')}else{let newE={id:uid('EV'),...v,status:'Draft',arrival:'',dress:'',agenda:[],attachments:[],questions:[],participants:[],rounds:[],media:[]};db.events.push(newE);openEvent(newE.id,'manage');commit('Event created as draft')}},
 'Save');
}
function editInfo(e){showModal('Edit event information',field('Description','description',textarea('description',e.description))+field('Arrival instructions','arrival',textarea('arrival',e.arrival))+field('Dress code','dress',textarea('dress',e.dress)),fd=>{for(const k of ['description','arrival','dress'])e[k]=value(fd,k);commit('Information updated')})}
function addAgenda(e){showModal('Add agenda',fInput('Date','date',e.date,'date',true)+fInput('Time','time','09:00','time',true)+fInput('Activity','activity','','text',true),fd=>{let date=value(fd,'date');if(date<e.date||date>(e.endDate||e.date)){modalError('Agenda date must be within the event.');return false}if(!value(fd,'activity'))return false;e.agenda.push({date,time:value(fd,'time'),activity:value(fd,'activity')});e.agenda.sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));commit('Agenda added')})}
function questionDialog(e,q=null){
 const body=fInput('Question','question',q?.title,'text',true)+fSelect('Answer type','type',Object.entries(typeNames),q?.type||'text')+'<div id="options-group"'+((q?.type==='single'||q?.type==='multiple')?'':' hidden')+'>'+field('Choices (one per line)','options',textarea('options',q?.options?.join('\n')||''))+'</div><label class="check-field"><input type="checkbox" name="required"'+checked(q?.required??true)+'> Required</label><div class="field-inline">'+fInput('Answer opens (optional)','start',q?.start,'datetime-local')+fInput('Answer closes (optional)','end',q?.end,'datetime-local')+'</div>';
 showModal(q?'Edit question':'Add question',body,fd=>{const type=value(fd,'type'),options=['single','multiple'].includes(type)?[...new Set(value(fd,'options').split('\n').map(v=>v.trim()).filter(Boolean))]:type==='yesno'?['Yes','No']:[];if(!value(fd,'question')){modalError('Question is required.');return false}if(['single','multiple'].includes(type)&&options.length<2){modalError('Enter at least two choices.');return false}if(value(fd,'start')&&value(fd,'end')&&value(fd,'end')<=value(fd,'start')){modalError('Answer closing time must be after opening time.');return false}const fields={title:value(fd,'question'),type,options,required:fd.has('required'),start:value(fd,'start'),end:value(fd,'end')};if(q)Object.assign(q,fields);else e.questions.push({id:uid('Q'),...fields});commit(q?'Question updated':'Question added')});
 $('#f-type').addEventListener('change',ev=>$('#options-group').hidden=!['single','multiple'].includes(ev.target.value));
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
 const employeeMatch=person=>norm([person.name,person.id,person.department].join(' ')).includes(query);
 const groupMatch=team=>norm([team.name,team.type].join(' ')).includes(query);
 const initials=person=>/^Employee \d+$/.test(person.name)?person.id.slice(-2):person.name.split(/\s+/).filter(Boolean).map(w=>w[0]).slice(0,2).join('').toUpperCase();
 function personRow(person,inTeam=false,reviewRow=false){
  const already=invited.has(person.id),chosen=selected.has(person.id);
  const project=teams.find(t=>t.id===person.primaryProjectId);
  const key=esc(person.id);
  const detail=esc(person.id+' / '+person.department)+(project?' <span class="invite-primary">Primary project: '+esc(project.name)+'</span>':'');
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
  if(b.dataset.inviteMode){mode=b.dataset.inviteMode;query='';searchBox.value='';searchCollapsed.clear();searchBox.placeholder=mode==='teams'?'Search project, team or employee':'Search employee name, ID or department';searchBox.setAttribute('aria-label',searchBox.placeholder);list.scrollTop=0;draw()}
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
function questionLocked(e,id){return !!e.questions.find(q=>q.id===id)?.locked||e.participants.some(p=>hasAnswer(p.answers?.[id]))}
function hasAnswer(v){return Array.isArray(v)?v.length>0:v!==undefined&&v!==null&&String(v).trim()!==''}
function formatAnswer(v){return hasAnswer(v)?(Array.isArray(v)?v.join(', '):String(v)):'Not answered'}
function questionAvailable(q){const now=new Date();return (!q.start||now>=new Date(q.start))&&(!q.end||now<=new Date(q.end))}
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
function answerDialog(e,register=false){
 const p=invitation(e);if(!p)return;
 if(!e.questions.length){if(register){p.rsvp='Accepted';p.reason='';commit('Invitation accepted')}else notify('No questions');return}
 showModal('Registration questions','<p class="muted answer-intro">Please complete the required questions marked with an asterisk (*).</p>'+e.questions.map(q=>answerField(q,p)).join(''),fd=>{
  const answers={...p.answers};const cards=[...form.querySelectorAll('.answer-field')];let firstError=null;
  e.questions.forEach((q,i)=>{
   const card=cards[i];resetAnswerError(card);
   let error;
   if(!questionAvailable(q)){
    if(register&&q.required&&!hasAnswer(answers[q.id]))error='This required question is not currently open for answers.';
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
  p.answers=answers;if(register){p.rsvp='Accepted';p.reason=''}commit(register?'Invitation accepted':'Answers saved')
 },'Submit',true);
 form.noValidate=true;
 form.querySelectorAll('.answer-field').forEach(card=>{
  card.addEventListener('input',()=>resetAnswerError(card));
  card.querySelector('[data-clear-answer]')?.addEventListener('click',()=>{card.querySelectorAll('input[type=radio]').forEach(x=>x.checked=false);resetAnswerError(card)});
 });
}
function decline(e){const p=invitation(e);if(!p||hasAttended(e,employeeId))return;showModal('Decline invitation',field('Reason','reason','<textarea id="f-reason" name="reason" required></textarea>',true),fd=>{if(!value(fd,'reason')){modalError('Please enter a reason.');return false}p.rsvp='Declined';p.reason=value(fd,'reason');commit('Invitation declined')},'Submit')}
function addRound(e){showModal('Add check-in round',fInput('Round name','name','','text',true)+fInput('Date','date',e.date,'date',true)+'<div class="field-inline">'+fInput('Start time','start','08:30','time',true)+fInput('End time','end','09:00','time',true)+'</div>',fd=>{let name=value(fd,'name'),date=value(fd,'date'),start=value(fd,'start'),end=value(fd,'end');if(!name){modalError('Round name is required.');return false}if(end<=start){modalError('End time must be after start time.');return false}if(date<e.date||date>(e.endDate||e.date)){modalError('Round date must be within the event.');return false}if(e.rounds.some(r=>r.name.toLowerCase()===name.toLowerCase())){modalError('A round with this name already exists.');return false}const r={id:uid('R'),name,date,start,end,open:false,checkIns:{}};e.rounds.push(r);roundId=r.id;commit('Check-in round added')})}
function results(e){
 const summary=e.questions.map(q=>{
  const responses=e.participants.filter(p=>hasAnswer(p.answers?.[q.id]));
  const options=isChoice(q)?answerOptions(q):[];
  return '<div class="q-card"><b>'+esc(q.title)+'</b><div class="muted" style="margin:7px 0">Responses: '+responses.length+'</div>'+(options.length?'<div>'+options.map(o=>esc(o)+': '+responses.filter(p=>Array.isArray(p.answers[q.id])?p.answers[q.id].includes(o):String(p.answers[q.id])===String(o)).length).join('<br>')+'</div>':'')+'</div>';
 }).join('');
 const rows=e.participants.filter(p=>e.questions.some(q=>hasAnswer(p.answers?.[q.id]))).map(p=>'<tr><td>'+esc(emp(p.employeeId)?.name||p.employeeId)+'</td>'+e.questions.map(q=>'<td>'+esc(formatAnswer(p.answers?.[q.id]))+'</td>').join('')+'</tr>').join('');
 showModal('Survey responses',(summary||empty('No questions'))+'<h2>Individual responses</h2>'+(rows?table(['Employee',...e.questions.map(q=>q.title)],rows):empty('No responses yet')),null,'',true);
}
// Files are mocked locally as data URLs. No actual upload or API call is performed.
const readFile=file=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(new Error('Unable to read '+file.name));r.readAsDataURL(file)});
function fileDialog(e,attachments=false){
 showModal(attachments?'Add attachments':'Upload media',field('Choose files','files','<input id="f-files" name="files" type="file" multiple required '+(attachments?'':'accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip"')+'>',true)+(attachments?'':fSelect('Publish','visibility',[['published','Publish now'],['pending','Submit for approval']],isAdmin()?'published':'pending'))+'<p class="muted">Local demo files only. Maximum 2 MB per file.</p>',async fd=>{let files=fd.getAll('files').filter(f=>f.size&&f.name);if(!files.length){modalError('Choose at least one file.');return false}if(files.some(f=>f.size>2*1024*1024)){modalError('Use files up to 2 MB for this local demo.');return false}const items=await Promise.all(files.map(async f=>({id:uid('M'),title:f.name,name:f.name,data:await readFile(f),mime:f.type,type:f.type.startsWith('image/')?'image':f.type.startsWith('video/')?'video':'file',owner:actorId(),caption:'',tags:[],visibility:value(fd,'visibility')||'published'})));if(attachments)e.attachments.push(...items);else e.media.push(...items);commit(items.length+' file(s) added')},'Upload')
}
function parseYouTube(raw){try{const u=new URL(raw);if(!['https:','http:'].includes(u.protocol))return null;const h=u.hostname.toLowerCase().replace(/^www\./,'').replace(/^m\./,'');let id=h==='youtu.be'?u.pathname.split('/')[1]:h==='youtube.com'||h==='youtube-nocookie.com'?u.pathname==='/watch'?u.searchParams.get('v'):['embed','shorts','live'].includes(u.pathname.split('/')[1])?u.pathname.split('/')[2]:null:null;return /^[\w-]{11}$/.test(id||'')?id:null}catch{return null}}
function youtubeDialog(e){
 showModal('Add YouTube URL',fInput('YouTube URL','url','','url',true,'placeholder="https://youtu.be/..."')+fInput('Video title','title','','text',true)+'<div id="yt-preview" class="notice">Paste a YouTube link to preview.</div>'+fSelect('Publish','visibility',[['published','Publish now'],['pending','Submit for approval']],isAdmin()?'published':'pending'),fd=>{let id=parseYouTube(value(fd,'url'));if(!id){modalError('Enter a valid YouTube video URL.');return false}if(!value(fd,'title')){modalError('Enter a video title.');return false}e.media.push({id:uid('M'),type:'youtube',title:value(fd,'title'),videoId:id,owner:actorId(),caption:'',tags:[],visibility:value(fd,'visibility')});commit('YouTube link added')},'Add to gallery');
 const update=()=>{const id=parseYouTube($('#f-url').value);$('#yt-preview').innerHTML=id?'<div class="row">'+preview({type:'youtube',title:''})+'<div>Video preview<br><b>'+esc($('#f-title').value||'YouTube video')+'</b><br><span class="muted">YouTube · '+id+'</span></div></div>':'Paste a valid YouTube link to preview.';const thumb=$('#yt-preview .media-preview');if(thumb){thumb.style.width='160px';thumb.style.flexShrink='0'}};
 $('#f-url').addEventListener('input',update);$('#f-title').addEventListener('input',update)
}
let viewer={eventId:null,ids:[],index:0};
function openViewer(e,m){
 if(!canViewMedia(m))return;
 const items=route==='photos'?personalMedia(e):visibleMedia(e);
 const ids=items.map(x=>x.id),index=ids.indexOf(m.id);
 if(index<0)return;
 viewer={eventId:e.id,ids,index};
 drawViewer();
}
function drawViewer(){
 const {e,m}=currentMedia();
 if(!e||!m||!canViewMedia(m)){closeModal();return}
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
 const type=mediaType(m);
 const youtube=m.type==='youtube'?fInput('YouTube URL','media-url',m.videoId?'https://www.youtube.com/watch?v='+m.videoId:'','url',false,'placeholder="https://youtu.be/..."'):'';
 showModal('Edit media details','<p class="muted">'+esc(type)+' &middot; Uploaded by '+esc(uploaderName(m))+'</p>'+
 fInput('Title','media-title',m.title,'text',true,'maxlength="160"')+
 field('Description (optional)','media-caption','<textarea id="f-media-caption" name="media-caption" rows="3" maxlength="1000">'+esc(m.caption||'')+'</textarea>')+youtube+
 (m.name&&m.type!=='youtube'?'<p class="subtle">Original file: '+esc(m.name)+'</p>':''),
 fd=>{
  if(!canManageMedia(m))return false;
  const title=value(fd,'media-title'),caption=value(fd,'media-caption');
  if(!title){modalError('Enter a title.');return false}
  if(m.type==='youtube'){
   const raw=value(fd,'media-url');
   const id=raw?parseYouTube(raw):'';
   if(raw&&!id){modalError('Enter a valid YouTube video URL.');return false}
   if(!raw&&m.videoId){modalError('Keep or enter a valid YouTube video URL.');return false}
   m.videoId=id;
  }
  m.title=title;m.caption=caption;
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
function download(data,name){const a=document.createElement('a');a.href=data;a.download=name;document.body.append(a);a.click();a.remove()}
function help(){showModal('Demo guide','<ol class="stack"><li><b>Admin</b> → Manage Events → Customer Service Workshop (Draft). Add check-in rounds, questions, agenda and invite employees.</li><li>Publish / Send invitations. Switch to <b>Employee</b> (choose an invited employee). Open My Invitations and accept after answering required questions.</li><li>Switch back to Admin → Manage Events → Live Check-in. Choose a round, Open / Close, Check in or Undo. A person can check in once in each round.</li><li>Gallery: select files or add a YouTube link. Preview media, tag employees, approve uploads and use My Photos.</li><li>Statistics: review RSVP, unique attendance, round counts and questionnaire answers.</li></ol><p class="muted">All events, uploads and invitations are simulated locally. Reset demo data restores the original JSON.</p>',null,'',true)}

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
 case 'tab':tab=b.dataset.value;roundId=null;employeeSearch='';render();break;
 case 'create':if(isAdmin())editEvent();break;
 case 'edit-event':if(admin)editEvent(e);break;
 case 'complete-event':if(admin&&e.status==='Published')confirmModal('Complete event','Mark the event as completed and close all check-in rounds?',()=>{e.status='Completed';e.rounds.forEach(r=>r.open=false);commit('Event completed')},'Complete');break;
 case 'cancel-event':if(admin&&['Draft','Published'].includes(e.status))confirmModal('Cancel event','Cancel this event and close all check-in rounds?',()=>{e.status='Cancelled';e.rounds.forEach(r=>r.open=false);commit('Event cancelled')},'Cancel event');break;
 case 'edit-info':if(admin)editInfo(e);break;
 case 'add-agenda':if(admin)addAgenda(e);break;
 case 'remove-agenda':if(admin)confirmModal('Remove agenda','Remove this agenda item?',()=>{e.agenda.splice(ix,1);commit('Agenda removed')},'Remove');break;
 case 'attachments':if(admin)fileDialog(e,true);break;
 case 'download-attachment':download(e.attachments[ix].data,e.attachments[ix].name);break;
 case 'remove-attachment':if(admin)confirmModal('Remove attachment','Remove this demo attachment?',()=>{e.attachments.splice(ix,1);commit('Attachment removed')},'Remove');break;
 case 'add-question':if(admin)questionDialog(e);break;
 case 'edit-question':if(admin&&!questionLocked(e,id))questionDialog(e,e.questions.find(q=>q.id===id));break;
 case 'delete-question':if(admin&&!questionLocked(e,id))confirmModal('Delete question','Delete this question?',()=>{e.questions=e.questions.filter(q=>q.id!==id);commit('Question deleted')},'Delete');break;
 case 'invite':if(admin)inviteDialog(e);break;
 case 'remind':if(admin)notify('Reminder sent to '+e.participants.filter(p=>p.rsvp==='Pending').length+' employees (demo)');break;
 case 'publish':if(admin)publish(e);break;
 case 'accept':if(e?.status==='Published')answerDialog(e,true);break;
 case 'answer':if(e?.status==='Published')answerDialog(e,false);break;
 case 'decline':if(e?.status==='Published')decline(e);break;
 case 'add-round':if(admin)addRound(e);break;
 case 'select-round':roundId=id;employeeSearch='';render();break;
 case 'toggle-round':if(admin&&r&&e.status==='Published'){r.open=!r.open;commit('Registration '+(r.open?'opened':'closed'))}break;
 case 'check-in':if(admin&&r?.open&&e.status==='Published'&&accepted(e).some(p=>p.employeeId===id)&&!r.checkIns[id]){r.checkIns[id]=new Date().toISOString();commit('Employee checked in')}break;
 case 'undo':if(admin&&r?.open&&e.status==='Published'){delete r.checkIns[id];commit('Check-in undone')}break;
 case 'results':if(admin)results(e);break;
 case 'upload':if(canUpload(e))fileDialog(e);break;
 case 'youtube':if(canUpload(e))youtubeDialog(e);break;
 case 'view-media':{let ev=db.events.find(x=>x.id===b.dataset.event),m=ev?.media.find(x=>x.id===id);if(m&&canViewMedia(m))openViewer(ev,m);break}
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
document.addEventListener('input',ev=>{if(ev.target.id==='event-search'){search=ev.target.value;$('#event-list').innerHTML=eventCards()}else if(ev.target.id==='employee-search'){employeeSearch=ev.target.value;const e=event(),r=e.rounds.find(x=>x.id===roundId);let tables=app.querySelectorAll('table');tables[tables.length-1].tBodies[0].innerHTML=employeeRows(e,r)}});
document.addEventListener('change',ev=>{if(ev.target.id==='role'){role=ev.target.value;go(role==='admin'?'manage':'events')}else if(ev.target.id==='employee'){employeeId=ev.target.value;go('invitations')}else if(ev.target.id==='round-select'){roundId=ev.target.value;employeeSearch='';render()}else if(ev.target.id==='photo-filter'){photoFilter=ev.target.value;renderPhotos()}else if(ev.target.id==='event-year'){eventYear=ev.target.value;render();$('#event-year').focus()}});
$('#menu').addEventListener('click',()=>$('#sidebar').classList.toggle('collapsed'));
$('#help').addEventListener('click',help);
$('#notifications').addEventListener('click',()=>{const pending=db.events.filter(e=>e.status==='Published'&&invitation(e)?.rsvp==='Pending');showModal('Notifications',pending.length?pending.map(e=>'<div class="q-card">'+esc(e.title)+'<div class="muted">Invitation awaiting response</div></div>').join(''):empty('No pending invitations'))});
$('#reset').addEventListener('click',()=>confirmModal('Reset demo data','Restore the original mock JSON? All locally created demo changes will be cleared.',()=>{db=JSON.parse(JSON.stringify(seed));try{localStorage.removeItem(KEY)}catch{}role='admin';employeeId='EMP001';go('events');notify('Demo reset')},'Reset'));
async function init(){
 try{const embedded=$('#mock-json');seed=embedded?JSON.parse(embedded.textContent):null;if(!seed){const res=await fetch('./mock-data.json');if(!res.ok)throw Error('Unable to load mock JSON');seed=await res.json()}
 try{db=JSON.parse(localStorage.getItem(KEY))||JSON.parse(JSON.stringify(seed));if(!Array.isArray(db.events)||!Array.isArray(db.employees))throw Error()}catch{db=JSON.parse(JSON.stringify(seed))}
 // Earlier versions marked draft invitees as pending before publication.
 for(const e of db.events){
  if(e.status==='Draft')e.participants.forEach(p=>{if(p.rsvp==='Pending')p.rsvp='Not sent'});
 }
 if(!Array.isArray(db.teams))db.teams=JSON.parse(JSON.stringify(seed.teams||[]));
 db.employees.forEach(person=>{if(!person.primaryProjectId){const base=seed.employees.find(x=>x.id===person.id);if(base?.primaryProjectId)person.primaryProjectId=base.primaryProjectId}});
 render();if(innerWidth<=680)$('#sidebar').classList.add('collapsed');
 }catch(err){app.innerHTML='<div class="content"><h2>Unable to load demo</h2><p>'+esc(err.message)+'</p><p>Open CompanyEventsDemo.html directly, or start a local HTTP server from the source folder.</p></div>'}
}
init();
