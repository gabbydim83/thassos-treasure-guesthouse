(()=>{'use strict';
const $=id=>document.getElementById(id);
const {addDays,epoch,nights,validStay,nightOccupied,overlaps}=window.TreasureCalendarLogic;
const config=window.TREASURE_CONFIG||{};
const isDemo=new URLSearchParams(location.search).get('demo')==='1' && ['localhost','127.0.0.1',''].includes(location.hostname);
const state={client:null,session:null,records:[],year:2027,start:'2027-05-01',panel:'calendarPanel',filter:'all',selectedId:null,legacyEditId:null,loading:false};
const athensDay=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Athens',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const normalizeDay=d=>new Date(Date.parse(d+'T00:00:00Z'));
const fmt=d=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(normalizeDay(d));
const euro=x=>x==null?'Not recorded':new Intl.NumberFormat('en-IE',{style:'currency',currency:'EUR'}).format(x);
const safe=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paid=b=>['deposit','full','legacy_paid'].includes(b.status);
const statusLabel={pending:'Awaiting payment',deposit:'Deposit received',full:'Paid in full',legacy_paid:'Confirmed · previously paid',cancelled:'Cancelled'};
const roomLabel=n=>Number(n)<=4?'Ground · Room '+n:'Upper · Room '+n;
const roomsLabel=b=>b.rooms?.join(', ')||'—';
const tabSwitch=name=>{state.panel=name;document.querySelectorAll('.panel').forEach(p=>p.classList.toggle('active',p.id===name));document.querySelectorAll('[data-panel]').forEach(x=>{let yes=x.dataset.panel===name;x.classList.toggle('active',yes);if(x.getAttribute('role')==='tab')x.setAttribute('aria-selected',String(yes))});if(name==='recordsPanel')renderRecords()};
function showMessage(s){$('appMessage').textContent=s;$('appMessage').hidden=false;setTimeout(()=>$('appMessage').hidden=true,6500)}
function showLogin(show){$('gate').hidden=!show;$('shell').hidden=show;$('mobileNav').hidden=show}
function demoData(){
 return [
 {id:'sample1',guest_first:'Sample',guest_last:'Guest A',check_in:'2027-08-09',check_out:'2027-08-22',rooms:[1,2],guests:4,status:'deposit',source:'legacy',total_eur:1200,amount_received_eur:420,payment_date:'2027-01-15',payment_method:'Transfer',special_notes:''},
 {id:'sample2',guest_first:'Sample',guest_last:'Guest B',check_in:'2027-08-22',check_out:'2027-08-29',rooms:[1],guests:2,status:'full',source:'generator',total_eur:630,amount_received_eur:630,payment_date:'2027-03-08',payment_method:'Transfer',special_notes:''},
 {id:'sample3',guest_first:'Sample',guest_last:'Guest C',check_in:'2027-08-13',check_out:'2027-08-20',rooms:[5,6,7,8],guests:8,status:'legacy_paid',source:'legacy',total_eur:null,amount_received_eur:null,payment_date:'2026-11-07',payment_method:'',special_notes:''},
 {id:'sample4',guest_first:'Sample',guest_last:'Pending',check_in:'2027-08-21',check_out:'2027-08-25',rooms:[2],guests:2,status:'pending',source:'generator',total_eur:320,amount_received_eur:0,special_notes:''},
 {id:'sample5',guest_first:'Sample',guest_last:'Guest D',check_in:'2027-08-12',check_out:'2027-08-16',rooms:[3],guests:2,status:'full',source:'generator',total_eur:400,amount_received_eur:400,payment_date:'2027-02-02',special_notes:''},
 {id:'sample6',guest_first:'Sample',guest_last:'Guest E',check_in:'2027-08-17',check_out:'2027-08-25',rooms:[3,4],guests:4,status:'deposit',source:'generator',total_eur:800,amount_received_eur:280,payment_date:'2027-02-18',special_notes:''}
 ];
}
async function loadSDK(){if(window.supabase?.createClient)return;await new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js';s.onload=ok;s.onerror=()=>no(Error('Supabase library could not load; check your internet connection.'));document.head.append(s)});if(!window.supabase?.createClient)throw Error('Authentication library unavailable')}
async function isAuthorized(){const {data,error}=await state.client.rpc('is_treasure_admin');if(error)throw error;return data===true}
async function boot(){
 initListeners();setYears();
 if(isDemo){$('demoNotice').hidden=false;state.records=demoData();state.start='2027-08-08';$('userLabel').textContent='DEMO MODE';showLogin(false);renderAll();return}
 if(!config.supabaseUrl||!config.supabaseAnonKey){$('setupNotice').hidden=false;$('loginButton').disabled=true;return}
 try{await loadSDK();state.client=window.supabase.createClient(config.supabaseUrl,config.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
  const {data:{session}}=await state.client.auth.getSession();if(session){if(!(await isAuthorized())){await state.client.auth.signOut();throw Error('This account is not authorized for this property.')}await start(session)}
 }catch(e){$('loginError').hidden=false;$('loginError').textContent=e.message||String(e)}
}
async function start(session){state.session=session;$('userLabel').textContent=session.user?.email||'Property admin';showLogin(false);await loadBookings()}
async function loadBookings(){if(isDemo){renderAll();return}if(!state.client)return;
 try{$('refreshBtn').disabled=true;
  const {data,error}=await state.client.from('treasure_reservations').select('*').order('check_in',{ascending:false}).limit(2000);
  if(error)throw error;state.records=data||[];renderAll();
 }catch(e){showMessage('Could not load reservations: '+e.message)}finally{$('refreshBtn').disabled=false}}
function setYears(){const current=Number(athensDay().slice(0,4));state.year=Math.max(2027,current);state.start=state.year+'-05-01';for(let y=2024;y<=Math.max(2033,current+4);y++){$('seasonYear').add(new Option(String(y),String(y)));}$('seasonYear').value=String(state.year)}
function renderAll(){renderMetrics();renderCalendar();renderRecords()}
function renderMetrics(){const today=athensDay();const nextWeek=addDays(today,7);
 $('countConfirmed').textContent=state.records.filter(paid).length;
 $('countPending').textContent=state.records.filter(x=>x.status==='pending').length;
 $('countArrivals').textContent=state.records.filter(x=>paid(x)&&x.check_in>=today&&x.check_in<nextWeek).length;
 $('countOccupied').innerHTML=Array.from({length:8},(_,i)=>i+1).filter(room=>state.records.some(b=>nightOccupied(b,today,room))).length+' <em>/ 8</em>';
}
const maxStart=year=>addDays(year+'-10-30',1-viewDays());
function viewDays(){return window.innerWidth<=640?11:window.innerWidth<=980?14:20}
function shiftDays(n){const lower=state.year+'-05-01';const upper=maxStart(state.year);let date=addDays(state.start,n);state.start=date<lower?lower:date>upper?upper:date;renderCalendar()}
function setWindow(d){const lower=state.year+'-05-01',upper=maxStart(state.year);state.start=d<lower?lower:d>upper?upper:d;renderCalendar()}
function cellClick(day,room){
 const active=state.records.find(b=>nightOccupied(b,day,room));
 const out=state.records.filter(b=>paid(b)&&b.rooms.includes(room)&&b.check_out===day);
 const arrivals=state.records.filter(b=>paid(b)&&b.rooms.includes(room)&&b.check_in===day);
 const lines=['<b>'+roomLabel(room)+'</b> · '+fmt(day),active?'<b>Occupied tonight:</b> '+safe(active.guest_first+' '+active.guest_last):'<b>Available for check-in tonight.</b>'];
 if(out.length)lines.push('<b>Checking out today:</b> '+out.map(b=>safe(b.guest_first+' '+b.guest_last)).join(', '));
 if(arrivals.length)lines.push('<b>Checking in today:</b> '+arrivals.map(b=>safe(b.guest_first+' '+b.guest_last)).join(', '));
 if(active)lines.push('<button id="openCellBooking" class="plain" style="padding:7px 10px;margin-top:8px">View reservation →</button>');
 $('calendarInfo').innerHTML=lines.join('<br>');
 if(active){$('openCellBooking').onclick=()=>openDetails(active.id)}
}
function renderCalendar(){if(state.start>maxStart(state.year))state.start=maxStart(state.year);const N=viewDays(),end=addDays(state.start,N-1),today=athensDay();
 const days=Array.from({length:N},(_,i)=>addDays(state.start,i));
 $('windowLabel').textContent=fmt(state.start)+' – '+fmt(end);
 $('prevDays').disabled=state.start<=state.year+'-05-01';
 $('nextDays').disabled=state.start>=maxStart(state.year);
 $('jumpDate').min=state.year+'-05-01';$('jumpDate').max=state.year+'-10-30';
 $('jumpDate').value=state.start;
 const grid=$('timelineContent');grid.replaceChildren();let g=document.createElement('div');g.className='timelineGrid';g.style.setProperty('--days',N);
 function put(cl,body,text){const div=document.createElement('div');div.className=cl;if(body)div.innerHTML=body;if(text)div.title=text;g.append(div);return div}
 put('tlHead tlCorner','Rooms <span>'+N+' nights</span>');
 const week=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
 for(const d of days){const dt=normalizeDay(d);const wd=dt.getUTCDay();const klass='tlHead'+((wd===0||wd===6)?' weekend':'')+(d===today?' today':'');put(klass,week[wd]+'<span>'+dt.getUTCDate()+'</span><small>'+new Intl.DateTimeFormat('en-GB',{month:'short',timeZone:'UTC'}).format(dt)+'</small>')}
 for(let room=1;room<=8;room++){
  put('tlRoom'+(room>4?' upper':''),'<b>Room '+room+'</b><small>'+(room>4?'Upper floor':'Ground floor')+'</small>');
  for(const d of days){const b=state.records.find(x=>nightOccupied(x,d,room));const out=state.records.find(x=>paid(x)&&x.rooms.includes(room)&&x.check_out===d);
   // Each column is the NIGHT starting on this date; departure releases tonight.
   // A check-out and a new check-in may legitimately share the same calendar date.
   const first=Boolean(b&&b.check_in===d);const turnover=Boolean(out);
   const klass=['tlCell',b?'busy':'free',first?'arrival':'',turnover?'turn':'',first?'first hasText':'',d===today?'today':''].filter(Boolean).join(' ');
   const cell=document.createElement('button');cell.type='button';cell.className=klass;
   const details=[`Room ${room}`,fmt(d),b?'Occupied tonight: '+b.guest_first+' '+b.guest_last:'Night available',out?'Check-out: '+out.guest_first+' '+out.guest_last:'',first?'Check-in: '+b.guest_first+' '+b.guest_last:''].filter(Boolean).join(' · ');
   cell.setAttribute('aria-label',details);cell.title=details;
   if(first){const t=document.createElement('strong');t.textContent=b.guest_last||b.guest_first;cell.append(t)}
   cell.onclick=()=>cellClick(d,room);g.append(cell);
  }
 }
 grid.append(g);
}
function renderRecords(){const term=$('searchBookings').value.toLocaleLowerCase().trim();const arr=state.records.filter(b=>{
 if(state.filter==='confirmed'&&!paid(b))return false;if(state.filter==='pending'&&b.status!=='pending')return false;if(state.filter==='cancelled'&&b.status!=='cancelled')return false;
 const source=[b.guest_first,b.guest_last,b.guest_email,b.guest_phone,b.check_in,b.check_out,b.rooms.join(' '),b.status].join(' ').toLocaleLowerCase();return source.includes(term)});
 const root=$('recordList');root.replaceChildren();if(!arr.length){root.innerHTML='<div class="empty">No matching reservations. Add a new booking or change your filters.</div>';return}
 for(const b of arr){const el=document.createElement('div');el.className='record';
  el.innerHTML='<div><h3>'+safe(b.guest_first+' '+b.guest_last)+'</h3><div class="muted">'+fmt(b.check_in)+' → '+fmt(b.check_out)+' · '+nights(b.check_in,b.check_out)+' nights<br>Rooms '+safe(roomsLabel(b))+' · '+b.guests+' guests'+(b.source==='legacy'?' · Imported':'')+'</div></div><div class="recordSide"><span class="status '+safe(b.status)+'">'+safe(statusLabel[b.status]||b.status)+'</span><button type="button">Details →</button></div>';
  el.querySelector('button').onclick=()=>openDetails(b.id);root.append(el);
 }
}
function openDetails(id){const b=state.records.find(x=>x.id===id);if(!b)return;state.selectedId=id;
 $('detailTitle').textContent=b.guest_first+' '+b.guest_last;
 const rows=[['Status',statusLabel[b.status]||b.status],['Dates',fmt(b.check_in)+' – '+fmt(b.check_out)],['Nights',String(nights(b.check_in,b.check_out))],['Guests',String(b.guests)],['Rooms',roomsLabel(b)],['Contact',[b.guest_phone,b.guest_email].filter(Boolean).join(' | ')||'Not recorded'],['Agreed price',euro(b.total_eur)],['Received',euro(b.amount_received_eur)],['Payment date',b.payment_date?fmt(b.payment_date):'—'],['Origin',b.source==='legacy'?'Previously existing booking':'Document generator']];
 $('detailBody').innerHTML=rows.map(([k,v])=>'<div class="detailRow"><span>'+safe(k)+'</span><b>'+safe(v)+'</b></div>').join('')+(b.special_notes?'<div class="detailNotes">'+safe(b.special_notes)+'</div>':'');
 $('editBooking').href='generator.html?id='+encodeURIComponent(id);
 $('editBooking').textContent=b.source==='legacy'?'Edit imported reservation →':'Edit / regenerate PDF →';
 $('editBooking').onclick=b.source==='legacy'?(e)=>{e.preventDefault();$('detailsDialog').close();openLegacyDialog(b)}:null;
 $('cancelBooking').disabled=b.status==='cancelled'||isDemo;
 $('detailsDialog').showModal();
}
async function cancelSelected(){const b=state.records.find(x=>x.id===state.selectedId);if(!b||isDemo)return;if(!confirm('Cancel booking for '+b.guest_first+' '+b.guest_last+'? This will RELEASE the selected room nights. This action is recorded in history.'))return;
 try{const{error}=await state.client.from('treasure_reservations').update({status:'cancelled'}).eq('id',b.id);if(error)throw error;$('detailsDialog').close();await loadBookings()}catch(e){showMessage('Could not cancel: '+e.message)}
}
function openLegacyDialog(record=null){
 if(isDemo){showMessage('Demo is read-only. Connect Supabase before entering real reservations.');return}
 state.legacyEditId=record?.id||null;
 const f=$('legacyForm');f.reset();$('legacyError').hidden=true;
 $('legacyTitle').textContent=record?'Edit an imported booking':'Import an older booking';
 $('saveLegacy').textContent=record?'Save changes':'Save booking';
 if(record){
   const set=(name,value)=>{f.elements[name].value=value??''};
   set('first',record.guest_first);set('last',record.guest_last);set('check_in',record.check_in);set('check_out',record.check_out);set('guests',record.guests);
   set('contact',record.guest_email||record.guest_phone);set('special',record.special_notes);
   set('status',record.status==='legacy_paid'?'legacy_paid':'pending');set('payment_date',record.payment_date);
   f.querySelectorAll('input[name=rooms]').forEach(x=>x.checked=record.rooms.includes(Number(x.value)));
   f.elements['verified'].checked=record.status==='legacy_paid';
 }
 $('verifyPaid').hidden=f.elements['status'].value!=='legacy_paid';$('legacyDialog').showModal();
}
function populatePicker(){for(let i=1;i<=8;i++){const lbl=document.createElement('label');lbl.innerHTML='<input name="rooms" type="checkbox" value="'+i+'"><span>'+i+'</span>';$('legacyRooms').append(lbl)}}
async function saveLegacy(e){e.preventDefault();$('legacyError').hidden=true;
 const f=$('legacyForm');const saveButton=$('saveLegacy');saveButton.disabled=true;const fd=new FormData(f);const rooms=fd.getAll('rooms').map(Number).sort((a,b)=>a-b);const a=fd.get('check_in'),b=fd.get('check_out'),status=fd.get('status');
 try{
  if(!validStay(a,b))throw Error('Check-out must be after check-in. The checkout day remains available.');
  const stayLength=nights(a,b);
  if(stayLength>60&&!confirm('This stay covers '+stayLength+' nights ('+a+' → '+b+'). Please check the YEARS in both dates. Save anyway?'))throw Error('Booking not saved. Please verify check-in and check-out years.');
  if(!rooms.length)throw Error('Select at least one of the eight rooms.');
  const overlapping=state.records.filter(r=>paid(r)&&overlaps(a,b,r.check_in,r.check_out)&&rooms.some(n=>r.rooms.includes(n)));
  if(status==='legacy_paid'&&!fd.get('verified'))throw Error('Verify that the payment was received before blocking these rooms.');
  if(status==='legacy_paid'&&!fd.get('payment_date'))throw Error('Enter the date you verified as payment received.');
  if(status==='legacy_paid'&&overlapping.length)throw Error('Double-booking: these dates overlap confirmed stays for '+overlapping.map(x=>x.guest_first+' '+x.guest_last+' (rooms '+x.rooms.join(',')+')').join('; '));
  let contact=String(fd.get('contact')||'').trim();const isEmail=contact.includes('@');
  const record={guest_first:String(fd.get('first')).trim(),guest_last:String(fd.get('last')||'').trim(),guest_email:isEmail?contact:'',guest_phone:!isEmail?contact:'',check_in:a,check_out:b,guests:Number(fd.get('guests')),rooms,room_mode:'custom',special_notes:String(fd.get('special')||'').trim(),status,source:'legacy',payment_date:status==='legacy_paid'?fd.get('payment_date'):null,total_eur:null,amount_received_eur:null,payment_method:'',created_by:state.session.user.id};
  const response=state.legacyEditId?await state.client.from('treasure_reservations').update(record).eq('id',state.legacyEditId):await state.client.from('treasure_reservations').insert(record);
  if(response.error)throw response.error;state.legacyEditId=null;
  $('legacyDialog').close();state.year=Number(a.slice(0,4));if($('seasonYear').querySelector('option[value="'+state.year+'"]'))$('seasonYear').value=state.year;
  setWindow(a);await loadBookings();
 }catch(err){$('legacyError').hidden=false;$('legacyError').textContent=err.code==='23P01'?'This room is already booked for some of the selected nights.':'Cannot save booking: '+err.message}finally{saveButton.disabled=false}
}
function initListeners(){
 $('loginForm').onsubmit=async e=>{e.preventDefault();$('loginError').hidden=true;const btn=$('loginButton');btn.disabled=true;try{
  if(!state.client)throw Error('Database is not configured.');
  const{data,error}=await state.client.auth.signInWithPassword({email:$('loginEmail').value.trim(),password:$('loginPassword').value});if(error)throw error;
  if(!(await isAuthorized())){await state.client.auth.signOut();throw Error('Account is not on the property administrator allowlist.')}
  $('loginPassword').value='';await start(data.session);
 }catch(err){$('loginError').hidden=false;$('loginError').textContent=err.message}finally{btn.disabled=false}};
 $('logoutBtn').onclick=async()=>{if(state.client)await state.client.auth.signOut();state.records=[];state.session=null;showLogin(true)};
 $('refreshBtn').onclick=loadBookings;
 document.querySelectorAll('[data-panel]').forEach(x=>x.addEventListener('click',()=>tabSwitch(x.dataset.panel)));
 $('seasonYear').onchange=e=>{state.year=Number(e.target.value);setWindow(state.year+'-05-01')};
 $('prevDays').onclick=()=>shiftDays(-7);$('nextDays').onclick=()=>shiftDays(7);
 $('goStart').onclick=()=>setWindow(state.year+'-05-01');
 $('goToday').onclick=()=>{const d=athensDay();const y=Number(d.slice(0,4));if($('seasonYear').querySelector('option[value="'+y+'"]')){$('seasonYear').value=y;state.year=y}setWindow(d)};
 $('jumpDate').onchange=e=>{if(e.target.value)setWindow(e.target.value)};
 $('searchBookings').oninput=renderRecords;
 document.querySelectorAll('.filter').forEach(b=>b.onclick=()=>{state.filter=b.dataset.status;document.querySelectorAll('.filter').forEach(x=>x.classList.toggle('active',x===b));renderRecords()});
 $('openLegacy').onclick=()=>openLegacyDialog();$('closeLegacy').onclick=()=>$('legacyDialog').close();$('cancelLegacy').onclick=()=>$('legacyDialog').close();
 $('legacyForm').addEventListener('submit',saveLegacy);
 $('legacyStatus').onchange=()=>{$('verifyPaid').hidden=$('legacyStatus').value!=='legacy_paid'};
 $('closeDetails').onclick=()=>$('detailsDialog').close();$('cancelBooking').onclick=cancelSelected;
 // A short horizontal swipe advances by one week; vertical scrolling stays native.
 let startX=0,startY=0;$('timeline').addEventListener('touchstart',e=>{startX=e.changedTouches[0].clientX;startY=e.changedTouches[0].clientY},{passive:true});
 $('timeline').addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-startX,dy=e.changedTouches[0].clientY-startY;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.3)shiftDays(dx<0?7:-7)},{passive:true});
 let lastWidth=window.innerWidth;window.addEventListener('resize',()=>{if((lastWidth<=640)!==(window.innerWidth<=640)||(lastWidth<=980)!==(window.innerWidth<=980)){lastWidth=window.innerWidth;renderCalendar()}});
}
populatePicker();boot();
})();
