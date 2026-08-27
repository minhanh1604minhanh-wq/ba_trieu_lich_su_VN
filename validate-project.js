'use strict';

const fs=require('fs');
const path=require('path');
const root=__dirname;
const failures=[];
const passes=[];
const read=relative=>fs.readFileSync(path.join(root,relative),'utf8');
const exists=relative=>fs.existsSync(path.join(root,relative));
const check=(name,condition,detail='')=>{
  if(condition)passes.push(name);
  else failures.push(`${name}${detail?`: ${detail}`:''}`);
};
const asArray=value=>Array.isArray(value)?value:[];
const bilingual=(obj,a='vi',b='en')=>Boolean(obj&&String(obj[a]||'').trim()&&String(obj[b]||'').trim());

function htmlIds(html){return [...html.matchAll(/\bid=["']([^"']+)["']/g)].map(match=>match[1]);}
function literalIdReferences(js){
  const refs=new Set();
  for(const match of js.matchAll(/\$\(["']([^"']+)["']\)/g))refs.add(match[1]);
  for(const match of js.matchAll(/getElementById\(["']([^"']+)["']\)/g))refs.add(match[1]);
  return [...refs];
}
function sourceRefs(item){return asArray(item?.sourceIds?.length?item.sourceIds:item?.sources);}
function walk(dir,output=[]){
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
    if(['node_modules','.git','.vercel'].includes(entry.name))continue;
    const absolute=path.join(dir,entry.name);
    if(entry.isDirectory())walk(absolute,output);else output.push(absolute);
  }
  return output;
}
function findDuplicateJsonKeys(text){
  const duplicates=[];
  const stack=[];
  let i=0;
  const skipWhitespace=()=>{while(i<text.length&&/\s/.test(text[i]))i++;};
  const readString=()=>{
    let result='';
    i++;
    while(i<text.length){
      const char=text[i++];
      if(char==='"')return result;
      if(char==='\\'){
        const escaped=text[i++];
        if(escaped==='u'){
          const hex=text.slice(i,i+4);i+=4;
          result+=String.fromCharCode(parseInt(hex,16));
        }else result+=escaped;
      }else result+=char;
    }
    throw new Error('Unterminated JSON string');
  };
  const skipPrimitive=()=>{while(i<text.length&&!/[,}\]]/.test(text[i]))i++;};
  const parseValue=()=>{
    skipWhitespace();
    if(text[i]==='{')return parseObject();
    if(text[i]==='[')return parseArray();
    if(text[i]==='"'){readString();return;}
    skipPrimitive();
  };
  const parseObject=()=>{
    i++;
    const keys=new Set();
    stack.push(keys);
    skipWhitespace();
    if(text[i]==='}'){i++;stack.pop();return;}
    while(i<text.length){
      skipWhitespace();
      if(text[i]!== '"')throw new Error(`Expected JSON key at ${i}`);
      const key=readString();
      if(keys.has(key))duplicates.push(key);else keys.add(key);
      skipWhitespace();
      if(text[i++]!==':')throw new Error(`Expected colon at ${i-1}`);
      parseValue();
      skipWhitespace();
      if(text[i]===','){i++;continue;}
      if(text[i]==='}'){i++;stack.pop();return;}
      throw new Error(`Expected comma or } at ${i}`);
    }
  };
  const parseArray=()=>{
    i++;
    skipWhitespace();
    if(text[i]===']'){i++;return;}
    while(i<text.length){
      parseValue();
      skipWhitespace();
      if(text[i]===','){i++;continue;}
      if(text[i]===']'){i++;return;}
      throw new Error(`Expected comma or ] at ${i}`);
    }
  };
  parseValue();
  return duplicates;
}

const dataFile='public/data/ba-trieu.json';
let profile={};
let rawJson='';
try{
  rawJson=read(dataFile);
  profile=JSON.parse(rawJson);
  check('JSON nhân vật parse được',true);
}catch(error){
  check('JSON nhân vật parse được',false,error.message);
}
try{
  const duplicateKeys=findDuplicateJsonKeys(rawJson);
  check('JSON không có duplicate key',duplicateKeys.length===0,[...new Set(duplicateKeys)].join(', '));
}catch(error){check('Kiểm tra duplicate key chạy được',false,error.message);}

const sources=asArray(profile.sources);
const sourceIds=new Set(sources.map(source=>source.id));
const historicalItems=[...asArray(profile.profileSections),...asArray(profile.timeline),...asArray(profile.facts)];
const usedSourceIds=new Set(historicalItems.flatMap(sourceRefs));
for(const key of ['name','period','years','reign','dynasty','capital'])for(const id of sourceRefs(profile.metadataEvidence?.[key]))usedSourceIds.add(id);
for(const id of sourceRefs(profile.intro))usedSourceIds.add(id);
for(const id of sourceRefs(profile.dustSecret))usedSourceIds.add(id);
for(const id of sourceRefs(profile.roleplay?.setting))usedSourceIds.add(id);

check('Slug là ba-trieu',profile.id==='ba-trieu');
check('Tên VI/EN đầy đủ',Boolean(profile.name==='Bà Triệu'&&profile.nameEn));
check('Metadata VI/EN đầy đủ',Boolean(profile.period&&profile.periodEn&&profile.years&&profile.yearsEn&&profile.reign&&profile.reignEn&&profile.dynasty&&profile.dynastyEn&&profile.capital&&profile.capitalEn));
check('Intro song ngữ',bilingual(profile.intro));
check('Màn bụi song ngữ',bilingual(profile.dustSecret));
check('Hồ sơ có 6–8 mục',asArray(profile.profileSections).length>=6&&asArray(profile.profileSections).length<=8,String(asArray(profile.profileSections).length));
check('Timeline có 6–8 mốc',asArray(profile.timeline).length>=6&&asArray(profile.timeline).length<=8,String(asArray(profile.timeline).length));
check('Facts nền đủ phong phú',asArray(profile.facts).length>=10,String(asArray(profile.facts).length));
check('Hồ sơ song ngữ',asArray(profile.profileSections).every(item=>item.title&&item.titleEn&&item.body&&item.bodyEn));
check('Timeline song ngữ',asArray(profile.timeline).every(item=>item.year&&item.vi&&item.en));
check('Facts song ngữ',asArray(profile.facts).every(item=>item.id&&item.vi&&item.en));
check('Gợi ý Tra cứu VI/EN',asArray(profile.qaSuggestions?.vi).length>=3&&asArray(profile.qaSuggestions?.en).length>=3);
check('Gợi ý Giả định VI/EN',asArray(profile.whatifSuggestions?.vi).length>=3&&asArray(profile.whatifSuggestions?.en).length>=3);
check('Mọi mục lịch sử có sourceIds',historicalItems.every(item=>sourceRefs(item).length>0));
check('Metadata lịch sử có sourceIds',['name','period','years','reign','dynasty','capital'].every(key=>sourceRefs(profile.metadataEvidence?.[key]).length>0));
check('Intro và màn bụi có sourceIds',sourceRefs(profile.intro).length>0&&sourceRefs(profile.dustSecret).length>0);
check('Mọi sourceId tham chiếu đều tồn tại',[...usedSourceIds].every(id=>sourceIds.has(id)),[...usedSourceIds].filter(id=>!sourceIds.has(id)).join(', '));
check('Không có source orphan',sources.every(source=>usedSourceIds.has(source.id)),sources.filter(source=>!usedSourceIds.has(source.id)).map(source=>source.id).join(', '));
check('Source ID duy nhất',sourceIds.size===sources.length);
check('Source có tên VI/EN và URL',sources.every(source=>source.id&&source.title&&source.titleEn&&source.org&&source.orgEn&&source.type&&source.typeEn&&source.url));
const allowedHosts=new Set(['vi.wikisource.org','nghiencuulichsu.com','www.nghiencuulichsu.com','nguoikesu.com','www.nguoikesu.com','baochi.nlv.gov.vn']);
check('URL nguồn dùng HTTPS và đúng nhóm cho phép',sources.every(source=>{try{const url=new URL(source.url);return url.protocol==='https:'&&allowedHosts.has(url.hostname)}catch{return false}}));

const rp=profile.roleplay||{};
check('Roleplay maxTurns = 6',Number(rp.maxTurns)===6);
check('learnerRole VI/EN đầy đủ',bilingual(rp.learnerRole));
check('npcRole VI/EN đầy đủ',bilingual(rp.npcRole));
check('addressRule VI/EN đầy đủ',bilingual(rp.addressRule));
check('Learner đúng vai Bà Triệu',String(rp.learnerRole?.vi||'').includes('Bà Triệu'));
check('NPC là cố vấn, không phải learner',/cố vấn/i.test(String(rp.npcRole?.vi||''))&&!/AI nhập vai Bà Triệu/i.test(String(rp.npcRole?.vi||'')));
check('Address rule khóa đảo vai',/Không bao giờ tự nhận mình là Bà Triệu/i.test(String(rp.addressRule?.vi||'')));
check('Identity guard có fallback VI/EN',bilingual(rp.identityGuard?.fallbackNpcDialogue));
check('Identity guard có forbidden phrases VI/EN',asArray(rp.identityGuard?.forbiddenNpcPhrases?.vi).length>=3&&asArray(rp.identityGuard?.forbiddenNpcPhrases?.en).length>=2);
check('Fallback gọi đúng learner',String(rp.identityGuard?.fallbackNpcDialogue?.vi||'').startsWith('Bà Triệu'));
check('Setting thật có nguồn',sourceRefs(rp.setting).length>0);
check('Opening mô phỏng không gắn nguồn trực tiếp',sourceRefs(rp.opening).length===0);
const scoreKeys=['military','diplomacy','publicSupport','logistics','politics','governance'];
check('Baseline đủ 6 chỉ số',scoreKeys.every(key=>Number.isInteger(rp.initialEvaluation?.[key])&&rp.initialEvaluation[key]>=1&&rp.initialEvaluation[key]<=5));

const modelPath='public/'+String(profile.model||'').replace(/^\.\//,'');
const audioViPath='public/'+String(profile.narration?.vi||'').replace(/^\.\//,'');
const audioEnPath='public/'+String(profile.narration?.en||'').replace(/^\.\//,'');
check('Mapping GLB đúng slug',profile.model==='./assets/ba-trieu.glb');
check('Mapping audio VI đúng',profile.narration?.vi==='./assets/ba-trieu-vi.mp3');
check('Mapping audio EN đúng',profile.narration?.en==='./assets/ba-trieu-en.mp3');
for(const relative of [modelPath,audioViPath,audioEnPath])check(`Asset tồn tại: ${relative}`,exists(relative));
if(exists(modelPath)){
  const buffer=fs.readFileSync(path.join(root,modelPath));
  check('GLB có magic glTF',buffer.length>=12&&buffer.subarray(0,4).toString('ascii')==='glTF');
  check('GLB version = 2',buffer.length>=12&&buffer.readUInt32LE(4)===2);
  check('GLB declared length = actual length',buffer.length>=12&&buffer.readUInt32LE(8)===buffer.length,`${buffer.length>=12?buffer.readUInt32LE(8):0} != ${buffer.length}`);
}
for(const relative of [audioViPath,audioEnPath])if(exists(relative)){
  const buffer=fs.readFileSync(path.join(root,relative));
  const valid=buffer.length>3&&(buffer.subarray(0,3).toString('ascii')==='ID3'||(buffer[0]===0xff&&(buffer[1]&0xe0)===0xe0));
  check(`Audio có header MP3 hợp lệ: ${relative}`,valid);
  check(`Audio không rỗng: ${relative}`,buffer.length>1000,String(buffer.length));
}

const html=read('public/index.html');
const appJs=read('public/app.js');
const serverJs=read('server.js');
const css=read('public/styles.css');
const config=read('public/config.js');
const envExample=read('.env.example');
const packageJson=JSON.parse(read('package.json'));

check('package.json có npm start',packageJson.scripts?.start==='node server.js');
check('package.json có npm run validate',packageJson.scripts?.validate==='node validate-project.js');
check('DEFAULT_CHARACTER_ID = ba-trieu',/DEFAULT_CHARACTER_ID\s*:\s*["']ba-trieu["']/.test(config));
check('API_BASE_URL dùng cùng domain',/API_BASE_URL\s*:\s*["']["']/.test(config));
check('HTML title Bà Triệu',html.includes('<title>Bảo tàng lịch sử tương tác — Bà Triệu</title>'));
check('HTML có SEO description và OG',/meta name="description"/.test(html)&&/property="og:title"/.test(html)&&/property="og:description"/.test(html));
check('Form tên bắt buộc',html.includes('id="playerName"')&&html.includes('required aria-required="true"')&&appJs.includes("if(!name){$('participantError').textContent=t('nameRequired')"));
check('Lớp và trường tùy chọn',html.includes('id="playerClass"')&&html.includes('id="playerSchool"')&&!/id="playerClass"[^>]*required/.test(html)&&!/id="playerSchool"[^>]*required/.test(html));
check('Không hiển thị session/visitor/database ID trong HTML',!/sessionId|visitorId|participantId|database ID/i.test(html));
const ids=htmlIds(html);
const duplicateHtmlIds=ids.filter((id,index)=>ids.indexOf(id)!==index);
check('HTML không trùng ID',duplicateHtmlIds.length===0,[...new Set(duplicateHtmlIds)].join(', '));
const idSet=new Set(ids);
const missingIds=literalIdReferences(appJs).filter(id=>!idSet.has(id));
check('Literal selector JS đều có target HTML',missingIds.length===0,missingIds.join(', '));
check('Frontend kiểm tra profile và HTTP status',appJs.includes('if(!response.ok)')&&appJs.includes("if(!profile?.id||!profile?.model||!profile?.narration?.vi||!profile?.narration?.en)"));
check('Model viewer giữ camera controls',/model-viewer[^>]*camera-controls/.test(html)&&/auto-rotate/.test(html));
check('Camera reset còn hoạt động',appJs.includes("cameraOrbit='0deg 75deg 105%'")&&appJs.includes("cameraTarget='auto auto auto'"));
check('Responsive desktop/mobile có media query',/@media\(max-width:900px\)/.test(css)&&/@media\(max-width:640px\)/.test(css));

for(const endpoint of ['/health','/ask','/whatif','/roleplay','/speak','/analytics-event'])check(`Backend có endpoint ${endpoint}`,serverJs.includes(`'${endpoint}'`)||serverJs.includes(`"${endpoint}"`));
check('/health trả đúng slug',/character:'ba-trieu'/.test(serverJs));
check('OpenAI key chỉ đọc từ env backend',serverJs.includes('process.env.OPENAI_API_KEY')&&!appJs.includes('OPENAI_API_KEY')&&!html.includes('OPENAI_API_KEY'));
check('Text model mặc định gpt-5-mini',serverJs.includes("process.env.OPENAI_TEXT_MODEL||'gpt-5-mini'"));
check('AI chỉ dùng curated facts',serverJs.includes('Chỉ dùng các dữ kiện nền ở trên')&&serverJs.includes('Insufficient evidence to confirm.'));
check('Tra cứu backend chuẩn hóa object',serverJs.includes("typeof d.reply==='string'")&&serverJs.includes("typeof x==='string'?x:(x?.text||x?.point||'')"));
check('Tra cứu voice chỉ đọc reply',/function buildQaSpeech\(data=\{\}\)\{\s*return String\(data\.reply\|\|''\)\.trim\(\);\s*\}/.test(appJs));
for(const section of ['Mốc có thật','Điều kiện thay đổi','Hệ quả có thể','Điểm bất định'])check(`Giả định có phần: ${section}`,appJs.includes(section));
check('Giả định có cảnh báo mô phỏng',serverJs.includes('Changed assumptions and consequences are simulations')&&appJs.includes('Mô phỏng giáo dục'));
check('Giả định cấm tỷ lệ/số liệu bịa',serverJs.includes('Never give fabricated success rates'));

check('Backend có role lock prompt',serverJs.includes('KHÓA VAI - TUYỆT ĐỐI KHÔNG ĐẢO VAI'));
check('Backend reject và regenerate một lần',serverJs.includes('if(roleIdentityViolation(rp,lang,d))')&&serverJs.includes('JSON trước đã đảo vai')&&serverJs.includes('}],.15)'));
check('Backend fallback sau retry',serverJs.includes("if(roleIdentityViolation(rp,lang,d))d.npcDialogue=clean(rp.identityGuard?.fallbackNpcDialogue"));
check('Choices normalize object/string',serverJs.includes("typeof c==='string'?clean(c,500):clean(c?.text||c?.label||c?.choice||c?.action||c?.title||'',500)"));
check('Choices luôn đủ 3 và lọc trùng ý',serverJs.includes('function choicesTooSimilar')&&serverJs.includes('!d.choices.some(existing=>choicesTooSimilar(existing,choice))')&&serverJs.includes('if(d.choices.length<3'));
check('Lượt 6 bắt buộc ended',serverJs.includes('turn>=maxTurns')&&serverJs.includes('if(d.isGameOver)d.choices=[]'));
check('Chỉ số lượt sau chỉ đổi tối đa 1',serverJs.includes('Math.max(previous-1,Math.min(previous+1,proposed))'));
check('Frontend hiển thị chỉ số định tính',appJs.includes("1:'Yếu'")&&appJs.includes("5:'Rất tốt'")&&!/roleMetricText[\s\S]{0,900}<[^>]*>\$\{[^}]*evaluation/.test(appJs));
check('New scenario stop/abort/reset đủ',/function startNewRoleScenario\(\)\{[\s\S]*?stopCurrentAIWork\(\);[\s\S]*?state\.roleHistory=\[\];[\s\S]*?state\.roleTurn=1;[\s\S]*?state\.roleActive=true;[\s\S]*?roleTurn\(\)/.test(appJs));
check('Request AI mới stop audio + abort cũ',/function beginAIRequest\(\)\{[\s\S]*?stopAIResponseAudio\(\);[\s\S]*?abortCurrentAIRequest\(\)/.test(appJs));
check('Đóng/đổi panel stop AI audio',appJs.includes('function closePanels(){stopCurrentAIWork()')&&appJs.includes('function openPanel(id){stopAIResponseAudio();pauseNarration(true)'));
check('Panel pause và close resume narration',appJs.includes('pauseNarration(true)')&&appJs.includes('resumeNarration()'));
check('Đổi ngôn ngữ stop AI/narration',appJs.includes('function changeLang(){const from=state.lang;stopCurrentAIWork();pauseNarration(false)'));
check('Micro không hỗ trợ không crash',appJs.includes('Trình duyệt không hỗ trợ nhận dạng giọng nói.')&&appJs.includes('Speech recognition is not supported.'));

check('AI speech rate = 1.12',/AI_SPEECH_RATE=1\.12/.test(appJs));
check('Web Speech dùng rate 1.12',appJs.includes('u.rate=AI_SPEECH_RATE'));
check('OpenAI TTS audio dùng rate 1.12',appJs.includes('a.playbackRate=AI_SPEECH_RATE'));
check('VI chỉ chọn voice vi',appJs.includes('Tiếng Việt chỉ dùng giọng Việt')&&/startsWith\('vi'\)/.test(appJs));
check('EN chỉ chọn voice en',appJs.includes('KHÔNG fallback sang giọng Việt')&&/startsWith\('en'\)/.test(appJs));
check('Không voice đúng ngôn ngữ thì gọi backend TTS',appJs.includes("fetch(API+'/speak'")&&appJs.includes('const voice=getInstantVoice();')&&appJs.includes('if(voice){')&&appJs.includes('const firstPromise=fetchTTSBlob(first,requestLang,controller)'));

check('html2pdf local tồn tại',exists('public/vendor/html2pdf.bundle.min.js')&&fs.statSync(path.join(root,'public/vendor/html2pdf.bundle.min.js')).size>800000);
check('License html2pdf tồn tại',exists('public/vendor/html2pdf.bundle.min.js.LICENSE.txt'));
check('HTML dùng html2pdf local',html.includes('./vendor/html2pdf.bundle.min.js')&&!/https?:\/\/[^"']*html2pdf/i.test(html));
check('Không dùng clone panel fixed ngoài viewport',!/-10000px|-100000px|left\s*:\s*-[1-9]\d{3,}px/.test(appJs+css));
check('.pdf-export-sheet position static',/\.pdf-export-sheet\{position:static;/.test(css));
check('PDF đợi font và 2 animation frame',appJs.includes('await document.fonts.ready')&&appJs.includes('requestAnimationFrame(()=>requestAnimationFrame(resolve))'));
check('PDF finally remove DOM tạm',/async function savePdfSheet[\s\S]*?finally\{stage\.remove\(\)\}/.test(appJs));
check('PDF button disable + reset finally',/async function exportRoleplayPdf[\s\S]*?button\.disabled=true[\s\S]*?finally\{button\.disabled=false;button\.textContent=original\}/.test(appJs));
check('PDF filename đúng slug',appJs.includes('Nhap_vai_${profile.id}.pdf')&&appJs.includes('Tong_ket_${profile.id}.pdf'));
check('PDF chống ngắt block lượt',css.includes('break-inside:avoid')&&css.includes('page-break-inside:avoid'));
check('PDF dựng từ toàn bộ role history',appJs.includes('history:state.roleHistory')&&appJs.includes('parseRoleplayHistory(history)'));
check('PDF có learner, NPC, setting, quyết định, feedback, dialogue, chỉ số',appJs.includes("'Vai người học'")&&appJs.includes("'Vai NPC'")&&appJs.includes("'Bối cảnh'")&&appJs.includes("'Quyết định đã chọn'")&&appJs.includes("'Nhận xét'")&&appJs.includes("'Phản hồi nhập vai'")&&appJs.includes("'Chỉ số mô phỏng'"));

let frontendUtils={};
try{frontendUtils=require(path.join(root,'public/app.js'));check('Tiện ích frontend load được trong Node',true);}catch(error){check('Tiện ích frontend load được trong Node',false,error.message);}
const sampleHistory=[];
for(let turn=1;turn<=6;turn++){
  if(turn>1)sampleHistory.push({role:'user',content:`Quyết định thử nghiệm lượt ${turn-1}`});
  sampleHistory.push({role:'assistant',content:JSON.stringify({
    npcDialogue:`Bà Triệu, đây là lời cố vấn ở lượt ${turn}.`,
    feedback:`Nhận xét trung lập lượt ${turn}.`,
    evaluation:{military:3,diplomacy:2,publicSupport:4,logistics:Math.min(5,1+turn),politics:3,governance:2},
    sourceIds:['S1'],choices:turn===6?[]:['A','B','C'],isGameOver:turn===6,endReason:turn===6?'Hoàn tất mô phỏng.':''
  })});
}
const pdfMarkup=typeof frontendUtils.buildRoleplayWorksheetMarkup==='function'?frontendUtils.buildRoleplayWorksheetMarkup({profile,participant:{name:'Nguyễn Văn A',className:'10A1',school:'Trường thử nghiệm'},history:sampleHistory,lang:'vi'}):'';
check('Markup PDF có đủ 6 lượt',[1,2,3,4,5,6].every(turn=>pdfMarkup.includes(`Lượt ${turn}`)));
check('Markup PDF có người tham gia/lớp/trường',pdfMarkup.includes('Nguyễn Văn A')&&pdfMarkup.includes('10A1')&&pdfMarkup.includes('Trường thử nghiệm'));
check('Markup PDF có vai learner và NPC',pdfMarkup.includes('Vai người học')&&pdfMarkup.includes('Vai NPC'));
check('Markup PDF dùng tên nguồn, không lộ sourceId kỹ thuật',pdfMarkup.includes(profile.sources[0].title)&&!pdfMarkup.includes('>S1<'));
check('Markup PDF không lộ object/metadata kỹ thuật',!pdfMarkup.includes('[object Object]')&&!/session[_ -]?id|visitor[_ -]?id|api[_ -]?key|database[_ -]?id/i.test(pdfMarkup));
check('Markup PDF chỉ số định tính',pdfMarkup.includes('Trung bình')||pdfMarkup.includes('Khá')||pdfMarkup.includes('Tốt'));

const requiredEvents=['session_start','session_end','character_open','profile_open','timeline_view','narration_play','narration_pause','ask_question','whatif_question','roleplay_start','roleplay_new_scenario','roleplay_choice','roleplay_end','language_change','pdf_export'];
check('Analytics đủ event bắt buộc',requiredEvents.every(event=>appJs.includes(`'${event}'`)),requiredEvents.filter(event=>!appJs.includes(`'${event}'`)).join(', '));
check('Frontend analytics chỉ gọi backend cùng domain',appJs.includes("fetch(API+'/analytics-event'")&&!appJs.includes('ANALYTICS_API_URL')&&!appJs.includes('ANALYTICS_INGEST_KEY')&&!/supabase/i.test(appJs));
check('Analytics URL/key chỉ backend env',serverJs.includes('process.env.ANALYTICS_API_URL')&&serverJs.includes('process.env.ANALYTICS_INGEST_KEY'));
check('Analytics Manager mặc định đúng',serverJs.includes('https://quan-ly-sigma.vercel.app')&&envExample.includes('ANALYTICS_API_URL=https://quan-ly-sigma.vercel.app'));
check('Analytics endpoint Manager /api/events',serverJs.includes('`${ANALYTICS_API_URL}/api/events`'));
check('Analytics metadata lấy từ JSON nhân vật',serverJs.includes("slug:p.id||'ba-trieu'")&&serverJs.includes("nameVi:p.name||'Bà Triệu'")&&serverJs.includes("nameEn:p.nameEn||'Lady Trieu'"));
check('Analytics failure không phá UI',appJs.includes(".catch(e=>{console.warn('analytics event skipped'"));
check('Session ID ổn định trong một phiên',appJs.includes("state.sessionId=newAnalyticsId('session')")&&appJs.includes('sessionId:state.sessionId'));

for(const variable of ['OPENAI_API_KEY=','OPENAI_TEXT_MODEL=gpt-5-mini','OPENAI_TTS_MODEL=','ANALYTICS_API_URL=https://quan-ly-sigma.vercel.app','ANALYTICS_INGEST_KEY=','PORT=3000'])check(`.env.example có ${variable}`,envExample.includes(variable));
check('.env.example không chứa secret thật',!/(sk-[A-Za-z0-9_-]{20,}|sb_secret_[A-Za-z0-9_-]+|eyJ[A-Za-z0-9_-]{20,})/.test(envExample));

const runtimeFiles=['server.js','package.json','public/config.js','public/index.html','public/app.js','public/styles.css','public/data/ba-trieu.json'];
const oldTerms=['Trưng Trắc','Trung Trac','trung-trac','TRUNG_TRAC','trungTrac','TrungTrac'];
const oldHits=[];
for(const relative of runtimeFiles){const content=read(relative);for(const term of oldTerms)if(content.includes(term))oldHits.push(`${relative} => ${term}`);}
check('Runtime không còn hard-code Trưng Trắc',oldHits.length===0,oldHits.join('; '));
const runtimeCombined=runtimeFiles.map(read).join('\n');
check('Không còn Google Sheets/Apps Script runtime',!/GOOGLE_SHEET_URL|script\.google\.com|google-apps-script|spreadsheets/i.test(runtimeCombined));
check('Không có secret/service role trong source',!/(sk-[A-Za-z0-9_-]{20,}|sb_secret_[A-Za-z0-9_-]+|service_role\s*[=:]\s*[^\s"']+|eyJ[A-Za-z0-9_-]{20,})/.test(runtimeCombined));

const forbiddenFiles=walk(root).filter(file=>{
  const relative=path.relative(root,file).replace(/\\/g,'/');
  return /(^|\/)\.env($|\.)/.test(relative)&&relative!=='.env.example'||
    /(^|\/)(coverage|node_modules|\.git|\.vercel|__pycache__)(\/|$)/.test(relative)||
    /\.(tmp|log|pyc)$/i.test(relative)||
    /(^|\/)(test-output|screenshots?|pdf-test)(\/|$)/i.test(relative);
});
check('Không có file bí mật/tạm trong project',forbiddenFiles.length===0,forbiddenFiles.map(file=>path.relative(root,file)).join(', '));

if(failures.length){
  console.error(`FAILED (${failures.length})`);
  for(const failure of failures)console.error('✗',failure);
  console.error(`PASSED (${passes.length})`);
  process.exit(1);
}
console.log(`PASS (${passes.length})`);
for(const pass of passes)console.log('✓',pass);
