const AI_SPEECH_RATE=1.12;
function buildQaSpeech(data={}){
  return String(data.reply||'').trim();
}
function buildWhatifSpeech(data={},lang='vi'){
  const vi=lang==='vi';
  const labels=vi?{
    baseline:'Mốc có thật',
    changed:'Điều kiện thay đổi',
    consequences:'Hệ quả có thể',
    uncertainty:'Điểm bất định'
  }:{
    baseline:'Historical baseline',
    changed:'Changed assumption',
    consequences:'Possible consequences',
    uncertainty:'Uncertainty'
  };
  const consequences=(data.consequences||[]).filter(Boolean).map((x,i)=>
    vi?`Hệ quả ${i+1}: ${x}`:`Consequence ${i+1}: ${x}`
  ).join(' ');
  return [
    `${labels.baseline}: ${String(data.baseline||'').trim()}`,
    `${labels.changed}: ${String(data.changedAssumption||'').trim()}`,
    `${labels.consequences}: ${consequences}`,
    `${labels.uncertainty}: ${String(data.uncertainty||'').trim()}`
  ].join(' ');
}
function escapeExportHtml(value=''){
  return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function roleMetricText(value,lang='vi'){
  const score=Math.max(1,Math.min(5,Math.round(Number(value)||3)));
  const labels=lang==='en'
    ?{1:'Weak',2:'Average',3:'Good',4:'Strong',5:'Excellent'}
    :{1:'Yếu',2:'Trung bình',3:'Khá',4:'Tốt',5:'Rất tốt'};
  return labels[score];
}
function parseRoleplayHistory(history=[]){
  const records=[];
  let choiceBeforeTurn='';
  for(const item of Array.isArray(history)?history:[]){
    if(item?.role==='user'){
      choiceBeforeTurn=String(item.content||'').trim();
      continue;
    }
    if(item?.role!=='assistant')continue;
    let data={};
    try{data=typeof item.content==='string'?JSON.parse(item.content):(item.content||{})}catch{data={npcDialogue:String(item.content||'')}}
    records.push({
      turn:records.length+1,
      choiceBeforeTurn,
      npcDialogue:String(data.npcDialogue||''),
      feedback:String(data.feedback||''),
      evaluation:data.evaluation&&typeof data.evaluation==='object'?data.evaluation:{},
      sourceIds:Array.isArray(data.sourceIds)?data.sourceIds.map(String):[],
      endReason:String(data.endReason||''),
      isGameOver:data.isGameOver===true
    });
    choiceBeforeTurn='';
  }
  return records;
}
function buildRoleplayWorksheetMarkup({profile={},participant={},history=[],lang='vi'}={}){
  const en=lang==='en';
  const e=escapeExportHtml;
  const records=parseRoleplayHistory(history);
  const characterName=en?(profile.nameEn||profile.name||''):(profile.name||profile.nameEn||'');
  const role=profile.roleplay?.learnerRole?.[lang]||'';
  const npcRole=profile.roleplay?.npcRole?.[lang]||'';
  const setting=profile.roleplay?.setting?.[lang]||'';
  const sourceTitleById=Object.fromEntries((profile.sources||[]).map(source=>[source.id,en?(source.titleEn||source.title||source.id):(source.title||source.titleEn||source.id)]));
  const participantRows=[
    [en?'Participant':'Người tham gia',participant.name],
    [en?'Class':'Lớp',participant.className],
    [en?'School':'Trường',participant.school]
  ].filter(([,value])=>String(value||'').trim());
  const metricLabels=en
    ?{military:'Military',diplomacy:'Diplomacy',publicSupport:'Public support',logistics:'Logistics',politics:'Politics',governance:'Governance'}
    :{military:'Quân sự',diplomacy:'Ngoại giao',publicSupport:'Lòng dân',logistics:'Hậu cần',politics:'Chính trị',governance:'Quản trị'};
  const turns=records.map(record=>{
    const metrics=Object.entries(metricLabels)
      .filter(([key])=>record.evaluation[key]!==undefined&&record.evaluation[key]!==null&&record.evaluation[key]!=='')
      .map(([key,label])=>`<li><b>${e(label)}:</b> ${e(roleMetricText(record.evaluation[key],lang))}</li>`).join('');
    const sources=record.sourceIds.length
      ?`<p class="pdf-sources"><b>${e(en?'Historical context sources':'Nguồn cho bối cảnh có thật')}:</b> ${record.sourceIds.map(id=>`<span>${e(sourceTitleById[id]||id)}</span>`).join(' • ')}</p>`
      :'';
    return `<article class="pdf-turn"><h2>${e(en?'Turn':'Lượt')} ${record.turn}</h2>${record.choiceBeforeTurn?`<p class="pdf-choice"><b>${e(en?'Previous decision':'Quyết định đã chọn')}:</b> ${e(record.choiceBeforeTurn)}</p>`:''}${record.feedback?`<p><b>${e(en?'Feedback':'Nhận xét')}:</b> ${e(record.feedback)}</p>`:''}${record.npcDialogue?`<p><b>${e(en?'Role-play response':'Phản hồi nhập vai')}:</b> ${e(record.npcDialogue)}</p>`:''}${metrics?`<h3>${e(en?'Simulation indicators':'Chỉ số mô phỏng')}</h3><ul class="pdf-metrics">${metrics}</ul>`:''}${sources}${record.endReason?`<p class="pdf-summary"><b>${e(en?'Summary':'Tổng kết')}:</b> ${e(record.endReason)}</p>`:''}</article>`;
  }).join('');
  return `<header class="pdf-header"><p>${e(en?'LEARNING WORKSHEET':'PHIẾU HỌC TẬP')}</p><h1>${e(en?'Historical decision role-play':'Nhập vai quyết sách')} - ${e(characterName)}</h1><div class="pdf-participant">${participantRows.map(([label,value])=>`<p><b>${e(label)}:</b> ${e(value)}</p>`).join('')}</div></header><section class="pdf-context"><p><b>${e(en?'Learner role':'Vai người học')}:</b> ${e(role)}</p><p><b>${e(en?'NPC role':'Vai NPC')}:</b> ${e(npcRole)}</p><p><b>${e(en?'Setting':'Bối cảnh')}:</b> ${e(setting)}</p><p class="pdf-notice">${e(en?'Educational simulation. Indicators and choice consequences are not historical facts.':'Mô phỏng giáo dục. Chỉ số và hệ quả do lựa chọn tạo ra không phải dữ kiện lịch sử.')}</p></section><main>${turns||`<p>${e(en?'No completed role-play turn is available.':'Chưa có lượt nhập vai hoàn chỉnh để xuất.')}</p>`}</main>`;
}
const __HistoryAIResponseUtils={AI_SPEECH_RATE,buildQaSpeech,buildWhatifSpeech,parseRoleplayHistory,buildRoleplayWorksheetMarkup,roleMetricText};
if(typeof module!=='undefined'&&module.exports)module.exports=__HistoryAIResponseUtils;
if(typeof window!=='undefined'){
(()=>{
const CFG=window.HISTORY_APP_CONFIG||{}; const API=CFG.API_BASE_URL||""; let profile=null;
const $=id=>document.getElementById(id); const qs=(s,r=document)=>r.querySelector(s); const qsa=(s,r=document)=>[...r.querySelectorAll(s)];
const state={lang:'vi',name:'',className:'',school:'',audio:true,sessionStart:0,analyticsStart:0,sessionId:'',visitorId:'',analyticsEnded:false,narrationLogged:false,roleEndedLogged:false,mainStarted:false,narrationShouldResume:false,narrationPrimed:false,currentTTS:null,currentTTSUrl:null,currentUtterance:null,ttsAbortController:null,aiAbortController:null,aiRequestId:0,qaCount:0,whatifCount:0,roleCount:0,questions:[],journey:{artifact:false,profile:false,qa:false,whatif:false,role:false},roleHistory:[],roleTurn:1,roleActive:false,dustDone:false,brush:false,idleTimer:null,audioUnlocked:false,dustStream:null,dustAudioContext:null};
const UI={vi:{start:'Bắt đầu khám phá',name:'Tên người tham gia',namePh:'Nhập họ và tên…',classLabel:'Lớp',classOptional:'không bắt buộc',classPh:'Ví dụ: 10A1',schoolLabel:'Trường',schoolOptional:'không bắt buộc',schoolPh:'Tên trường',nameRequired:'Vui lòng nhập tên người tham gia trước khi bắt đầu.',modelLoading:'Đang tải hiện vật.',modelError:'Không tải được mô hình 3D.',retry:'Tải lại mô hình',connected:'● Đã kết nối',offline:'● Mất kết nối',profile:'Hồ sơ',profileSub:'Thông tin & nguồn',tools:'CÔNG CỤ HỌC TẬP',qa:'Tra cứu sử liệu',qaSub:'Đặt câu hỏi lịch sử',whatif:'Giả định lịch sử',whatifSub:'Phân tích “nếu như”',role:'Nhập vai quyết sách',roleSub:'Chọn phương án xử lý',dustEyebrow:'KHÁM PHÁ HIỆN VẬT',dustTitle:'Thổi vào micro hoặc quét lớp bụi thời gian',dustSub:'Micro chỉ nhận cường độ hơi thổi. Không phát âm thanh quét hoặc thổi.',brush:'Dùng chổi',skip:'Bỏ qua',profileEyebrow:'HỒ SƠ NHÂN VẬT',timeline:'Dòng thời gian',info:'Thông tin đầy đủ',qaHelp:'Câu trả lời phải chỉ ra dữ kiện nền, nguồn hỗ trợ và phần cần kiểm chứng.',qaPlaceholder:'Đặt câu hỏi lịch sử…',qaSend:'Tra cứu',qaEmpty:'Chọn một câu gợi ý hoặc đặt câu hỏi của bạn.',whatifHelp:'Mô phỏng để học quan hệ nguyên nhân–hậu quả, không phải dự đoán lịch sử.',whatifPlaceholder:'Nếu một điều kiện lịch sử thay đổi thì…',whatifSend:'Phân tích',whatifEmpty:'Mỗi lần chỉ thay đổi một điều kiện để phân tích rõ hơn.',roleHelp:'Cân nhắc quân sự, ngoại giao, lòng dân và hậu cần.',roleStart:'Bắt đầu tình huống',roleRestart:'Bắt đầu tình huống mới',roleMetrics:'Chỉ số mô phỏng',roleExport:'Xuất phiếu học tập',simulation:'⚑ Mô phỏng giáo dục',sources:'Nguồn sử liệu',sourcesHelp:'Mỗi nguồn có vai trò khác nhau; không dùng một nguồn hiện đại thay cho mọi chi tiết cổ.',guide:'Cách khám phá',journey:'Tiến trình khám phá',summary:'Hành trình khám phá',summaryBtn:'Xem tổng kết hành trình',summarySub:'Thời gian • hoạt động • tiến trình',pdf:'Xuất PDF',newSession:'Phiên mới',processing:'Đang xử lý…',error:'Không thể kết nối AI. Hãy thử lại.',mic:'🎙 Mic',micStop:'⏹ Dừng',done:'Hoàn tất.',source:'Nguồn',openSource:'Mở nguồn gốc ↗'},en:{start:'Start exploring',name:'Participant name',namePh:'Enter full name…',classLabel:'Class',classOptional:'optional',classPh:'Example: 10A1',schoolLabel:'School',schoolOptional:'optional',schoolPh:'School name',nameRequired:'Please enter the participant name before starting.',modelLoading:'Loading 3D exhibit.',modelError:'Could not load the 3D model.',retry:'Reload model',connected:'● Connected',offline:'● Offline',profile:'Profile',profileSub:'Information & sources',tools:'LEARNING TOOLS',qa:'Historical inquiry',qaSub:'Ask a history question',whatif:'Counterfactual',whatifSub:'Analyze a “what if”',role:'Decision role-play',roleSub:'Choose a course of action',dustEyebrow:'DISCOVER THE EXHIBIT',dustTitle:'Blow into the microphone or sweep away the dust of time',dustSub:'The microphone only detects airflow intensity. No sweeping or blowing sound is played.',brush:'Use brush',skip:'Skip',profileEyebrow:'HISTORICAL PROFILE',timeline:'Timeline',info:'Full profile',qaHelp:'Answers should identify evidence, supporting sources and points requiring verification.',qaPlaceholder:'Ask a historical question…',qaSend:'Inquiry',qaEmpty:'Choose a suggested question or enter your own.',whatifHelp:'A learning simulation for cause and effect, not a prediction of history.',whatifPlaceholder:'What if one historical condition changed…',whatifSend:'Analyze',whatifEmpty:'Change one condition at a time for a clearer analysis.',roleHelp:'Consider military, diplomacy, public support and logistics.',roleStart:'Start scenario',roleRestart:'Start new scenario',roleMetrics:'Simulation indicators',roleExport:'Export worksheet',simulation:'⚑ Educational simulation',sources:'Historical sources',sourcesHelp:'Different sources serve different purposes; a modern source does not replace medieval evidence for every detail.',guide:'How to explore',journey:'Exploration progress',summary:'Exploration summary',summaryBtn:'View journey summary',summarySub:'Time • activities • progress',pdf:'Export PDF',newSession:'New session',processing:'Processing…',error:'Could not connect to AI. Please try again.',mic:'🎙 Mic',micStop:'⏹ Stop',done:'Complete.',source:'Source',openSource:'Open original source ↗'}};
const t=k=>UI[state.lang][k]||k;
function newAnalyticsId(prefix='evt'){
  try{if(crypto?.randomUUID)return `${prefix}_${crypto.randomUUID()}`}catch{}
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,12)}`;
}
function identityHash(text=''){
  let h=2166136261;
  const s=String(text).normalize('NFKC').toLocaleLowerCase('vi-VN').replace(/\s+/g,' ').trim();
  for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}
  return (h>>>0).toString(36);
}
function ensureVisitorId(){
  const identity=[state.name,state.className,state.school].map(x=>String(x||'').trim()).join('|');
  const key=`history_visitor_${identityHash(identity)}`;
  try{
    let id=localStorage.getItem(key);
    if(!id){id=newAnalyticsId('visitor');localStorage.setItem(key,id)}
    return id;
  }catch{return newAnalyticsId('visitor')}
}
function analyticsDuration(){
  return state.analyticsStart?Math.max(0,Math.round((Date.now()-state.analyticsStart)/1000)):0;
}
function analyticsPayload(eventType,{feature='',content='',metadata={},endedAt='',keepalive=false}={}){
  return {
    eventId:newAnalyticsId('event'),
    sessionId:state.sessionId,
    visitorId:state.visitorId,
    eventType,
    feature,
    content,
    language:state.lang,
    occurredAt:new Date().toISOString(),
    startedAt:state.analyticsStart?new Date(state.analyticsStart).toISOString():undefined,
    endedAt:endedAt||undefined,
    durationSeconds:analyticsDuration(),
    participant:{name:state.name,className:state.className,schoolName:state.school},
    characterId:profile?.id||CFG.DEFAULT_CHARACTER_ID||'ba-trieu',
    sessionMetadata:{characterId:profile?.id||'ba-trieu'},
    metadata,
    keepalive
  };
}
function sendAnalyticsEvent(eventType,options={}){
  if(!state.sessionId||!state.visitorId||!state.name||!profile)return Promise.resolve(null);
  const payload=analyticsPayload(eventType,options);
  delete payload.keepalive;
  return fetch(API+'/analytics-event',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify(payload),
    keepalive:Boolean(options.keepalive)
  }).then(async r=>{
    if(!r.ok)throw new Error(`analytics ${r.status}`);
    return r.json().catch(()=>({ok:true}));
  }).catch(e=>{console.warn('analytics event skipped',eventType,e?.message||e);return null});
}
function startAnalyticsSession(){
  state.analyticsStart=Date.now();
  state.sessionId=newAnalyticsId('session');
  state.visitorId=ensureVisitorId();
  state.analyticsEnded=false;
  state.narrationLogged=false;
  state.roleEndedLogged=false;
  void sendAnalyticsEvent('session_start',{feature:'Phiên học'});
  void sendAnalyticsEvent('page_view',{feature:'Trang nhân vật',content:profile?.name||'Bà Triệu'});
}
function endAnalyticsSession(reason='finish'){
  if(!state.sessionId||state.analyticsEnded)return Promise.resolve(null);
  state.analyticsEnded=true;
  return sendAnalyticsEvent('session_end',{
    feature:'Phiên học',
    content:reason,
    endedAt:new Date().toISOString(),
    keepalive:true,
    metadata:{reason}
  });
}
function setAudioButtonState(){
  const btn=$('audioBtn');
  const use=$('audioIconUse');
  if(use)use.setAttribute('href',state.audio?'#icon-sound-on':'#icon-sound-off');
  if(btn){
    const label=state.lang==='en'?(state.audio?'Sound on':'Sound off'):(state.audio?'Âm thanh đang bật':'Âm thanh đang tắt');
    btn.title=label;
    btn.setAttribute('aria-label',label);
  }
}
function esc(v=''){return escapeExportHtml(v);}
function playClick(){if(!state.audio)return;try{const C=window.AudioContext||window.webkitAudioContext;state.ctx||=new C();const c=state.ctx;if(c.state==='suspended')c.resume();const o=c.createOscillator(),g=c.createGain(),n=c.currentTime;o.type='triangle';o.frequency.setValueAtTime(300,n);o.frequency.exponentialRampToValueAtTime(170,n+.05);g.gain.setValueAtTime(.06,n);g.gain.exponentialRampToValueAtTime(.001,n+.065);o.connect(g).connect(c.destination);o.start(n);o.stop(n+.07)}catch{}}
document.addEventListener('click',e=>{if(e.target.closest('button'))playClick()});
async function loadProfile(){
  const fallback=CFG.DEFAULT_CHARACTER_ID||'ba-trieu';
  const requested=new URLSearchParams(location.search).get('character')||fallback;
  const id=/^[a-z0-9-]+$/i.test(requested)?requested:fallback;
  const response=await fetch(`./data/${id}.json`,{cache:'no-store'});
  if(!response.ok)throw new Error(`Không tải được hồ sơ (${response.status}).`);
  profile=await response.json();
  if(!profile?.id||!profile?.model||!profile?.narration?.vi||!profile?.narration?.en)throw new Error('Hồ sơ nhân vật thiếu dữ liệu bắt buộc.');
  $('historyModel').src=profile.model;$('narrationVi').src=profile.narration.vi;$('narrationEn').src=profile.narration.en;$('narrationVi').volume=1;$('narrationEn').volume=1;renderAll();
}
function renderAll(){document.documentElement.lang=state.lang; const en=state.lang==='en';document.title=`${en?'Interactive History Museum':'Bảo tàng lịch sử tương tác'} — ${en?profile.nameEn:profile.name}`;$('historyModel').alt=en?`3D model of ${profile.nameEn}`:`Mô hình 3D ${profile.name}`; $('introName').textContent=en?profile.nameEn:profile.name;$('introText').textContent=profile.intro[state.lang];$('introMeta').innerHTML=`<span>${esc(en?(profile.yearsEn||profile.years):profile.years)}</span><span>${esc(en?profile.dynastyEn:profile.dynasty)}</span><span>${esc(en?(profile.capitalEn||profile.capital):profile.capital)}</span>`;$('characterName').textContent=en?profile.nameEn:profile.name;$('periodText').textContent=en?profile.periodEn:profile.period;$('nameLabel').innerHTML=`${esc(t('name'))} <span class="required-mark" aria-hidden="true">*</span>`;$('playerName').placeholder=t('namePh');$('classLabel').innerHTML=`${esc(t('classLabel'))} <small>(${esc(t('classOptional'))})</small>`;$('playerClass').placeholder=t('classPh');$('schoolLabel').innerHTML=`${esc(t('schoolLabel'))} <small>(${esc(t('schoolOptional'))})</small>`;$('playerSchool').placeholder=t('schoolPh');$('startBtn').textContent=t('start');$('introLangBtn').textContent=en?'Tiếng Việt':'English';$('langBtn').textContent=en?'VI':'EN';setAudioButtonState();$('navProfileTitle').textContent=t('profile');$('navProfileSub').textContent=t('profileSub');$('learningLabel').textContent=t('tools');$('navQaTitle').textContent=t('qa');$('navQaSub').textContent=t('qaSub');$('navWhatifTitle').textContent=t('whatif');$('navWhatifSub').textContent=t('whatifSub');$('navRoleTitle').textContent=t('role');$('navRoleSub').textContent=t('roleSub');$('dustEyebrow').textContent=t('dustEyebrow');$('dustTitle').textContent=t('dustTitle');$('dustSub').textContent=t('dustSub');$('brushBtn').textContent=t('brush');$('skipDustBtn').textContent=t('skip');$('profileEyebrow').textContent=t('profileEyebrow');$('profileTitle').textContent=en?profile.nameEn:profile.name;$('profileLead').textContent=en?profile.intro.en:profile.intro.vi;$('timelineHeading').textContent=t('timeline');$('infoHeading').textContent=t('info');$('qaHeading').textContent=t('qa');$('qaHelp').textContent=t('qaHelp');$('qaInput').placeholder=profile.qaPlaceholder?.[state.lang]||t('qaPlaceholder');$('qaSendBtn').textContent=t('qaSend');$('qaMicBtn').textContent=t('mic');if(!$('qaResult').dataset.filled)$('qaResult').textContent=t('qaEmpty');$('whatifHeading').textContent=t('whatif');$('whatifHelp').textContent=t('whatifHelp');$('whatifInput').placeholder=profile.whatifPlaceholder?.[state.lang]||t('whatifPlaceholder');$('whatifSendBtn').textContent=t('whatifSend');$('whatifMicBtn').textContent=t('mic');if(!$('whatifResult').dataset.filled)$('whatifResult').textContent=t('whatifEmpty');$('roleHeading').textContent=t('role');$('roleHelp').textContent=`${profile.roleplay?.learnerRole?.[state.lang]||''} ${t('roleHelp')}`.trim();$('roleTurn').textContent=`${state.lang==='vi'?'Lượt':'Turn'} ${state.roleHistory.length?state.roleTurn:0} / ${Number(profile.roleplay?.maxTurns||6)}`;$('roleStartBtn').textContent=state.roleActive?t('roleRestart'):t('roleStart');$('roleExportBtn').textContent=t('roleExport');$('simulationLabel').textContent=t('simulation');$('sourcesHeading').textContent=t('sources');$('sourcesHelp').textContent=t('sourcesHelp');$('guideHeading').textContent=t('guide');$('journeyHeading').textContent=t('journey');$('journeySummaryTitle').textContent=t('summaryBtn');$('journeySummarySub').textContent=t('summarySub');$('summaryHeading').textContent=`${t('summary')} — ${en?profile.nameEn:profile.name}`;$('summaryPdfBtn').textContent=t('pdf');$('newSessionBtn').textContent=t('newSession');renderProfile();renderSources();renderSuggestions();renderJourney();renderGuide();}
function evidenceLabel(type=''){
  const key=String(type||'').toLowerCase();
  const isEn=state.lang==='en';
  if(key.includes('simulation'))return isEn?'Simulation':'Mô phỏng';
  if(key.includes('tradition')&&key.includes('disput'))return isEn?'Tradition and disputed point':'Truyền thuyết và điểm còn tranh luận';
  if(key.includes('tradition'))return isEn?'Tradition':'Truyền thuyết';
  if(key.includes('disput'))return isEn?'Disputed point':'Điểm còn tranh luận';
  if(key.includes('interpret')||key.includes('author_judgement')||key.includes('reception'))return isEn?'Scholarly interpretation':'Nhận định nghiên cứu/sử gia';
  if(key.includes('limit')||key.includes('uncertain'))return isEn?'Evidence limit':'Chưa đủ nguồn để khẳng định';
  if(key.includes('chronicle'))return isEn?'Chronicle record':'Dữ kiện theo chính sử';
  return isEn?'Historical evidence':'Dữ kiện lịch sử';
}
function renderProfile(){const en=state.lang==='en';$('profileStats').innerHTML=[[(en?'Years':'Năm'),en?(profile.yearsEn||profile.years):profile.years],[(en?'Polity':'Triều đại'),en?profile.dynastyEn:profile.dynasty],[(en?'Rule':'Trị vì'),en?(profile.reignEn||profile.reign):profile.reign],[(en?'Capital':'Kinh đô'),en?(profile.capitalEn||profile.capital):profile.capital]].map(([a,b])=>`<div class="stat"><small>${esc(a)}</small><b>${esc(b)}</b></div>`).join('');$('timeline').innerHTML=profile.timeline.map(x=>`<div class="timeline-item"><div class="timeline-year">${esc(x.year)}</div><div>${esc(en?x.en:x.vi)}<div class="source-inline">${x.sources.map(s=>`<button class="source-chip" data-source="${s}">${t('source')} ${s}</button>`).join('')}</div></div></div>`).join('');$('profileSections').innerHTML=profile.profileSections.map(x=>`<article class="profile-section"><h4>${esc(en?x.titleEn:x.title)}</h4><p>${esc(en?x.bodyEn:x.body)}</p>${x.evidenceType?`<p class="evidence-tag"><i>${esc(en?'Evidence category: ':'Phân loại: ')}${esc(evidenceLabel(x.evidenceType))}</i></p>`:''}<div class="source-inline">${x.sources.map(s=>`<button class="source-chip" data-source="${s}">${t('source')} ${s}</button>`).join('')}</div></article>`).join('');}
function renderSources(){const en=state.lang==='en';$('sourcesList').innerHTML=profile.sources.map(s=>`<article class="source-card" id="src-${s.id}"><h4>${esc(en?s.titleEn:s.title)}</h4><p><b>${esc(en?s.orgEn:s.org)}</b></p><p>${esc(en?s.typeEn:s.type)}</p><a href="${esc(s.url)}" target="_blank" rel="noopener">${t('openSource')}</a></article>`).join('')}
function renderSuggestions(){const en=state.lang==='en';const make=(arr,target,input)=>$(target).innerHTML=arr.map(x=>`<button class="chip" data-fill="${esc(x)}" data-input="${input}">${esc(x)}</button>`).join('');make(profile.qaSuggestions[en?'en':'vi'],'qaSuggestions','qaInput');make(profile.whatifSuggestions[en?'en':'vi'],'whatifSuggestions','whatifInput')}
function renderGuide(){const items=state.lang==='vi'?['Kéo mô hình để xoay; chụm hoặc cuộn để phóng to.','Mở Hồ sơ để xem timeline và nguồn sử liệu.','Tra cứu sử liệu dùng kho dữ kiện đã biên tập.','Giả định lịch sử chỉ là mô phỏng nguyên nhân–hậu quả.','Nhập vai giúp cân nhắc quân sự, ngoại giao, lòng dân và hậu cần.']:['Drag the model to rotate; pinch or scroll to zoom.','Open Profile to inspect the timeline and sources.','Historical inquiry uses a curated evidence base.','Counterfactual analysis is a cause-and-effect learning simulation.','Role-play weighs military, diplomacy, public support and logistics.'];$('guideList').innerHTML=items.map(x=>`<li>${esc(x)}</li>`).join('')}
function renderJourney(){const en=state.lang==='en';const names=en?{artifact:'Exhibit discovered',profile:'Profile opened',qa:'Historical inquiry used',whatif:'Counterfactual used',role:'Role-play used'}:{artifact:'Đã khám phá hiện vật',profile:'Đã mở hồ sơ',qa:'Đã tra cứu sử liệu',whatif:'Đã thử giả định',role:'Đã nhập vai'};$('journeyList').innerHTML=Object.keys(names).map(k=>`<div class="journey-item"><span>${names[k]}</span><b>${state.journey[k]?'✓':'○'}</b></div>`).join('')}

function primeInstantSpeech(){
  if(!('speechSynthesis' in window)||!('SpeechSynthesisUtterance' in window))return;
  try{
    const u=new SpeechSynthesisUtterance('\u200B');
    u.volume=0;u.rate=1;
    speechSynthesis.speak(u);
    setTimeout(()=>speechSynthesis.cancel(),0);
  }catch{}
}
function stopAIResponseAudio(){
  try{speechSynthesis?.cancel()}catch{}
  state.currentUtterance=null;
  if(state.ttsAbortController){try{state.ttsAbortController.abort()}catch{}state.ttsAbortController=null}
  if(state.currentTTS){
    try{state.currentTTS.pause();state.currentTTS.currentTime=0;state.currentTTS.src=''}catch{}
    state.currentTTS=null;
  }
  if(state.currentTTSUrl){try{URL.revokeObjectURL(state.currentTTSUrl)}catch{}state.currentTTSUrl=null}
}
function abortCurrentAIRequest(){
  if(state.aiAbortController){try{state.aiAbortController.abort()}catch{}state.aiAbortController=null}
}
function stopCurrentAIWork(){
  stopAIResponseAudio();
  abortCurrentAIRequest();
  state.aiRequestId++;
}
function beginAIRequest(){
  stopAIResponseAudio();
  abortCurrentAIRequest();
  const controller=new AbortController();
  state.aiAbortController=controller;
  const requestId=++state.aiRequestId;
  return {controller,requestId};
}
function getInstantVoice(){
  if(!('speechSynthesis' in window))return null;
  const voices=speechSynthesis.getVoices?.()||[];
  if(!voices.length)return null;

  if(state.lang==='en'){
    // Ưu tiên giọng Anh. KHÔNG fallback sang giọng Việt.
    return voices.find(v=>(v.lang||'').toLowerCase()==='en-us') ||
           voices.find(v=>(v.lang||'').toLowerCase()==='en-gb') ||
           voices.find(v=>(v.lang||'').toLowerCase().startsWith('en')) ||
           null;
  }

  // Tiếng Việt chỉ dùng giọng Việt nếu thiết bị có.
  return voices.find(v=>(v.lang||'').toLowerCase()==='vi-vn') ||
         voices.find(v=>(v.lang||'').toLowerCase().startsWith('vi')) ||
         null;
}
function warmSpeechVoices(){
  if(!('speechSynthesis' in window))return;
  try{speechSynthesis.getVoices()}catch{}
}
if('speechSynthesis' in window){
  warmSpeechVoices();
  try{speechSynthesis.addEventListener('voiceschanged',warmSpeechVoices)}catch{}
}
function speakWithBrowserVoice(text,voice){
  if(!voice||!('speechSynthesis' in window)||!('SpeechSynthesisUtterance' in window))return false;
  try{
    const u=new SpeechSynthesisUtterance(String(text).replace(/[*#_`]/g,''));
    // QUAN TRỌNG: chỉ dùng voice đã xác nhận đúng ngôn ngữ.
    u.voice=voice;
    u.lang=state.lang==='vi'?'vi-VN':'en-US';
    u.volume=1;
    u.rate=AI_SPEECH_RATE;
    u.pitch=1;
    state.currentUtterance=u;
    u.onend=u.onerror=()=>{if(state.currentUtterance===u)state.currentUtterance=null};
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
    return true;
  }catch{return false}
}

function splitFastTTS(text){
  const clean=String(text||'').replace(/\s+/g,' ').trim();
  if(clean.length<=180)return [clean,''];

  // Ưu tiên cắt ở cuối câu để phần mở đầu nghe tự nhiên.
  const min=70,max=190;
  let cut=-1;
  for(let i=min;i<=Math.min(max,clean.length-1);i++){
    if(/[.!?…]/.test(clean[i]))cut=i+1;
  }
  // Không có dấu kết câu: tìm dấu phẩy/chấm phẩy gần 150 ký tự.
  if(cut<0){
    for(let i=Math.min(170,clean.length-1);i>=90;i--){
      if(/[,;:]/.test(clean[i])){cut=i+1;break}
    }
  }
  // Cuối cùng cắt ở khoảng trắng để không chẻ đôi từ.
  if(cut<0){
    cut=Math.min(150,clean.length-1);
    while(cut>90&&!/\s/.test(clean[cut]))cut--;
  }
  return [clean.slice(0,cut).trim(),clean.slice(cut).trim()];
}

async function fetchTTSBlob(text,lang,controller){
  const r=await fetch(API+'/speak',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({text,lang,characterId:profile.id}),
    signal:controller.signal
  });
  if(!r.ok||controller.signal.aborted)throw new Error('TTS failed');
  return await r.blob();
}

function playAudioBlob(blob,controller){
  return new Promise(resolve=>{
    if(controller.signal.aborted)return resolve();
    const url=URL.createObjectURL(blob);
    state.currentTTSUrl=url;
    const a=new Audio(url);
    a.volume=1;
    a.playbackRate=AI_SPEECH_RATE;
    a.preload='auto';
    state.currentTTS=a;
    const cleanup=()=>{
      if(state.currentTTS===a)state.currentTTS=null;
      if(state.currentTTSUrl===url)state.currentTTSUrl=null;
      try{URL.revokeObjectURL(url)}catch{}
      resolve();
    };
    a.onended=cleanup;
    a.onerror=cleanup;
    controller.signal.addEventListener('abort',()=>{
      try{a.pause();a.currentTime=0;a.src=''}catch{}
      cleanup();
    },{once:true});
    a.play().catch(cleanup);
  });
}

function silentPreparedSpeech(){
  return {mode:'silent',start:()=>Promise.resolve()};
}

async function prepareAIResponseSpeech(text){
  if(!state.audio||!text)return silentPreparedSpeech();
  stopAIResponseAudio();
  const requestLang=state.lang;
  const cleanText=String(text).replace(/[*#_`]/g,'').replace(/\s+/g,' ').trim();
  if(!cleanText)return silentPreparedSpeech();

  // Nếu thiết bị có đúng voice của ngôn ngữ hiện tại, phần âm thanh đã sẵn sàng ngay.
  const voice=getInstantVoice();
  if(voice){
    return {
      mode:'browser',
      start:()=>{
        if(!state.audio||state.lang!==requestLang)return Promise.resolve();
        speakWithBrowserVoice(cleanText,voice);
        return Promise.resolve();
      }
    };
  }

  // Không có voice phù hợp: chuẩn bị chunk TTS đầu tiên TRƯỚC khi cho chữ xuất hiện.
  // Chunk còn lại được tạo song song để giảm khoảng nghỉ giữa hai phần.
  const controller=new AbortController();
  state.ttsAbortController=controller;
  const [first,rest]=splitFastTTS(cleanText);
  try{
    const firstPromise=fetchTTSBlob(first,requestLang,controller);
    const restPromise=rest
      ?fetchTTSBlob(rest,requestLang,controller).then(blob=>({blob}),error=>({error}))
      :null;
    const firstBlob=await firstPromise;
    if(controller.signal.aborted||state.lang!==requestLang||!state.audio)return silentPreparedSpeech();

    return {
      mode:'openai',
      start:async()=>{
        if(controller.signal.aborted||state.lang!==requestLang||!state.audio)return;
        try{
          await playAudioBlob(firstBlob,controller);
          if(restPromise&&!controller.signal.aborted&&state.lang===requestLang&&state.audio){
            const restResult=await restPromise;
            if(restResult?.error)throw restResult.error;
            if(restResult?.blob&&!controller.signal.aborted&&state.lang===requestLang&&state.audio){
              await playAudioBlob(restResult.blob,controller);
            }
          }
        }catch(e){
          if(e?.name!=='AbortError'&&!controller.signal.aborted)console.warn('Prepared TTS error',e);
        }finally{
          if(state.ttsAbortController===controller)state.ttsAbortController=null;
        }
      }
    };
  }catch(e){
    if(state.ttsAbortController===controller)state.ttsAbortController=null;
    if(e?.name!=='AbortError'&&!controller.signal.aborted)console.warn('TTS preparation error',e);
    return silentPreparedSpeech();
  }
}

async function speakInstant(text){
  const prepared=await prepareAIResponseSpeech(text);
  return prepared.start();
}

// Giữ hàm fallback để tương thích nếu nơi khác còn gọi trực tiếp.
async function speakOpenAIFallback(text){
  return speakInstant(text);
}

function openPanel(id){stopAIResponseAudio();pauseNarration(true);qsa('.panel').forEach(p=>p.classList.add('hidden'));qsa('.tool-card').forEach(b=>b.classList.remove('active'));$(id).classList.remove('hidden');$('backdrop').classList.remove('hidden');const btn=qs(`[data-panel="${id}"]`);if(btn)btn.classList.add('active');if(id==='profilePanel'){state.journey.profile=true;renderJourney();void sendAnalyticsEvent('profile_open',{feature:'Hồ sơ'});void sendAnalyticsEvent('timeline_view',{feature:'Hồ sơ',metadata:{visibleWithProfile:true}})}if(id==='qaPanel'){state.journey.qa=true;void sendAnalyticsEvent('qa_open',{feature:'Tra cứu sử liệu'})}if(id==='whatifPanel'){state.journey.whatif=true;void sendAnalyticsEvent('whatif_open',{feature:'Giả định lịch sử'})}if(id==='roleplayPanel'){state.journey.role=true;void sendAnalyticsEvent('roleplay_open',{feature:'Nhập vai quyết sách'})}}
function closePanels(){stopCurrentAIWork();qsa('.panel').forEach(p=>p.classList.add('hidden'));$('backdrop').classList.add('hidden');qsa('.tool-card').forEach(b=>b.classList.remove('active'));resumeNarration()}
function narration(){return state.lang==='vi'?$('narrationVi'):$('narrationEn')}
function unlockNarrationAudio(){
  if(!state.audio)return;
  const a=narration();
  try{
    // iPhone/Safari: bắt đầu media ngay trong thao tác bấm của người dùng,
    // nhưng GIỮ MUTED suốt màn quét bụi. Không bỏ mute trong Promise .then().
    a.pause();
    try{a.currentTime=0}catch{}
    a.volume=1;
    a.loop=true;
    a.muted=true;
    const p=a.play();
    if(p&&typeof p.then==='function'){
      p.then(()=>{
        state.audioUnlocked=true;
        state.narrationPrimed=true;
        // CỐ Ý không pause và không unmute ở đây.
      }).catch(()=>{
        a.loop=false;
        state.narrationPrimed=false;
      });
    }else{
      state.audioUnlocked=true;
      state.narrationPrimed=true;
    }
  }catch{}
}
function releaseDustMicro(){
  try{state.dustStream?.getTracks?.().forEach(track=>track.stop())}catch{}
  state.dustStream=null;
  try{if(state.dustAudioContext&&state.dustAudioContext.state!=='closed')state.dustAudioContext.close()}catch{}
  state.dustAudioContext=null;
}
function beginNarrationAfterDust(){
  if(!state.audio)return;
  if(!state.narrationLogged){state.narrationLogged=true;void sendAnalyticsEvent('narration_play',{feature:'Thuyết minh',metadata:{language:state.lang}})}
  const a=narration();
  try{
    // Chỉ tại thời điểm hiện vật đã mở xong mới cho người dùng nghe.
    a.loop=false;
    try{a.currentTime=0}catch{}
    a.volume=1;
    a.muted=false;
    state.narrationPrimed=false;
    const p=a.play();
    if(p&&typeof p.catch==='function')p.catch(()=>{
      state.narrationShouldResume=true;
    });
  }catch{
    state.narrationShouldResume=true;
  }
}
function playNarrationNow(){
  if(!state.audio)return;
  const a=narration();
  a.muted=false;a.volume=1;
  const p=a.play();
  if(p&&typeof p.catch==='function')p.catch(()=>{
    // Nếu Safari vẫn chặn, giữ trạng thái để nút loa chỉ cần resume, không phát lại từ đầu.
    state.narrationShouldResume=true;
  });
}
function pauseNarration(remember=false){const a=narration();const wasPlaying=!a.paused;if(remember&&(wasPlaying||state.narrationShouldResume))state.narrationShouldResume=true;a.pause();if(wasPlaying&&state.mainStarted)void sendAnalyticsEvent('narration_pause',{feature:'Thuyết minh',metadata:{language:state.lang,currentTime:Math.round(a.currentTime||0)}})}
function resumeNarration(){if(!state.audio||!state.narrationShouldResume)return;state.narrationShouldResume=false;narration().play().catch(()=>{})}
function startMain(){state.sessionStart=Date.now();state.mainStarted=true;$('header').classList.remove('hidden');$('mainDock').classList.remove('hidden');$('utilityBar').classList.remove('hidden');state.journey.artifact=true;renderJourney();void sendAnalyticsEvent('character_open',{feature:'Hiện vật',content:profile?.name||''});if(state.audio){state.narrationShouldResume=false;beginNarrationAfterDust()}resetIdle()}
function initDust(){const c=$('dustCanvas'),ctx=c.getContext('2d',{willReadFrequently:true});function size(){c.width=c.clientWidth;c.height=c.clientHeight;ctx.globalCompositeOperation='source-over';ctx.fillStyle='#6c5a45';ctx.fillRect(0,0,c.width,c.height);for(let i=0;i<150;i++){ctx.fillStyle=`rgba(30,25,20,${Math.random()*.18})`;ctx.beginPath();ctx.arc(Math.random()*c.width,Math.random()*c.height,Math.random()*28,0,Math.PI*2);ctx.fill()}}size();addEventListener('resize',()=>{if(!state.dustDone)size()});let drawing=false,last=null,started=false;const fade=()=>{if(started)return;started=true;$('dustInstruction').classList.add('is-fading')};function erase(x,y,rad=55){fade();ctx.globalCompositeOperation='destination-out';ctx.beginPath();ctx.arc(x,y,rad,0,Math.PI*2);ctx.fill();check()};function pos(e){const r=c.getBoundingClientRect(),p=e.touches?.[0]||e;return{x:p.clientX-r.left,y:p.clientY-r.top}}c.addEventListener('pointerdown',e=>{if(!state.brush)return;drawing=true;last=pos(e);erase(last.x,last.y)});c.addEventListener('pointermove',e=>{if(!drawing||!state.brush)return;const p=pos(e);erase(p.x,p.y,48);last=p});addEventListener('pointerup',()=>drawing=false);$('brushBtn').onclick=()=>{state.brush=true;fade();showToast(state.lang==='vi'?'Đã bật chế độ chổi.':'Brush mode enabled.')};$('skipDustBtn').onclick=()=>finishDust();let checks=0;const revealThreshold=48;function check(){if(++checks%5)return;const d=ctx.getImageData(0,0,c.width,c.height).data;let clear=0,total=d.length/4;for(let i=3;i<d.length;i+=4)if(d[i]<100)clear++;const rawPct=Math.min(100,Math.round(clear/total*100));const displayPct=Math.min(100,Math.round(rawPct/revealThreshold*100));$('dustProgressBar').style.width=displayPct+'%';$('dustProgressText').textContent=displayPct+'%';if(rawPct>=revealThreshold||displayPct>=100)finishDust()}navigator.mediaDevices?.getUserMedia({audio:true}).then(stream=>{state.dustStream=stream;const C=window.AudioContext||window.webkitAudioContext,ac=new C();state.dustAudioContext=ac;const an=ac.createAnalyser(),src=ac.createMediaStreamSource(stream);src.connect(an);an.fftSize=256;const arr=new Uint8Array(an.frequencyBinCount);let streak=0;function tick(){if(state.dustDone)return;an.getByteFrequencyData(arr);let avg=arr.reduce((a,b)=>a+b,0)/arr.length;if(avg>52){fade();streak++;for(let i=0;i<(streak>8?3:1);i++)erase(Math.random()*c.width,Math.random()*c.height,streak>8?78:58)}else streak=Math.max(0,streak-2);requestAnimationFrame(tick)}tick()}).catch(()=>{state.brush=true})}
function finishDust(){if(state.dustDone)return;state.dustDone=true;releaseDustMicro();$('dustProgressBar').style.width='100%';$('dustProgressText').textContent='100%';$('dustInstruction').classList.add('is-fading');$('dustCanvas').style.opacity='0';$('secretText').textContent=profile.dustSecret[state.lang];setTimeout(()=>{$('dustScreen').classList.add('hidden');startMain()},1500)}
function showToast(m){$('toast').textContent=m;$('toast').classList.remove('hidden');clearTimeout(state.toastTimer);state.toastTimer=setTimeout(()=>$('toast').classList.add('hidden'),2200)}
async function api(path,body,signal=null){const r=await fetch(API+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,characterId:profile.id,lang:state.lang}),signal});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.message||'API error');return d}
function sourceButtons(ids=[]){return ids.map(id=>`<button class="source-chip" data-source="${id}">${t('source')} ${id}</button>`).join('')}
async function sendQa(){
  const q=$('qaInput').value.trim();if(!q)return;
  primeInstantSpeech();
  const {controller,requestId}=beginAIRequest();
  $('qaStatus').textContent=t('processing');
  $('qaResult').textContent='';
  $('qaResult').dataset.filled='1';
  try{
    const d=await api('/ask',{question:q},controller.signal);
    if(controller.signal.aborted||requestId!==state.aiRequestId)return;

    // Chuẩn bị phần âm thanh trước; chữ vẫn để trống trong lúc chờ.
    const preparedSpeech=await prepareAIResponseSpeech(buildQaSpeech(d));
    if(controller.signal.aborted||requestId!==state.aiRequestId)return;
    if(state.aiAbortController===controller)state.aiAbortController=null;

    state.qaCount++;state.questions.push(q);state.journey.qa=true;
    void sendAnalyticsEvent('ask_question',{feature:'Tra cứu sử liệu',content:q,metadata:{answerType:d.answerType||'',sourceIds:Array.isArray(d.sourceIds)?d.sourceIds:[]}});
    $('qaResult').innerHTML=`<div class="result-block"><h4>${state.lang==='vi'?'Câu trả lời':'Answer'}</h4><p>${esc(d.reply||'')}</p></div><div class="result-block"><h4>${state.lang==='vi'?'Dữ kiện hỗ trợ':'Supporting evidence'}</h4>${d.evidencePoints?.length?`<ul>${d.evidencePoints.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:`<p>${state.lang==='vi'?'Chưa đủ nguồn để khẳng định.':'Insufficient evidence to confirm.'}</p>`}</div><div class="result-block"><h4>${state.lang==='vi'?'Nguồn':'Sources'}</h4><div class="source-inline">${sourceButtons(d.sourceIds)}</div></div><div class="result-block"><h4>${state.lang==='vi'?'Ghi chú kiểm chứng':'Verification note'}</h4><p><i>${esc(d.evidenceNote||'')}</i></p></div>`;
    $('qaStatus').textContent=t('done');renderJourney();
    void preparedSpeech.start();
  }catch(e){if(e?.name==='AbortError'||controller.signal.aborted)return;$('qaStatus').textContent=t('error')}
}
async function sendWhatif(){
  const q=$('whatifInput').value.trim();if(!q)return;
  primeInstantSpeech();
  const {controller,requestId}=beginAIRequest();
  $('whatifStatus').textContent=t('processing');
  $('whatifResult').textContent='';
  $('whatifResult').dataset.filled='1';
  try{
    const d=await api('/whatif',{scenario:q,history:[]},controller.signal);
    if(controller.signal.aborted||requestId!==state.aiRequestId)return;

    const preparedSpeech=await prepareAIResponseSpeech(buildWhatifSpeech(d,state.lang));
    if(controller.signal.aborted||requestId!==state.aiRequestId)return;
    if(state.aiAbortController===controller)state.aiAbortController=null;

    state.whatifCount++;state.questions.push(q);state.journey.whatif=true;
    void sendAnalyticsEvent('whatif_question',{feature:'Giả định lịch sử',content:q,metadata:{sourceIds:Array.isArray(d.sourceIds)?d.sourceIds:[]}});
    $('whatifResult').innerHTML=`<div class="result-block"><h4>${state.lang==='vi'?'Mốc có thật':'Historical baseline'}</h4><p>${esc(d.baseline||'')}</p><div class="source-inline">${sourceButtons(d.sourceIds)}</div></div><div class="result-block"><h4>${state.lang==='vi'?'Điều kiện thay đổi':'Changed assumption'}</h4><p>${esc(d.changedAssumption||'')}</p></div><div class="result-block"><h4>${state.lang==='vi'?'Hệ quả có thể':'Possible consequences'}</h4><ol>${(d.consequences||[]).map(x=>`<li>${esc(x)}</li>`).join('')}</ol></div><div class="result-block"><h4>${state.lang==='vi'?'Điểm bất định':'Uncertainty'}</h4><p>${esc(d.uncertainty||'')}</p></div>`;
    $('whatifStatus').textContent=t('done');renderJourney();
    void preparedSpeech.start();
  }catch(e){if(e?.name==='AbortError'||controller.signal.aborted)return;$('whatifStatus').textContent=t('error')}
}
function roleMetricLabel(value){
  const n=Number(value);
  if(Number.isFinite(n))return roleMetricText(n,state.lang);
  const text=String(value??'').trim();
  return text|| (state.lang==='vi'?'Trung bình':'Average');
}
function startNewRoleScenario(){
  const wasActive=state.roleActive;
  stopCurrentAIWork();
  state.roleHistory=[];
  state.roleTurn=1;
  state.roleActive=true;
  state.roleEndedLogged=false;
  void sendAnalyticsEvent(wasActive?'roleplay_new_scenario':'roleplay_start',{feature:'Nhập vai quyết sách'});
  $('roleTurn').textContent=`${state.lang==='vi'?'Lượt':'Turn'} 1 / ${Number(profile.roleplay?.maxTurns||6)}`;
  $('roleStatus').textContent='';
  $('roleChoices').innerHTML='';
  $('roleResult').innerHTML='';
  $('roleResult').dataset.filled='';
  $('roleExportBtn').classList.add('hidden');
  $('roleStartBtn').textContent=t('roleRestart');
  roleTurn();
}
async function roleTurn(choice=null){
  primeInstantSpeech();
  const {controller,requestId}=beginAIRequest();
  if(choice)state.roleHistory.push({role:'user',content:choice});
  $('roleStatus').textContent=t('processing');
  $('roleChoices').innerHTML='';
  $('roleResult').textContent='';
  $('roleResult').dataset.filled='1';
  try{
    const d=await api('/roleplay',{history:state.roleHistory,turn:state.roleTurn},controller.signal);
    if(controller.signal.aborted||requestId!==state.aiRequestId)return;

    const roleSpeech=[d.npcDialogue,(d.isGameOver||state.roleTurn>=Number(profile.roleplay?.maxTurns||6))?d.endReason:''].filter(Boolean).join('. ');
    const preparedSpeech=await prepareAIResponseSpeech(roleSpeech);
    if(controller.signal.aborted||requestId!==state.aiRequestId)return;
    if(state.aiAbortController===controller)state.aiAbortController=null;

    state.roleHistory.push({role:'assistant',content:JSON.stringify(d)});
    if(choice)void sendAnalyticsEvent('roleplay_choice',{feature:'Nhập vai quyết sách',content:choice,metadata:{turn:Math.max(1,state.roleTurn-1)}});
    const maxTurns=Number(profile.roleplay?.maxTurns||6);$('roleTurn').textContent=`${state.lang==='vi'?'Lượt':'Turn'} ${state.roleTurn} / ${maxTurns}`;
    const ev=d.evaluation||{};const evLabels=state.lang==='vi'?{military:'Quân sự',diplomacy:'Ngoại giao',publicSupport:'Lòng dân',logistics:'Hậu cần',politics:'Chính trị',governance:'Quản trị'}:{military:'Military',diplomacy:'Diplomacy',publicSupport:'Public support',logistics:'Logistics',politics:'Politics',governance:'Governance'};const evHtml=Object.entries(evLabels).filter(([k])=>ev[k]!==undefined&&ev[k]!==null&&ev[k]!=='').map(([k,label])=>`<li><b>${esc(label)}:</b> ${esc(roleMetricLabel(ev[k]))}</li>`).join('');$('roleResult').innerHTML=`${d.feedback?`<p><b>${state.lang==='vi'?'Nhận xét':'Feedback'}:</b> ${esc(d.feedback)}</p>`:''}<p>${esc(d.npcDialogue||'')}</p>${evHtml?`<p class="simulation-metrics-title"><b>${esc(t('roleMetrics'))}</b></p><ul class="simulation-metrics">${evHtml}</ul>`:''}<div class="source-inline">${sourceButtons(d.sourceIds)}</div>`;
    if(d.isGameOver||state.roleTurn>=Number(profile.roleplay?.maxTurns||6)){
      state.roleCount++;state.journey.role=true;
      if(!state.roleEndedLogged){state.roleEndedLogged=true;void sendAnalyticsEvent('roleplay_end',{feature:'Nhập vai quyết sách',content:d.endReason||'',metadata:{turn:state.roleTurn}})}
      $('roleResult').innerHTML+=`<hr><p><b>${state.lang==='vi'?'Tổng kết':'Summary'}:</b> ${esc(d.endReason||'')}</p>`;
      $('roleExportBtn').classList.remove('hidden');renderJourney();
    }else{
      (d.choices || []).forEach(c => {
        const text = typeof c === 'string'
          ? c
          : (c?.text || c?.label || c?.choice || c?.action || c?.title || '');
        if (!text) return;
        const b = document.createElement('button');
        b.className = 'choice-btn';
        b.textContent = text;
        b.onclick = () => {
          state.roleTurn++;
          roleTurn(text);
        };
        $('roleChoices').appendChild(b);
      });
    }
    $('roleStatus').textContent=t('done');
    void preparedSpeech.start();
  }catch(e){if(e?.name==='AbortError'||controller.signal.aborted)return;$('roleStatus').textContent=t('error')}
}
// Giữ tên speak() để các phần mã cũ tương thích, nhưng mặc định đọc tức thời.
function speak(text){speakInstant(text)}
function participantSnapshot(){return {name:state.name,className:state.className,school:state.school}}
function createPdfStage(sheet){
  const stage=document.createElement('div');
  stage.className='pdf-export-stage';
  stage.setAttribute('aria-hidden','true');
  stage.appendChild(sheet);
  document.body.appendChild(stage);
  return stage;
}
function createRoleplayExportSheet(){
  const sheet=document.createElement('section');
  sheet.className='pdf-export-sheet';
  sheet.lang=state.lang;
  sheet.innerHTML=buildRoleplayWorksheetMarkup({profile,participant:participantSnapshot(),history:state.roleHistory,lang:state.lang});
  return sheet;
}
function createSummaryExportSheet(){
  const sheet=document.createElement('section');
  sheet.className='pdf-export-sheet pdf-summary-sheet';
  sheet.lang=state.lang;
  sheet.innerHTML=$('summaryPrintable').innerHTML;
  return sheet;
}
async function savePdfSheet(sheet,filename){
  if(typeof window.html2pdf!=='function')throw new Error('PDF library unavailable');
  const stage=createPdfStage(sheet);
  try{
    if(document.fonts?.ready)await document.fonts.ready;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    await html2pdf().set({
      margin:[.42,.45,.42,.45],
      filename,
      pagebreak:{mode:['css','legacy']},
      image:{type:'jpeg',quality:.98},
      html2canvas:{scale:2,useCORS:true,backgroundColor:'#ffffff',logging:false},
      jsPDF:{unit:'in',format:'a4',orientation:'portrait'}
    }).from(sheet).save();
  }finally{stage.remove()}
}
async function exportRoleplayPdf(){
  const button=$('roleExportBtn');
  if(button.disabled)return;
  const original=button.textContent;
  button.disabled=true;
  button.textContent=state.lang==='vi'?'Đang tạo PDF…':'Creating PDF…';
  const filename=`Nhap_vai_${profile.id}.pdf`;
  try{
    await savePdfSheet(createRoleplayExportSheet(),filename);
    void sendAnalyticsEvent('pdf_export',{feature:'Nhập vai quyết sách',content:filename});
    showToast(state.lang==='vi'?'Đã tải phiếu học tập PDF.':'The PDF worksheet was downloaded.');
  }catch(e){
    console.error('Role-play PDF export failed',e);
    showToast(state.lang==='vi'?'Không thể tạo PDF. Hãy thử lại.':'Could not create the PDF. Please try again.');
  }finally{button.disabled=false;button.textContent=original}
}
async function exportSummaryPdf(){
  const button=$('summaryPdfBtn');
  if(button.disabled)return;
  const original=button.textContent;
  button.disabled=true;
  button.textContent=state.lang==='vi'?'Đang tạo PDF…':'Creating PDF…';
  const filename=`Tong_ket_${profile.id}.pdf`;
  try{
    await savePdfSheet(createSummaryExportSheet(),filename);
    void sendAnalyticsEvent('pdf_export',{feature:'Tổng kết',content:filename});
    showToast(state.lang==='vi'?'Đã tải PDF tổng kết.':'The summary PDF was downloaded.');
  }catch(e){
    console.error('Summary PDF export failed',e);
    showToast(state.lang==='vi'?'Không thể tạo PDF. Hãy thử lại.':'Could not create the PDF. Please try again.');
  }finally{button.disabled=false;button.textContent=original}
}
function showSummary(){const sec=state.sessionStart?Math.round((Date.now()-state.sessionStart)/1000):0,m=Math.floor(sec/60),s=sec%60,participant=[state.name,state.className,state.school].filter(Boolean).join(' • ');$('summarySub').textContent=`${participant} • ${m}:${String(s).padStart(2,'0')}`;$('summaryStats').innerHTML=[[state.lang==='vi'?'Thời gian':'Time',`${m}:${String(s).padStart(2,'0')}`],[t('qa'),state.qaCount],[t('whatif'),state.whatifCount],[t('role'),state.roleCount]].map(([a,b])=>`<div class="summary-card"><small>${esc(a)}</small><b>${esc(b)}</b></div>`).join('');$('summaryJourney').innerHTML=$('journeyList').innerHTML;openPanel('summaryPanel')}
function resetCamera(){$('historyModel').cameraOrbit='0deg 75deg 105%';$('historyModel').cameraTarget='auto auto auto'}
function changeLang(){const from=state.lang;stopCurrentAIWork();pauseNarration(false);state.lang=state.lang==='vi'?'en':'vi';void sendAnalyticsEvent('language_change',{feature:'Ngôn ngữ',content:`${from}->${state.lang}`,metadata:{from,to:state.lang}});warmSpeechVoices();qsa('.result-card').forEach(x=>{x.dataset.filled='';x.innerHTML=''});renderAll();if(state.mainStarted&&state.audio&&!qsa('.panel').some(p=>!p.classList.contains('hidden')))narration().play().catch(()=>{})}
function setupMic(btnId,inputId){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){$(btnId).onclick=()=>showToast(state.lang==='vi'?'Trình duyệt không hỗ trợ nhận dạng giọng nói.':'Speech recognition is not supported.');return}const r=new SR();r.interimResults=true;let active=false;$(btnId).onclick=()=>{if(active){r.stop();return}r.lang=state.lang==='vi'?'vi-VN':'en-US';try{r.start();active=true;$(btnId).textContent=t('micStop')}catch{}};r.onresult=e=>{let text='';for(let i=e.resultIndex;i<e.results.length;i++)text+=e.results[i][0].transcript;$(inputId).value=text};r.onend=()=>{active=false;$(btnId).textContent=t('mic')};r.onerror=()=>{active=false;$(btnId).textContent=t('mic')}}
function resetIdle(){clearTimeout(state.idleTimer);if(CFG.ENABLE_KIOSK_RESET!==false)state.idleTimer=setTimeout(()=>{void endAnalyticsSession('idle_reset');setTimeout(()=>location.reload(),80)},Number(CFG.KIOSK_IDLE_MS||180000))}
['pointerdown','keydown','touchstart'].forEach(ev=>addEventListener(ev,resetIdle,{passive:true}));
qsa('[data-panel]').forEach(b=>b.addEventListener('click',()=>openPanel(b.dataset.panel)));qsa('.panel-close').forEach(b=>b.addEventListener('click',closePanels));$('backdrop').onclick=closePanels;document.addEventListener('click',e=>{const s=e.target.closest('[data-source]');if(s){openPanel('sourcesPanel');setTimeout(()=>document.getElementById('src-'+s.dataset.source)?.scrollIntoView({behavior:'smooth',block:'center'}),100)}const f=e.target.closest('[data-fill]');if(f)$(f.dataset.input).value=f.dataset.fill});
$('startBtn').onclick=()=>{const name=$('playerName').value.trim();if(!name){$('participantError').textContent=t('nameRequired');$('playerName').focus();$('playerName').setAttribute('aria-invalid','true');return}$('participantError').textContent='';$('playerName').removeAttribute('aria-invalid');primeInstantSpeech();state.name=name;state.className=$('playerClass').value.trim();state.school=$('playerSchool').value.trim();startAnalyticsSession();unlockNarrationAudio();$('intro').classList.add('hidden');$('dustScreen').classList.remove('hidden');initDust()};$('introLangBtn').onclick=changeLang;$('langBtn').onclick=changeLang;$('resetCameraBtn').onclick=resetCamera;$('audioBtn').onclick=()=>{state.audio=!state.audio;setAudioButtonState();if(!state.audio){$('narrationVi').pause();$('narrationEn').pause();$('narrationVi').loop=false;$('narrationEn').loop=false;stopAIResponseAudio()}else if(state.mainStarted&&qsa('.panel').every(p=>p.classList.contains('hidden'))){state.narrationShouldResume=false;playNarrationNow()}};$('qaSendBtn').onclick=sendQa;$('whatifSendBtn').onclick=sendWhatif;$('roleStartBtn').onclick=startNewRoleScenario;$('journeySummaryBtn').onclick=showSummary;$('finishBtn').onclick=()=>{void endAnalyticsSession('finish');showSummary()};$('summaryPdfBtn').onclick=exportSummaryPdf;$('roleExportBtn').onclick=exportRoleplayPdf;$('newSessionBtn').onclick=()=>{void endAnalyticsSession('new_session');setTimeout(()=>location.reload(),80)};setupMic('qaMicBtn','qaInput');setupMic('whatifMicBtn','whatifInput');['playerName','playerClass','playerSchool'].forEach(id=>$(id).addEventListener('input',()=>{if(id==='playerName'&&$(id).value.trim()){$('participantError').textContent='';$(id).removeAttribute('aria-invalid')}}));$('playerName').addEventListener('keydown',e=>{if(e.key==='Enter')$('startBtn').click()});
addEventListener('pagehide',()=>{void endAnalyticsSession('pagehide')},{capture:true});
const model=$('historyModel');model.addEventListener('load',()=>{$('modelState').classList.add('hidden')});model.addEventListener('error',()=>{$('modelStateTitle').textContent=t('modelError');$('retryModelBtn').classList.remove('hidden')});$('retryModelBtn').onclick=()=>{model.src='';setTimeout(()=>model.src=profile.model,50)};
fetch(API+'/health').then(r=>r.ok?r.json():Promise.reject()).then(()=>{$('connectionBadge').textContent=t('connected');$('connectionBadge').className='connection ok'}).catch(()=>{$('connectionBadge').textContent=t('offline');$('connectionBadge').className='connection bad'});
loadProfile().catch(e=>{$('modelStateTitle').textContent='Lỗi tải dữ liệu';$('modelStateText').textContent=e.message});
})();
}
