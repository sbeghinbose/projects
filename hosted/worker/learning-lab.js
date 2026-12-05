import {selectedStudents} from './access.js';
const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
const one=(db,s,...a)=>db.prepare(s).bind(...a).first();
const rows=async(db,s,...a)=>(await db.prepare(s).bind(...a).all()).results;
const text=(v,max,required=false)=>typeof v==='string'&&v.length<=max&&(!required||v.trim().length>0);
const kinds=['explain','steps','predict','trace','poll','pack','exit'];
export async function learningLab(request,env,u,b={}){
 const url=new URL(request.url),p=url.pathname,m=request.method,db=env.DB;
 if(!p.startsWith('/api/lab/'))return null;
 if(!u)return json({error:'Please sign in.'},401);
 const teacher=['staff','admin'].includes(u.role);
 if(!teacher&&u.role!=='student')return json({error:'Account unavailable.'},403);
 if(p==='/api/lab/question-analysis'&&m==='GET'){
  if(!teacher)return json({error:'Staff access required.'},403);
  const scores=await rows(db,'SELECT s.review_json FROM scores s JOIN exams e ON e.id=s.exam_id WHERE (?=1 OR e.owner_id=?) ORDER BY s.id DESC LIMIT 2000',u.role==='admin'?1:0,u.id),items=new Map();
  const bank=await rows(db,'SELECT question,correct_option,option_a,option_b,option_c,option_d FROM questions'),choices=new Map(bank.map(q=>[JSON.stringify([q.question,q['option_'+q.correct_option.toLowerCase()]]),[q.option_a,q.option_b,q.option_c,q.option_d]]));
  for(const s of scores)for(const q of JSON.parse(s.review_json||'[]')){const key=JSON.stringify([q.paper,q.topic,q.question,q.correctAnswer]);if(!items.has(key)){const answers=Object.create(null);for(const option of choices.get(JSON.stringify([q.question,q.correctAnswer]))||[])answers[option]=0;items.set(key,{question:q.question,paper:q.paper,topic:q.topic,correctAnswer:q.correctAnswer,attempts:0,correct:0,unanswered:0,answers})}const x=items.get(key);x.attempts++;if(q.correct)x.correct++;if(!q.selectedAnswer)x.unanswered++;else x.answers[q.selectedAnswer]=(x.answers[q.selectedAnswer]||0)+1;}
  return json({scope:'Submitted attempts in your own exams (up to 2,000 most recent results). Repeated attempts count separately. Low accuracy can indicate a learning gap or an unclear question; review before changing it.',items:[...items.values()].map(x=>({...x,accuracy:Math.round(100*x.correct/x.attempts)})).sort((a,b)=>a.accuracy-b.accuracy)});
 }
 if(p==='/api/lab/goals'){
  if(u.role!=='student')return json({error:'Goals are private to each student.'},403);
  if(m==='GET')return json({goals:await rows(db,'SELECT * FROM lab_goals WHERE student_id=? ORDER BY week DESC LIMIT 12',u.id)});
  if(m!=='POST')return json({error:'Method not allowed.'},405);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(b.week)||!Number.isFinite(Date.parse(b.week))||!text(b.goal,500,true)||!text(b.reflection,2000)||typeof b.completed!=='boolean')return json({error:'Enter a week, a goal and a short reflection.'},400);
  await db.prepare('INSERT INTO lab_goals(student_id,week,goal,reflection,completed) VALUES(?,?,?,?,?) ON CONFLICT(student_id,week) DO UPDATE SET goal=excluded.goal,reflection=excluded.reflection,completed=excluded.completed,updated_at=CURRENT_TIMESTAMP').bind(u.id,b.week,b.goal.trim(),b.reflection,b.completed?1:0).run();return json({message:'Your weekly goal is saved.'});
 }
 if(p==='/api/lab/activities'){
  if(m==='GET'){
   const list=teacher?await rows(db,'SELECT a.*,u.username teacher FROM lab_activities a JOIN users u ON u.id=a.owner_id WHERE (?=1 OR a.owner_id=?) ORDER BY a.created_at DESC,a.id DESC LIMIT 200',u.role==='admin'?1:0,u.id):await rows(db,'SELECT a.*,u.username teacher FROM lab_activities a JOIN lab_members x ON x.activity_id=a.id JOIN users u ON u.id=a.owner_id WHERE x.student_id=? ORDER BY a.created_at DESC,a.id DESC LIMIT 200',u.id);
   const responses=teacher?[]:await rows(db,'SELECT r.* FROM lab_responses r JOIN lab_members x ON x.activity_id=r.activity_id AND x.student_id=r.student_id WHERE r.student_id=?',u.id);
   return json({activities:list.map(a=>{const r=responses.find(r=>r.activity_id===a.id);return {...a,expected:teacher||a.released?a.expected:undefined,options:JSON.parse(a.options_json),options_json:undefined,response:r||null}})});
  }
  if(!teacher)return json({error:'Only staff can create activities.'},403);
  if(m!=='POST')return json({error:'Method not allowed.'},405);
  const ids=await selectedStudents(db,b.studentIds);
  if(!kinds.includes(b.kind)||!text(b.title,160,true)||!text(b.prompt,12000,true)||!text(b.code,12000)||!text(b.expected,8000)||!text(b.hint,3000)||!ids||!Array.isArray(b.options)||b.options.length>6||b.options.some(x=>!text(x,300,true))||(b.kind==='poll'&&(b.options.length<2||new Set(b.options).size!==b.options.length)))return json({error:'Enter the activity details, select students, and use 2-6 distinct options for a poll.'},400);
  const id=crypto.randomUUID();await db.batch([db.prepare('INSERT INTO lab_activities(id,owner_id,kind,title,prompt,code,expected,hint,options_json) VALUES(?,?,?,?,?,?,?,?,?)').bind(id,u.id,b.kind,b.title.trim(),b.prompt,b.code,b.expected,b.hint,JSON.stringify(b.kind==='poll'?b.options:[])),...ids.map(s=>db.prepare('INSERT INTO lab_members(activity_id,student_id) VALUES(?,?)').bind(id,s))]);return json({id,message:'Activity shared with your selected students.'});
 }
 const match=p.match(/^\/api\/lab\/activities\/([a-zA-Z0-9-]+)(?:\/(response|report|state))?$/);if(!match)return json({error:'Not found.'},404);
 const a=await one(db,'SELECT * FROM lab_activities WHERE id=?',match[1]);if(!a)return json({error:'Activity not found.'},404);
 if(teacher){if(u.role!=='admin'&&a.owner_id!==u.id)return json({error:'You can manage only your own activities.'},403)}else if(!await one(db,'SELECT 1 yes FROM lab_members WHERE activity_id=? AND student_id=?',a.id,u.id))return json({error:'Your teacher has not assigned this activity to you.'},403);
 if(match[2]==='state'&&teacher&&m==='POST'){
  if(typeof b.closed!=='boolean'||typeof b.released!=='boolean')return json({error:'Invalid activity settings.'},400);
  await db.prepare('UPDATE lab_activities SET closed=?,released=? WHERE id=?').bind(b.closed?1:0,b.released?1:0,a.id).run();return json({message:'Activity settings updated.'});
 }
 if(match[2]==='response'&&u.role==='student'&&m==='POST'){
  if(a.closed)return json({error:'Your teacher has closed this activity.'},409);
  if(!text(b.answer,8000)||!text(b.reason,3000)||!['sure','unsure','guessing'].includes(b.confidence)||typeof b.confused!=='boolean')return json({error:'Check your answer and explanation.'},400);
  if(a.kind==='poll'&&b.answer&&!JSON.parse(a.options_json).includes(b.answer))return json({error:'Choose one of the poll options.'},400);
  await db.prepare('INSERT INTO lab_responses(activity_id,student_id,answer,reason,confidence,confused) VALUES(?,?,?,?,?,?) ON CONFLICT(activity_id,student_id) DO UPDATE SET answer=excluded.answer,reason=excluded.reason,confidence=excluded.confidence,confused=excluded.confused,updated_at=CURRENT_TIMESTAMP').bind(a.id,u.id,b.answer,b.reason,b.confidence,b.confused?1:0).run();return json({message:'Response saved. You can improve it while this activity is open.'});
 }
 if(match[2]==='report'&&teacher&&m==='GET'){
  const roster=await rows(db,'SELECT u.id,u.username,u.display_name,r.answer,r.reason,r.confidence,r.updated_at FROM lab_members x JOIN users u ON u.id=x.student_id LEFT JOIN lab_responses r ON r.activity_id=x.activity_id AND r.student_id=x.student_id WHERE x.activity_id=? ORDER BY u.username',a.id);
  const confusion=await one(db,'SELECT COUNT(*) count FROM lab_responses WHERE activity_id=? AND confused=1',a.id);
  const options=JSON.parse(a.options_json),votes=options.map(option=>({option,count:roster.filter(r=>r.answer===option).length}));
  // Confusion signals and individual poll choices remain anonymous to staff.
  return json({activity:{...a,options_json:undefined},assigned:roster.length,responded:roster.filter(r=>r.updated_at).length,confusion:confusion.count,votes,students:a.kind==='poll'?undefined:roster});
 }
 return json({error:'Method not allowed.'},405);
}
