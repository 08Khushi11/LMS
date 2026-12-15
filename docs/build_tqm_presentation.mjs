import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const skillDir = 'C:/Users/kt06/.codex/plugins/cache/openai-primary-runtime/presentations/26.1214.11506/skills/presentations';
const { importRuntimeModule } = await import(pathToFileURL(path.join(skillDir, 'container_tools/runtime_helpers.mjs')).href);
const { Presentation, PresentationFile } = await importRuntimeModule('@oai/artifact-tool');
const buildDir = path.join(root, '.presentation-build');
const outputDir = path.join(root, 'docs');
const finalPath = path.join(buildDir, 'LMS_TQM_Presentation.pptx');
await fs.mkdir(buildDir, { recursive: true });
await fs.mkdir(outputDir, { recursive: true });

const ppt = Presentation.create({ slideSize: { width: 1280, height: 720 } });
const C = { navy:'#10243A', navy2:'#183B56', teal:'#1B8A87', mint:'#D9F0EB', blue:'#4A83B8', pale:'#EEF3F7', ink:'#183047', muted:'#5C7083', white:'#FFFFFF', orange:'#E8A44A', red:'#C95D55', green:'#3C9B73', line:'#D5E0E8', dark:'#0B1724' };
const FONT = 'Arial';
function rect(s,x,y,w,h,fill,rad=false,line='none') { return s.shapes.add({geometry:rad?'roundRect':'rect',position:{left:x,top:y,width:w,height:h},fill,line:{style:'solid',fill:line,width:line==='none'?0:1}}); }
function txt(s,text,x,y,w,h,size=18,color=C.ink,bold=false,opts={}) {
  const sh=s.shapes.add({name:opts.name||undefined,geometry:'textbox',position:{left:x,top:y,width:w,height:h},fill:opts.fill||'none',line:{style:'solid',fill:'none',width:0}});
  sh.text=text; sh.text.style={fontFamily:FONT,fontSize:`${size}pt`,color,bold,verticalAlignment:opts.valign||'middle',wrap:true,marginLeft:opts.pad??0,marginRight:opts.pad??0,marginTop:opts.pad??0,marginBottom:opts.pad??0,alignment:opts.align||'left'}; return sh;
}
function base(title, kicker='LMS PRO  /  TOTAL QUALITY MANAGEMENT') {
  const s=ppt.slides.add(); s.background.fill=C.white; rect(s,0,0,14,720,C.teal); txt(s,kicker,64,27,850,22,10,C.teal,true); txt(s,title,64,63,1150,50,29,C.navy,true,{name:'Title'}); rect(s,64,126,1150,2,C.line); txt(s,'Library Management System  |  Quality system design',64,682,900,20,10,C.muted); txt(s,String(ppt.slides.items.length).padStart(2,'0'),1160,680,54,22,11,C.muted,true,{align:'right'}); return s;
}
function panel(s,x,y,w,h,title,body,accent=C.teal,size=17) { rect(s,x,y,w,h,C.pale,true); rect(s,x,y,7,h,accent,true); txt(s,title,x+22,y+15,w-44,27,16,C.navy,true); txt(s,body,x+22,y+49,w-44,h-60,size,C.ink,false); }
function step(s,x,y,w,n,title,body) { rect(s,x,y,w,150,C.pale,true); rect(s,x+18,y+17,36,36,C.teal,true); txt(s,String(n),x+18,y+17,36,36,16,C.white,true,{align:'center'}); txt(s,title,x+66,y+18,w-82,32,17,C.navy,true); txt(s,body,x+20,y+66,w-40,70,15,C.muted); }
function notes(s,text){s.speakerNotes.text=text;}
function appendixBase(title, source) { return base(title, `WORKBOOK APPENDIX  /  ${source}`); }
function dataCard(s,x,y,w,h,title,body,size=10.5) {
  rect(s,x,y,w,h,C.pale,true,C.line); rect(s,x,y,6,h,C.teal,true);
  txt(s,title,x+18,y+9,w-36,25,13,C.navy,true);
  txt(s,body,x+18,y+39,w-36,h-47,size,C.ink,false,{valign:'top'});
}
function appendixTable(s,x,y,headers,rows,widths,rowH=30,font=9) {
  const hh=34; let xx=x;
  for(let c=0;c<headers.length;c++){const cw=widths[c];rect(s,xx,y,cw,hh,C.navy2,false,C.white);txt(s,headers[c],xx+3,y+2,cw-6,hh-4,9.5,C.white,true,{align:'center',pad:1});xx+=cw;}
  rows.forEach((row,ri)=>{let cx=x;const yy=y+hh+ri*rowH;for(let c=0;c<headers.length;c++){const cw=widths[c];rect(s,cx,yy,cw,rowH,ri%2?C.pale:'#F8FAFC',false,C.line);const v=row[c]===null||row[c]===undefined?'':String(row[c]);txt(s,v,cx+3,yy+2,cw-6,rowH-4,font,C.ink,false,{pad:1,valign:'middle'});cx+=cw;}});
}

// Cover: a library operations line drawing built with editable shapes.
{
 const s=ppt.slides.add(); s.background.fill=C.navy; rect(s,0,0,18,720,C.teal);
 txt(s,'QUALITY MANAGEMENT  /  PROJECT PRESENTATION',74,72,760,25,12,'#77C9BE',true);
 txt(s,'Library Management\nSystem',74,147,650,150,40,C.white,true);
 txt(s,'LMS Pro SaaS Edition  |  TQM, customer voice and risk controls',78,325,680,62,19,'#D6E3ED');
 txt(s,'Presented by: KHUSHBU TEWARI',78,394,680,28,15,'#B7C7D5',true);
 txt(s,'Enrollment no.: 2410303002',78,426,680,28,15,'#B7C7D5',true);
 txt(s,'SRS  ·  SIPOC  ·  VOC  ·  HOQ  ·  FMEA  ·  PDCA',78,466,700,28,15,'#77C9BE',true);
 // Abstract editable book stack and service path.
 rect(s,850,158,280,365,C.navy2,true); rect(s,882,193,210,70,C.teal,true); rect(s,882,280,210,70,C.blue,true); rect(s,882,367,210,70,C.orange,true);
 txt(s,'DISCOVER',896,208,180,34,16,C.white,true,{align:'center'}); txt(s,'DESIGN',896,295,180,34,16,C.white,true,{align:'center'}); txt(s,'IMPROVE',896,382,180,34,16,C.navy,true,{align:'center'});
 rect(s,1108,224,72,3,'#77C9BE'); rect(s,1178,224,3,205,'#77C9BE'); rect(s,1108,429,72,3,'#77C9BE');
 txt(s,'Project deliverables and quality plan',78,638,720,27,14,'#B7C7D5'); txt(s,'2026',1090,642,90,24,12,'#B7C7D5',true,{align:'right'});
 notes(s,'Introduce LMS Pro as a multi-channel library platform. The presentation connects stakeholder needs to requirements, controls, risk prioritization and continuous improvement. Supporting workbooks are in docs/.');
}
{
 const s=base('Quality is designed into the library journey');
 panel(s,68,158,350,188,'The service promise','Find the right book, confirm availability, complete a loan safely and keep patrons informed.',C.teal,17);
 panel(s,465,158,350,188,'The system response','Web SaaS and desktop workflows share catalog, member, circulation, fine, reservation and reporting data.',C.blue,17);
 panel(s,862,158,350,188,'The quality method','Listen to stakeholders, translate needs into requirements, prevent errors, measure outcomes and improve.',C.orange,17);
 txt(s,'Project scope',68,390,260,28,17,C.navy,true);
 txt(s,'12 database tables  •  FastAPI + React web portal  •  CustomTkinter desktop client  •  multi-tenant, multi-branch operation',68,432,1100,84,21,C.ink,true);
 txt(s,'Quality evidence includes the SRS, stakeholder register, HOQ, module-level FMEA, test cases and Q14 navigation report.',68,555,1100,50,16,C.muted);
 notes(s,'The SRS describes 12 functional requirement groups and 4 navigation and integrity NFRs. The architecture combines web SaaS and desktop clients over SQLite in WAL mode.');
}
{
 const s=base('Stakeholders define what “good service” means');
 const rows=[['Students / patrons','Find books quickly; accurate stock; self-service status','Search, availability, loan summary, reservation and reminder measures'],['Faculty','Subject coverage; predictable loan terms','Catalog completeness, extended-loan and reservation measures'],['Librarians / staff','Fast, correct desk work; fewer exceptions','Issue/return time, inventory accuracy, overdue and correction rates'],['Admins / institution owners','Control, security, branch isolation and cost governance','RBAC, audit, quota, backup and cross-branch checks'],['Suppliers','Clear catalog data and reliable imports','ISBN match quality, CSV validation and supplier record completeness'],['Quality auditor / developer','Traceable requirements, risk reduction and evidence','SRS traceability, FMEA actions, test results and review records']];
 let y=153; for(const [a,b,c] of rows){rect(s,68,y,1144,70,y%2?C.pale:'#F7F9FB',true);txt(s,a,84,y+8,202,24,15,C.navy,true);txt(s,b,300,y+7,420,54,14,C.ink);txt(s,c,742,y+7,450,54,14,C.muted);y+=82;}
 txt(s,'Quality responsibilities',68,655,220,20,13,C.teal,true); txt(s,'Sponsor sets priorities  |  Product owner accepts requirements  |  Developers prevent defects  |  QA verifies  |  Librarians close the feedback loop',292,651,910,28,12,C.ink);
 notes(s,'The workbook contains a role-based stakeholder traceability matrix and the live stakeholder register exported from the project database. Names, contacts and role distributions are maintained there. Quality responsibilities in this slide are the proposed operating model for this project.');
}
{
 const s=base('Voice of Customer turns comments into design inputs');
 txt(s,'VOC means the stated and observed needs of people who use, support or govern the service.',68,151,1100,49,21,C.navy,true);
 panel(s,68,224,352,174,'What to listen for','Explicit requests: “show availability before I queue.”\nObserved friction: repeated manual ID lookup.\nUnmet needs: accessible self-service and clear alerts.',C.teal,16);
 panel(s,464,224,352,174,'Who contributes','Students and patrons; faculty; librarians and desk staff; administrators; institution owners; suppliers; quality reviewers.',C.blue,16);
 panel(s,860,224,352,174,'How to capture it','Short surveys and interviews; observation at issue/return; support tickets; search failures; abandonment; overdue and reservation patterns.',C.orange,16);
 txt(s,'VOC is evidence, not a feature list',68,441,600,28,17,C.teal,true);
 txt(s,'Separate the need from a proposed solution. Record who raised it, context, frequency, impact, evidence, owner and date. Mark estimates and unverified assumptions clearly.',68,481,1100,74,19,C.ink);
 txt(s,'Example',68,585,115,24,14,C.muted,true); txt(s,'Need: “I need to know if a copy is available before walking to the desk.”  →  Measure: availability accuracy and failed-issue rate.',184,578,1004,44,15,C.ink);
 notes(s,'Explain VOC in detail: it includes direct feedback and indirect behavioral signals. Normalize wording into an outcome, preserve the source and context, segment by user type, and distinguish a need from a suggested solution. The project’s HOQ includes 12 VOC statements. These are modeled customer needs in the workbook, not a claim that a live survey was conducted.');
}
{
 const s=base('A closed VOC response flow links feedback to proof');
 const flow=[['Capture','Survey, interview, observation, support ticket or usage signal'],['Tag & validate','Source, user group, date and context; remove duplicates; check evidence'],['Prioritize','Impact, reach, urgency, frequency and risk; record the reason'],['Translate','VOC → measurable need → SRS requirement → acceptance criterion'],['Assign & deliver','Owner, due date, design control, release and communication'],['Verify & close','Test result, compare measure, tell requester and trend follow-up']];
 const placements=[[68,157],[451,157],[834,157],[834,321],[451,321],[68,321]];
 flow.forEach((it,i)=>{const [cx,cy]=placements[i];rect(s,cx,cy,354,143,C.pale,true);rect(s,cx+15,cy+15,34,34,C.teal,true);txt(s,String(i+1),cx+15,cy+15,34,34,15,C.white,true,{align:'center'});txt(s,it[0],cx+64,cy+16,270,29,16,C.navy,true);txt(s,it[1],cx+18,cy+62,318,65,14,C.ink);});
 txt(s,'→',414,210,35,30,22,C.teal,true,{align:'center'});txt(s,'→',797,210,35,30,22,C.teal,true,{align:'center'});rect(s,1005,300,2,18,C.teal);txt(s,'↓',991,298,30,24,18,C.teal,true,{align:'center'});txt(s,'←',797,373,35,30,22,C.teal,true,{align:'center'});txt(s,'←',414,373,35,30,22,C.teal,true,{align:'center'});
 rect(s,68,483,1144,86,C.mint,true); txt(s,'Response rules',88,492,180,25,15,C.navy,true); txt(s,'Acknowledge promptly; confirm the need; name an owner and next update; explain accepted, deferred or declined with reasons; confirm the result after release.',270,490,916,64,14,C.ink);
 txt(s,'Traceability',68,590,160,22,13,C.teal,true); txt(s,'VOC ID → need → SRS requirement → module → control / test → service measure → customer response',68,621,1120,35,17,C.navy,true);
 notes(s,'This is the proposed response operating flow. For each signal, preserve a unique VOC ID and trace forward to the acceptance test and measure. Close the loop with the stakeholder even when work is deferred. The existing HOQ starts this chain with VOC-01 through VOC-12.');
}
{
 const s=base('SIPOC sets the boundary of the library service');
 const cols=[['SUPPLIERS','Patrons, faculty, library staff, administrators, suppliers, identity provider'],['INPUTS','Book and member data, credentials, loan rules, branch / plan settings, requests'],['PROCESS','Discover → validate → issue / return / reserve → assess → notify → report'],['OUTPUTS','Accurate catalog, loan state, receipts, queue status, alerts, analytics, audit trail'],['CUSTOMERS','Students, faculty, librarians, institution owners, auditors, partner libraries']];
 const widths=[215,215,250,225,225];let x=68;
 cols.forEach((c,i)=>{rect(s,x,176,widths[i],306,i===2?C.navy:C.pale,true);txt(s,c[0],x+16,193,widths[i]-32,30,14,i===2?'#77C9BE':C.teal,true);txt(s,c[1],x+16,245,widths[i]-32,202,17,i===2?C.white:C.ink);if(i<4)txt(s,'→',x+widths[i]-2,298,32,32,22,C.teal,true,{align:'center'});x+=widths[i]+14;});
 txt(s,'Critical interfaces',68,529,235,26,16,C.navy,true); txt(s,'Authentication and role checks  |  branch / tenant scope  |  atomic stock updates  |  notification queue  |  external book lookup / CSV',68,568,1110,48,17,C.ink);
 notes(s,'SIPOC is a high-level process boundary view. Inputs include authenticated requests and governed data; outputs include transaction state and evidence. Exception paths include invalid login, stockout, duplicate loan, damaged/lost item, quota breach and failed notification.');
}
{
 const s=base('SRS makes service expectations testable');
 const reqs=[['FR1–2','Catalog & members','Unique ISBN, search, stock invariants, validated profiles, member limits'],['FR3–5','Circulation, fines & reservations','Atomic issue/return, due dates, condition checks, ledger, FIFO queue'],['FR6','Login & security','Bcrypt, JWT, lockout, six-role RBAC and protected endpoints'],['FR7–8','Analytics & data exchange','Drill-down reports, PDF, global search, validated / safe CSV'],['FR9–12','OPAC, stakeholders & SaaS','Self-service, alerts, multi-tenant quotas, audit trail and backups']];
 let y=158;for(const r of reqs){rect(s,68,y,1144,83,C.pale,true);rect(s,84,y+17,112,46,C.navy2,true);txt(s,r[0],84,y+17,112,46,16,C.white,true,{align:'center'});txt(s,r[1],222,y+9,300,28,16,C.navy,true);txt(s,r[2],222,y+41,950,34,15,C.ink);y+=94;}
 txt(s,'Quality attributes',68,639,160,22,14,C.teal,true);txt(s,'Navigation clarity  •  data integrity  •  security  •  recoverability  •  multi-tenant isolation  •  accessibility and responsive use',238,634,960,33,14,C.ink);
 notes(s,'The project SRS specifies FR1–FR12 and NFR1–NFR4. The requirements shown are summaries; the complete acceptance details are in docs/SRS.md.');
}
{
 const s=base('Login protects identity, data and every module');
 const chain=[['1','Login','Username + password'],['2','Verify','bcrypt hash check'],['3','Lockout','Failed-attempt guard'],['4','JWT','Bearer token'],['5','Access','Role + branch scope'],['6','Audit','Sensitive actions']];
 let x=68;for(let i=0;i<chain.length;i++){rect(s,x,172,174,139,i===4?C.navy:C.pale,true);txt(s,chain[i][0],x+15,186,34,34,15,i===4?C.white:C.teal,true,{align:'center'});txt(s,chain[i][1],x+55,185,105,33,14,i===4?C.white:C.navy,true);txt(s,chain[i][2],x+15,233,144,62,13,i===4?C.white:C.ink);if(i<5)txt(s,'→',x+173,220,28,28,18,C.teal,true,{align:'center'});x+=190;}
 panel(s,68,361,535,191,'Required behavior','POST /api/auth/login validates credentials and returns a JWT. /api/auth/me identifies the authenticated user. Protected routes enforce role permissions; repeated failures trigger account lockout.',C.teal,16);
 panel(s,632,361,580,191,'Quality checks','Valid login; invalid password; unknown user; lockout threshold; expired / malformed token; unauthenticated request; role denied (403); cross-branch access; audit coverage.',C.orange,16);
 txt(s,'Roles',68,592,90,22,14,C.teal,true);txt(s,'SuperAdmin  •  Admin  •  Librarian  •  Staff  •  Faculty  •  Student',156,585,1020,36,17,C.navy,true);
 notes(s,'The documented implementation uses bcrypt password hashing, JWT bearer tokens, login lockout protection and a six-tier role matrix. Demo credentials appear in README.md and are for local demonstration only. Secure deployments must change demo secrets and configure signing keys.');
}
{
 const s=base('Poka-Yoke controls prevent common service failures');
 const pairs=[['Search & catalog','Unique ISBN, fuzzy search, validated imports, formula-safe exports'],['Issue','Stockout lock, duplicate active-loan guard, atomic BEGIN IMMEDIATE transaction'],['Return','Already-returned guard; condition inspection; damaged/lost stock excluded'],['Renewal','Block renewal when a reservation queue is waiting'],['Fine & waiver','Calculated ledger, partial payment, role-limited waiver, receipt'],['SaaS & data','JWT/RBAC, branch scoping, quota checks, immutable audit log, backup']];
 let y=160;for(let i=0;i<pairs.length;i++){rect(s,68,y,245,62,C.navy2,true);txt(s,pairs[i][0],84,y+10,210,40,15,C.white,true);txt(s,'→',324,y+17,40,28,21,C.teal,true,{align:'center'});rect(s,374,y,838,62,C.pale,true);txt(s,pairs[i][1],394,y+9,798,43,15,C.ink);y+=77;}
 notes(s,'Poka-Yoke means mistake-proofing. These controls are documented in the SRS and README. They reduce the chance that a normal user action can produce invalid stock, duplicate loans, unfair fines or unauthorized changes.');
}
{
 const s=base('House of Quality connects needs to engineering priorities');
 txt(s,'WHAT',74,158,145,25,13,C.teal,true);txt(s,'Customer need',74,192,145,25,15,C.navy,true);txt(s,'HOW',300,158,130,25,13,C.teal,true);txt(s,'Technical response',300,192,230,25,15,C.navy,true);
 const links=[['Find books quickly','TF-IDF search, ISBN lookup, indexed catalog'],['Know true availability','Atomic circulation, stock invariants, branch filter'],['Borrow with confidence','Login / RBAC, clear limits, due-date calculation'],['Resolve issues fairly','Fine ledger, receipts, queue and notifications'],['Trust service quality','Audit logs, backups, tests, recovery controls']];
 const hy=[234,305,376,447,518];for(let i=0;i<links.length;i++){rect(s,68,hy[i],330,54,i===2?C.mint:C.pale,true);txt(s,links[i][0],84,hy[i]+9,300,37,15,C.ink,true);rect(s,512,hy[i],700,54,C.pale,true);txt(s,links[i][1],532,hy[i]+8,660,38,15,C.ink);txt(s,'9',435,hy[i]+10,46,34,17,C.teal,true,{align:'center'});rect(s,478,hy[i]+25,28,2,C.teal);}
 txt(s,'Existing HOQ workbook',68,602,220,24,13,C.teal,true);txt(s,'12 VOC statements × 12 technical responses  |  relationship weights 9 / 3 / 1  |  ranked priorities and roof correlations',288,596,910,40,15,C.navy);
 notes(s,'The existing LMS_House_of_Quality_HOQ.xlsx contains the full QFD matrix, technical roof, importance calculations and priority chart. Relationship strengths use 9 strong, 3 moderate and 1 weak. Highest technical importance should guide sequencing; confirm customer importance with collected VOC evidence.');
}
{
 const s=base('Pareto focuses improvement on the largest pain points');
 txt(s,'Illustrative example only — replace these counts with categorized pilot feedback or incident logs before using for decisions.',68,144,1110,30,14,C.red,true);
 const labs=['Search / stock','Issue / return','Login / access','Fine / receipt','Alerts / queue','Other'];const vals=[40,28,15,9,5,3];const total=vals.reduce((a,b)=>a+b,0);const cum=[];let z=0;vals.forEach(v=>{z+=v;cum.push(z/total)});
 const L=118,T=210,W=920,H=330,baseY=T+H,max=45;rect(s,L,T,W,H,'#F8FAFC',false,C.line);
 for(let i=0;i<=4;i++){const yy=T+H-i*H/4;rect(s,L,yy,W,1,C.line);txt(s,String(i*10),72,yy-10,36,20,11,C.muted,false,{align:'right'});txt(s,`${i*25}%`,1041,yy-10,62,20,11,C.muted,false,{align:'right'});}
 txt(s,'Cumulative',1085,185,112,18,10,C.muted,true,{align:'center'});
 let pts=[];const bw=90,g=42;for(let i=0;i<vals.length;i++){const bx=L+34+i*(bw+g),bh=vals[i]/max*H;rect(s,bx,baseY-bh,bw,bh,i<2?C.teal:C.blue);txt(s,String(vals[i]),bx,baseY-bh-28,bw,22,12,C.navy,true,{align:'center'});txt(s,labs[i],bx-12,baseY+14,bw+24,44,11,C.ink,false,{align:'center'});pts.push({x:bx+bw/2,y:baseY-cum[i]*H});}
 for(let i=0;i<pts.length-1;i++){let a=pts[i],b=pts[i+1],steps=12;for(let k=0;k<steps;k++){let p=k/steps,q=(k+1)/steps;let x1=a.x+(b.x-a.x)*p,y1=a.y+(b.y-a.y)*p,x2=a.x+(b.x-a.x)*q,y2=a.y+(b.y-a.y)*q;let len=Math.hypot(x2-x1,y2-y1);let sh=s.shapes.add({geometry:'line',position:{left:x1,top:y1,width:len,height:0},line:{style:'solid',fill:C.orange,width:3},rotation:Math.atan2(y2-y1,x2-x1)*180/Math.PI});}}
 pts.forEach((p,i)=>{rect(s,p.x-6,p.y-6,12,12,C.orange,true);txt(s,`${Math.round(cum[i]*100)}%`,p.x-28,p.y-32,56,20,10,C.navy,true,{align:'center'});});
 txt(s,'Illustrative categorized reports (n = 100)',68,612,500,23,12,C.muted);txt(s,'First two categories = 68% of this example. Validate the category mix with real feedback; Pareto ranks frequency, not severity.',564,606,640,40,13,C.navy,true);
 notes(s,'This chart is deliberately labeled illustrative. The project repository does not contain a verified issue-frequency dataset suitable for a real Pareto analysis. Example counts sum to 100; search/stock is 40, issue/return 28, login/access 15, fine/receipt 9, alerts/queue 5, other 3. The first two contribute 68%. Replace with dated, deduplicated feedback/incident counts and define the sampling period before decision use.');
}
{
 const s=base('FMEA ranks module-level risks with calculated RPN');
 rect(s,68,166,1144,101,C.navy,true);txt(s,'RPN = Severity × Occurrence × Detection',92,185,720,42,22,C.white,true);txt(s,'Each rating uses a 1–10 scale',92,231,660,25,14,'#C7D8E6');txt(s,'Initial RPN → controls → revised RPN',824,203,340,32,15,'#77C9BE',true,{align:'right'});
 const rs=[['Login / identity','Login, token or role-authorization failure','120 → 20','JWT, bcrypt, lockout, RBAC; verify negative paths'],['Catalog / stock','Duplicate ISBN or inconsistent copies','120 → 32','Unique constraint, stock invariants, import dry run'],['Circulation','Stockout / borrowing-limit breach','108 → 9','Atomic transaction, stock and quota guards'],['Fines / queue','Incorrect assessment or missed promotion','70 → 7','Ledger, role-limited waiver, FIFO queue and receipt']];
 let y=298;for(let i=0;i<4;i++){rect(s,68,y,1144,70,i%2?C.pale:'#F8FAFC',true);txt(s,rs[i][0],84,y+6,190,26,14,C.navy,true);txt(s,rs[i][1],284,y+6,310,54,13,C.ink);txt(s,rs[i][2],612,y+12,205,40,15,C.red,true);txt(s,rs[i][3],835,y+6,356,54,13,C.ink);y+=78;}
 txt(s,'The Excel FMEA has 17 failure modes mapped to modules / code areas, current controls, actions, owner evidence and formula-driven initial / revised RPN.',68,633,1120,38,14,C.muted);
 notes(s,'The FMEA workbook contains 17 mapped failure modes and formulas for initial and revised RPN, including a dedicated login / identity risk. Ratings are engineering assessments and should be reviewed with librarians, administrators and testers. The four calculations on this slide match the workbook and use its 1–10 scale. Revisit high RPN items after evidence from testing and operation.');
}
{
 const s=base('PDCA turns evidence into a repeatable improvement cycle');
 const qs=[['PLAN','Select the verified customer pain point. Set target, owner, baseline and risk controls.'],['DO','Pilot a small change: interface, workflow, validation or training. Capture exceptions.'],['CHECK','Compare result with baseline and acceptance criteria. Review user feedback and FMEA.'],['ACT','Standardize a successful change; otherwise revise the cause and begin the next cycle.']];
 const pos=[[90,182],[657,182],[657,426],[90,426]];qs.forEach((q,i)=>{const [x,y]=pos[i];rect(s,x,y,500,164,i===0?C.navy:C.pale,true);txt(s,q[0],x+24,y+19,130,32,18,i===0?C.white:C.teal,true);txt(s,q[1],x+24,y+65,446,75,17,i===0?C.white:C.ink);});
 txt(s,'↓',330,353,70,42,27,C.teal,true,{align:'center'});txt(s,'←',584,485,70,42,27,C.teal,true,{align:'center'});txt(s,'↑',330,382,70,42,27,C.teal,true,{align:'center'});txt(s,'→',584,260,70,42,27,C.teal,true,{align:'center'});
 txt(s,'Example cycle: reduce failed issue attempts → validate stock accuracy → pilot clearer availability and locking → measure errors and desk time → standardize or revise.',68,629,1125,34,14,C.navy,true);
 notes(s,'PDCA is the project improvement cadence. Use a real baseline and a time-bounded pilot. Check intended benefit and unintended consequences such as slower desk work or increased access failures.');
}
{
 const s=base('Quality responsibilities make controls operational');
 const rows=[['Sponsor / institution owner','Set service priorities, risk appetite and target outcomes','Quarterly quality review; accept residual risk'],['Product owner / librarian lead','Collect and prioritize VOC; approve workflow rules and acceptance criteria','VOC register, SRS approval and response closure'],['Developer / security owner','Implement integrity, authentication, authorization, audit and backup controls','Code review, change traceability, security checks'],['QA / tester','Verify requirements and negative paths; manage defects and evidence','Test cases, release gate and regression summary'],['Desk staff / branch lead','Use issue/return controls; log exceptions and patron feedback','Daily review of exceptions and service measures'],['Data / operations owner','Maintain branch scope, backups, recovery and monitoring','Backup/restore evidence and access review']];
 let y=158;for(let i=0;i<rows.length;i++){rect(s,68,y,1144,70,i%2?C.pale:'#F8FAFC',true);txt(s,rows[i][0],84,y+7,253,54,14,C.navy,true);txt(s,rows[i][1],354,y+7,474,54,14,C.ink);txt(s,rows[i][2],844,y+7,350,54,13,C.muted);y+=78;}
 txt(s,'Accountability must be assigned by the project team; role names here are a proposed quality model.',68,641,1100,25,13,C.red,true);
 notes(s,'These responsibilities are proposed role assignments, not claims that named people have accepted them. The stakeholder register identifies groups but project governance should record a named owner, delegate and review cadence for each control.');
}
{
 const s=base('Verification combines requirement, risk and service evidence');
 panel(s,68,166,350,190,'Before release','Map each FR / NFR to tests. Include valid, invalid, boundary, permission and branch-scope cases. Protect test data.',C.teal,16);
 panel(s,465,166,350,190,'During operation','Track availability accuracy, transaction corrections, login denials, lockouts, fine disputes, queue aging and backup status.',C.blue,16);
 panel(s,862,166,350,190,'At review','Compare with baseline, inspect high-risk failures, review customer response closure and decide PDCA actions.',C.orange,16);
 txt(s,'Project evidence in repository',68,412,500,28,17,C.navy,true);
 txt(s,'SRS.md  •  TEST_CASES.md  •  TQM_Q14_REPORT.md  •  stakeholder / FMEA / HOQ workbooks  •  automated pytest suite  •  Docker deployment files',68,458,1105,58,18,C.ink);
 rect(s,68,555,1144,69,C.mint,true);txt(s,'The report documents 34/34 tests passing at the time it was written; rerun the suite against the current checkout before relying on that result.',88,568,1095,44,14,C.navy,true);
 notes(s,'The README and TQM report state 34 of 34 tests passed across six modules. This deck does not claim a fresh test run. The project team should rerun tests on the current commit and attach release-specific evidence.');
}
{
 const s=base('Next steps: baseline, assign, pilot and review');
 const actions=[['1','Confirm VOC','Run short patron / staff discovery and record source, sample and period'],['2','Assign owners','Name the accountable owner for security, backup, FMEA actions and response closure'],['3','Validate risk','Review FMEA ratings with operating staff; execute login, branch and circulation negatives'],['4','Pilot measures','Baseline search, issue errors, queue and feedback; choose targets and a review date'],['5','Close the loop','Share changes and reasons with requesters; update SRS, HOQ, tests and evidence']];
 let y=169;for(const a of actions){rect(s,68,y,1144,76,C.pale,true);rect(s,84,y+16,40,40,C.teal,true);txt(s,a[0],84,y+16,40,40,16,C.white,true,{align:'center'});txt(s,a[1],146,y+11,220,25,16,C.navy,true);txt(s,a[2],384,y+10,800,50,15,C.ink);y+=88;}
 txt(s,'Supporting files',68,631,170,23,13,C.teal,true);txt(s,'docs/SRS.md  |  LMS_Stakeholder_Register_and_Traceability.xlsx  |  LMS_FMEA_Analysis.xlsx  |  LMS_House_of_Quality_HOQ.xlsx',238,624,967,37,13,C.ink);
 notes(s,'Use these next steps to move from a documented design to measured operational quality. The Excel files provide editable traceability, risk and QFD detail. Confirm version control and repository state before presenting externally.');
}

// Read the three source workbooks and append their worksheets as detailed PPT tables/cards.
const pythonExe='C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1214-906-0_26.1214.906.0_x64__3k8sg7r9htsxt/dependencies/python/python.exe';
execFileSync(pythonExe,[path.join(root,'docs','export_workbooks_to_json.py')],{cwd:root,env:{...process.env,PYTHONIOENCODING:'utf-8'},stdio:'inherit'});
const workbookData=JSON.parse(await fs.readFile(path.join(buildDir,'workbook_appendix_data.json'),'utf8'));
const st=workbookData.stakeholder, pj=st.project, fm=workbookData.fmea, hq=workbookData.hoq;
{
 const s=appendixBase('Workbook appendix: all three Excel workbooks','APPENDIX INDEX');
 panel(s,68,163,350,213,'Stakeholder & traceability','Stakeholder VOC matrix\nLive stakeholder register\nRole distribution summary\nBooks, circulation, members, fines, reservations, SaaS tenants, branches and dashboard KPIs',C.teal,14);
 panel(s,465,163,350,213,'FMEA analysis','17 module/process risks\nSeverity, occurrence, detection and formula-derived RPN\nControls, actions, evidence\nInitial vs revised RPN summary',C.orange,14);
 panel(s,862,163,350,213,'House of Quality','12×12 correlation roof\n12 stakeholder WHATs against 12 technical HOWs\nImportance, relative weights, rank, direction and targets\nPriorities table and chart data',C.blue,14);
 rect(s,68,423,1144,120,C.mint,true);txt(s,'Source files',88,440,180,26,15,C.navy,true);txt(s,'Stakeholder Register & Traceability.xlsx  |  FMEA Analysis.xlsx  |  House of Quality HOQ.xlsx',272,437,900,31,15,C.ink);txt(s,'The appendix carries the worksheet content into PowerPoint tables/cards. Derived Excel formulas are shown with their evaluated values; the source workbooks remain the editable calculation files.',88,481,1090,45,13,C.muted);
 notes(s,'Appendix values are loaded from the three Excel source workbooks at build time. Workbook names and worksheet scope are listed here. Numeric formula results are recomputed from the workbook inputs for display; use the XLSX files for editable formulas and full workbook interactions.');
}
for(let i=0;i<st.voc.length;i+=2){
 const s=appendixBase(`Stakeholder VOC matrix · entries ${i+1}–${Math.min(i+2,st.voc.length)}`,'STAKEHOLDER REGISTER & TRACEABILITY');
 for(let j=0;j<2&&i+j<st.voc.length;j++){
  const r=st.voc[i+j];
  const body=`VOC: ${r[2]}\nProcess: ${r[3]}\nFunctionality: ${r[5]}\nRequirement: ${r[7]}\nData / component: ${r[8]}\nQuality control: ${r[9]}\nMeasure: ${r[10]}`;
  dataCard(s,68,150+j*250,1144,235,`${r[0]} · ${r[1]} · ${r[4]} · Role: ${r[6]}`,body,10.5);
 }
 notes(s,'Source: LMS_Stakeholder_Register_and_Traceability.xlsx / Stakeholder VOC Matrix. Each card preserves all columns for its source row: stakeholder, voice, process, allocated module, functionality, software role, requirement, data component, quality control and quality measure.');
}
{
 const s=appendixBase('Live stakeholder register · source records','STAKEHOLDER REGISTER & TRACEABILITY');
 appendixTable(s,68,150,['ID','Full name','Role / type','Email','Contact','Address','Linked member','Registration date'],st.register.map(r=>r.slice(0,8).map(v=>v??'')),[44,150,96,218,120,206,156,154],37,8.5);
 txt(s,'Contact and registration fields reproduced from the live register.',68,618,1125,31,12,C.muted);
 notes(s,'Source: LMS_Stakeholder_Register_and_Traceability.xlsx / Live Stakeholder Register. This slide reproduces the register fields except Notes, which appears in the following appendix slide.');
}
{
 const s=appendixBase('Stakeholder register · notes field','STAKEHOLDER REGISTER & TRACEABILITY');
 appendixTable(s,68,151,['ID','Full name','Notes'],st.register.map(r=>[r[0],r[1],r[8]??'']),[60,230,854],42,9.5);
 notes(s,'Source: LMS_Stakeholder_Register_and_Traceability.xlsx / Live Stakeholder Register, Notes column.');
}
{
 const s=appendixBase('Role distribution · formula results','STAKEHOLDER REGISTER & TRACEABILITY');
 const roleRows=st.role_summary.map(r=>[r[0],r[1],`${(r[2]*100).toFixed(1)}%`]);
 appendixTable(s,180,171,['Stakeholder role','Count','Share'],roleRows,[400,180,180],48,13);
 const total=st.register.length;txt(s,`Total live stakeholder records: ${total}`,180,574,760,36,18,C.navy,true);
 txt(s,'Counts and shares are recalculated from the 11 register rows in the source workbook. The workbook contains COUNTIF and SUM formulas for this summary.',180,622,900,31,12,C.muted);
 notes(s,'Source: LMS_Stakeholder_Register_and_Traceability.xlsx / Live Stakeholder Register. Role counts and shares are recalculated from the listed records for display. The original formulas remain in the XLSX.');
}
{
 const s=appendixBase('Live project data · book catalog','STAKEHOLDER REGISTER & TRACEABILITY');
 appendixTable(s,68,151,['ID','ISBN','Title','Author','Category','Publisher','Total','Available'],pj.books,[42,126,278,155,139,180,72,86],32,8.5);
 const total=pj.books.reduce((a,r)=>a+Number(r[6]||0),0),avail=pj.books.reduce((a,r)=>a+Number(r[7]||0),0);
 txt(s,`${pj.books.length} titles · ${total} physical copies · ${avail} available`,68,612,850,28,13,C.navy,true);
 notes(s,'Source: LMS_Stakeholder_Register_and_Traceability.xlsx / Live Project Data, books catalog. Totals are recomputed from the rows shown.');
}
{
 const s=appendixBase('Live project data · circulation transactions','STAKEHOLDER REGISTER & TRACEABILITY');
 appendixTable(s,68,153,['Txn','Book title','ISBN','Member','Issue date','Due date','Return date','Status'],pj.transactions,[45,276,125,165,105,105,105,105],41,8.5);
 notes(s,'Source: LMS_Stakeholder_Register_and_Traceability.xlsx / Live Project Data, circulation transactions.');
}
{
 const s=appendixBase('Live project data · members and dashboard KPIs','STAKEHOLDER REGISTER & TRACEABILITY');
 txt(s,'Registered members',68,151,500,28,16,C.navy,true);txt(s,'Dashboard KPIs',842,151,350,28,16,C.navy,true);
 appendixTable(s,68,185,['ID','Name','Email','Phone','Address','Registered'],pj.members,[42,132,190,120,194,95],40,8.5);
 appendixTable(s,842,185,['Metric','Value'],pj.kpis,[274,88],40,9);
 notes(s,'Source: LMS_Stakeholder_Register_and_Traceability.xlsx / Live Project Data, Registered Members and Live Dashboard KPIs. KPI formulas are evaluated from the project data for display.');
}
{
 const s=appendixBase('Live project data · fines, reservations, SaaS and branches','STAKEHOLDER REGISTER & TRACEABILITY');
 txt(s,'Fines ledger',68,151,520,22,14,C.navy,true);appendixTable(s,68,178,['ID','Member','Amount','Paid','Reason','Status','Created'],pj.fines,[34,110,62,58,105,62,120],33,8);
 txt(s,'Reservations',655,151,520,22,14,C.navy,true);appendixTable(s,655,178,['ID','Book','Member','Status','Reserved'],pj.reservations,[36,174,112,70,115],33,8);
 txt(s,'SaaS institutions',68,351,520,22,14,C.navy,true);appendixTable(s,68,378,['ID','Institution','Tier','Status','Books','Members','Branches'],pj.institutions,[34,160,78,65,72,78,72],36,7.5);
 txt(s,'Active branches',655,351,520,22,14,C.navy,true);appendixTable(s,655,378,['ID','Institution','Branch','Code'],pj.branches,[34,150,187,90],36,8);
 notes(s,'Source: LMS_Stakeholder_Register_and_Traceability.xlsx / Live Project Data, Fines Ledger, Reservations Waitlist, SaaS Institutions and Active Library Branches.');
}
function rpnLevel(n){return n>=150?'Critical':n>=100?'High':n>=50?'Medium':'Low';}
function fmeaBody(item){const v=item.values;return `Component: ${v[3]}\nFailure mode: ${v[4]}\nEffect: ${v[5]}\nCause: ${v[7]}\nCurrent control: ${v[9]}\nInitial ratings: S=${v[6]} · O=${v[8]} · D=${v[10]} · RPN=${item.rpn} (${rpnLevel(item.rpn)})\nRecommended action: ${v[13]}\nPost-action: S=${v[14]} · O=${v[15]} · D=${v[16]} · RPN=${item.revised_rpn} · reduction ${(item.reduction*100).toFixed(1)}%\nEvidence: ${v[19]}`;}
for(let i=0;i<fm.rows.length;i+=2){
 const s=appendixBase(`FMEA register · risks ${i+1}–${Math.min(i+2,fm.rows.length)}`,'FMEA ANALYSIS');
 for(let j=0;j<2&&i+j<fm.rows.length;j++){const item=fm.rows[i+j],v=item.values;dataCard(s,68,150+j*250,1144,235,`${v[0]} · ${v[1]} · ${v[2]} · ${rpnLevel(item.rpn)} risk`,fmeaBody(item),10);}
 notes(s,'Source: LMS_FMEA_Analysis.xlsx / FMEA Register. Every card contains the source row’s module, process, code component, failure mode, effect, cause, current control, S/O/D ratings, initial RPN and level, recommended action, revised S/O/D ratings, revised RPN, reduction and evidence. RPNs are recomputed as S×O×D.');
}
for(let i=0;i<fm.rows.length;i+=9){
 const s=appendixBase(`FMEA summary · rows ${i+1}–${Math.min(i+9,fm.rows.length)}`,'FMEA ANALYSIS');
 const chunk=fm.rows.slice(i,i+9).map(item=>{const v=item.values;return [v[0],v[1],v[4],item.rpn,item.revised_rpn,`${(item.reduction*100).toFixed(1)}%`];});
 appendixTable(s,68,156,['FMEA ID','Module','Failure mode','Initial RPN','Revised RPN','Reduction'],chunk,[82,185,505,100,100,115],47,8.5);
 notes(s,'Source: LMS_FMEA_Analysis.xlsx / FMEA Summary & Chart. Initial and revised RPN and reduction values are recalculated from each FMEA Register row for display; the workbook retains formulas and the comparison chart.');
}
{
 const s=appendixBase('House of Quality · technical correlation roof','HOUSE OF QUALITY');
 const hdr=['Technical req.',...Array.from({length:12},(_,i)=>`TR${i+1}`)];
 const rows=hq.roof.map(r=>r.map(v=>v||'–'));
 appendixTable(s,68,158,hdr,rows,[105,...Array(12).fill(84)],31,9.5);
 txt(s,'Roof symbols: ++ strong positive  ·  + positive  ·  − trade-off  ·  ■ self',68,595,1100,28,14,C.navy,true);
 notes(s,'Source: LMS_House_of_Quality_HOQ.xlsx / House of Quality (HOQ), QFD correlation roof. Blank cells in the source roof are shown as dashes.');
}
for(let i=0;i<hq.vocs.length;i+=4){
 const s=appendixBase(`House of Quality · customer WHATs ${i+1}–${Math.min(i+4,hq.vocs.length)}`,'HOUSE OF QUALITY');
 hq.vocs.slice(i,i+4).forEach((v,j)=>{
   const vector=v.relationships.map((n,k)=>`TR${k+1}:${n||'–'}`).join('  ');
   const body=`Need: ${v.need}\nImportance ${v.importance}/5 · Relationships (9 strong, 3 moderate, 1 weak, – none): ${vector}\nRelative weight ${(v.relative_weight*100).toFixed(1)}% · baseline ${v.baseline}/5 · LMS Pro ${v.current}/5 · improvement ratio ${v.improvement.toFixed(2)}×`;
   dataCard(s,68,151+j*126,1144,116,`${v.id} · importance ${v.importance}/5`,body,10.5);
 });
 notes(s,'Source: LMS_House_of_Quality_HOQ.xlsx / House of Quality (HOQ), VOC rows. This appendix reproduces each WHAT, importance, all 12 relationship weights, relative weight, baseline score, LMS Pro score and improvement ratio. Formula values are recalculated for display.');
}
{
 const s=appendixBase('House of Quality · technical assessment','HOUSE OF QUALITY');
 const rows=hq.priorities.map(p=>[p.code,p.requirement,p.absolute,`${(p.relative*100).toFixed(1)}%`,p.rank,p.direction,p.target]);
 appendixTable(s,68,155,['TR','Technical requirement','Absolute importance','Relative weight','Rank','Direction','Target'],rows,[55,354,125,115,60,105,260],34,8.5);
 notes(s,'Source: LMS_House_of_Quality_HOQ.xlsx / House of Quality (HOQ), technical assessment rows. Absolute importance is the SUMPRODUCT of VOC importance and relationship weights; relative weights and ranks are recalculated from those totals.');
}
{
 const s=appendixBase('HOQ priorities tab · ranked technical requirements','HOUSE OF QUALITY');
 const rows=hq.priorities.map(p=>[p.code,p.requirement,p.absolute,`${(p.relative*100).toFixed(1)}%`,p.rank,p.target]);
 appendixTable(s,68,151,['TR','Technical requirement (HOW)','Absolute importance','Relative weight','Rank','Target'],rows,[55,400,140,135,70,275],34,8.5);
 notes(s,'Source: LMS_House_of_Quality_HOQ.xlsx / HOQ Priorities & Chart. This table represents the second worksheet, including the formula-linked importance, relative weight, rank and verified target values.');
}
{
 const s=appendixBase('HOQ priorities tab · technical importance chart','HOUSE OF QUALITY');
 const sorted=[...hq.priorities].sort((a,b)=>a.rank-b.rank);const max=Math.max(...sorted.map(p=>p.absolute),1);
 sorted.forEach((p,i)=>{const y=155+i*39;txt(s,`${p.code} · ${p.requirement}`,68,y,440,25,11.5,C.ink,true);rect(s,516,y+3,Math.max(10,610*p.absolute/max),18,i.rank<=3?C.teal:C.blue,true);txt(s,String(p.absolute),1144,y,60,25,10,C.navy,true,{align:'right'});});
 txt(s,'Absolute importance = Σ (VOC importance × relationship weight) across 12 WHATs. Rank 1 is the highest technical priority.',68,638,1125,27,13,C.muted);
 notes(s,'Source: LMS_House_of_Quality_HOQ.xlsx / HOQ Priorities & Chart. Bars plot the absolute importance values used by the source chart. Values are computed from the HOQ matrix and importance ratings.');
}

const { finalizePresentation } = await import(pathToFileURL(path.join(skillDir,'container_tools/artifact_tool_utils.mjs')).href);
const candidatePath=path.join(buildDir,'LMS_TQM_Presentation_candidate.pptx');
await (await PresentationFile.exportPptx(ppt)).save(candidatePath);
const result=await finalizePresentation({
  workspaceDir:root,candidatePath,finalPath,
  pythonExecutable:'C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1214-906-0_26.1214.906.0_x64__3k8sg7r9htsxt/dependencies/python/python.exe',
  integrityValidatorPath:path.join(skillDir,'container_tools/inspect_presentation_package_integrity.py'),
  layoutValidatorPath:path.join(skillDir,'container_tools/inspect_presentation_layout_geometry.py'),
  layoutArgs:['--expected-slide-size-emu','12192000,6858000'],
  requestedContentSlideCount:ppt.slides.items.length-1,
  requiredNativeTableOwnerSlides:[],requiredNativeChartOwnerSlides:[],
  fontPolicy:{basis:'design',families:[FONT]},verifyArtifactToolImport:true,
  receiptPath:path.join(root,'LMS_TQM_Presentation.validation.json')
});
await fs.copyFile(finalPath, path.join(outputDir, 'LMS_TQM_Presentation.pptx'));
console.log(JSON.stringify({finalPath:path.join(outputDir,'LMS_TQM_Presentation.pptx'),slides:ppt.slides.items.length,finalized:!!result,receipt:path.join(root,'LMS_TQM_Presentation.validation.json')}));
