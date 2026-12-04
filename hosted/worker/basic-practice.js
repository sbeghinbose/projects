import bank from '../basic-questions.json';
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
const one=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const rows=async(db,sql,...args)=>(await db.prepare(sql).bind(...args).all()).results;
const seeds=new WeakMap();
export async function initializeBasics(db){
 if(await one(db,"SELECT value FROM metadata WHERE key='grade8-basics-500-v1'"))return;
 if(seeds.has(db))return seeds.get(db);
 const pending=(async()=>{
  // Dataset seeding is idempotent and separate from schema-only migrations.
  for(let i=0;i<bank.length;i+=25)await db.batch(bank.slice(i,i+25).map(q=>db.prepare('INSERT OR IGNORE INTO basic_questions(id,slot,topic,question,option_a,option_b,option_c,option_d,correct_option,explanation) VALUES (?,?,?,?,?,?,?,?,?,?)').bind(q.id,q.slot,q.topic,q.question,q.option_a,q.option_b,q.option_c,q.option_d,q.correct_option,q.explanation)));
  await db.batch([db.prepare('INSERT OR IGNORE INTO basic_practice_state(id,next_ticket) VALUES (1,0)'),db.prepare("INSERT OR IGNORE INTO metadata(key,value) VALUES ('grade8-basics-500-v1','500')")]);
 })();seeds.set(db,pending);try{await pending}catch(e){seeds.delete(db);throw e}
}
function shuffled(list,key){let state=2166136261;for(const ch of key)state=Math.imul(state^ch.charCodeAt(0),16777619)>>>0;const result=[...list];for(let i=result.length-1;i>0;i--){state=(Math.imul(state,1664525)+1013904223)>>>0;const j=state%(i+1);[result[i],result[j]]=[result[j],result[i]]}return result}
async function questions(db,a){const start=(a.ticket%50)*10;return shuffled(await rows(db,'SELECT * FROM basic_questions WHERE slot>=? AND slot<? ORDER BY slot',start,start+10),a.id)}
const letters='ABCD';
const options=(a,q)=>shuffled([...letters],a.id+':'+q.id);
const band=score=>score>=9?{label:'Excellent',message:'Excellent understanding in this practice! Keep exploring.'}:score>=7?{label:'Good',message:'Good work! Review your mistakes and keep building your skills.'}:score>=5?{label:'Developing',message:'You are making progress. Use the explanations to strengthen your understanding.'}:{label:'Needs practice',message:'Keep going! Review the explanations, then try another set.'};
async function view(db,a){
 const qs=await questions(db,a),base={id:a.id,status:a.status,answered:a.position,total:10,totalMarks:20,startedAt:a.started_at,submittedAt:a.submitted_at};
 if(a.status==='submitted'){
  const answers=JSON.parse(a.answers_json);return {...base,correct:a.score,incorrect:10-a.score,marks:a.score*2,percentage:a.score*10,performance:band(a.score),review:qs.map((q,i)=>{const order=options(a,q),choice=answers[q.id],correct=choice===q.correct_option;return {number:i+1,topic:q.topic,question:q.question,selectedAnswer:q['option_'+choice?.toLowerCase()]||'Not answered',correctAnswer:q['option_'+q.correct_option.toLowerCase()],correct,marks:correct?2:0,explanation:q.explanation}})};
 }
 if(a.position===10)return {...base,readyToSubmit:true,question:null};
 const q=qs[a.position];if(!q)throw Error('Basic practice question set is incomplete');
 return {...base,readyToSubmit:false,question:{id:q.id,number:a.position+1,topic:q.topic,text:q.question,options:options(a,q).map((original,i)=>({letter:letters[i],text:q['option_'+original.toLowerCase()]}))}};
}
export async function basicPracticeRequest(request,env,u,body={}){
 const path=new URL(request.url).pathname;if(!path.startsWith('/api/basic-practice'))return null;
 if(!u)return json({error:'Please sign in to your student account.'},401);
 if(path==='/api/basic-practice/bank-status'&&request.method==='GET'&&['staff','admin'].includes(u.role)){await initializeBasics(env.DB);return json({total:(await one(env.DB,'SELECT COUNT(*) n FROM basic_questions')).n,topics:await rows(env.DB,'SELECT topic,COUNT(*) count FROM basic_questions GROUP BY topic')})}
 if(u.role!=='student')return json({error:'This practice area is for student accounts.'},403);
 const db=env.DB,method=request.method;await initializeBasics(db);
 if(path==='/api/basic-practice/status'&&method==='GET'){
  const active=await one(db,"SELECT * FROM basic_attempts WHERE student_id=? AND status='active'",u.id);
  const history=await rows(db,"SELECT id,score,submitted_at FROM basic_attempts WHERE student_id=? AND status='submitted' ORDER BY submitted_at DESC,id DESC LIMIT 10",u.id);
  return json({bankCount:500,questionCount:10,marksPerQuestion:2,totalMarks:20,active:active?{id:active.id,answered:active.position}:null,history:history.map(a=>({id:a.id,marks:a.score*2,totalMarks:20,percentage:a.score*10,performance:band(a.score).label,submittedAt:a.submitted_at}))});
 }
 if(path==='/api/basic-practice/start'&&method==='POST'){
  const id=crypto.randomUUID();
  // D1 batches are transactional. The ticket is consumed only by a newly inserted attempt.
  // Any consecutive 50 allocations use all 500 questions without overlap between sets.
  await db.batch([
   db.prepare("INSERT OR IGNORE INTO basic_attempts(id,student_id,ticket) SELECT ?,?,next_ticket FROM basic_practice_state WHERE id=1 AND NOT EXISTS(SELECT 1 FROM basic_attempts WHERE student_id=? AND status='active')").bind(id,u.id,u.id),
   db.prepare('UPDATE basic_practice_state SET next_ticket=next_ticket+1 WHERE id=1 AND EXISTS(SELECT 1 FROM basic_attempts WHERE id=?)').bind(id)
  ]);
  const a=await one(db,"SELECT * FROM basic_attempts WHERE student_id=? AND status='active'",u.id);if(!a)return json({error:'Please try starting practice again.'},409);return json(await view(db,a));
 }
 const match=path.match(/^\/api\/basic-practice\/([a-zA-Z0-9-]+)(?:\/(answer|submit))?$/);
 if(!match)return json({error:'Practice action not found.'},404);
 let a=await one(db,'SELECT * FROM basic_attempts WHERE id=? AND student_id=?',match[1],u.id);if(!a)return json({error:'Practice attempt not found.'},404);
 if(method==='GET'&&!match[2])return json(await view(db,a));
 if(method==='POST'&&match[2]==='answer'){
  if(a.status!=='active'||a.position>=10)return json({error:'This attempt is ready to submit or has already ended.'},409);
  const q=(await questions(db,a))[a.position];if(Number(body.questionId)!==q.id||!letters.includes(body.answer)||typeof body.answer!=='string'||body.answer.length!==1)return json({error:'Select an answer for the question currently shown.'},400);
  const answers={...JSON.parse(a.answers_json),[q.id]:options(a,q)[letters.indexOf(body.answer)]};
  const result=await db.prepare("UPDATE basic_attempts SET answers_json=?,position=position+1 WHERE id=? AND student_id=? AND status='active' AND position=?").bind(JSON.stringify(answers),a.id,u.id,a.position).run();
  if(!result.meta.changes)return json({error:'Your answer was already saved. Resume the attempt to continue.'},409);
  a=await one(db,'SELECT * FROM basic_attempts WHERE id=?',a.id);return json(await view(db,a));
 }
 if(method==='POST'&&match[2]==='submit'){
  if(a.status==='submitted')return json(await view(db,a));
  if(a.position!==10)return json({error:'Answer all 10 questions before submitting.'},400);
  const answers=JSON.parse(a.answers_json),qs=await questions(db,a),score=qs.filter(q=>answers[q.id]===q.correct_option).length;
  await db.prepare("UPDATE basic_attempts SET score=?,status='submitted',submitted_at=CURRENT_TIMESTAMP WHERE id=? AND student_id=? AND status='active' AND position=10").bind(score,a.id,u.id).run();
  return json(await view(db,await one(db,'SELECT * FROM basic_attempts WHERE id=?',a.id)));
 }
 return json({error:'Method not allowed.'},405);
}
