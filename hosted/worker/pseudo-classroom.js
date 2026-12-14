import {selectedStudents} from './access.js';
const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
const one=(db,s,...a)=>db.prepare(s).bind(...a).first();
const read=async(db,s,...a)=>(await db.prepare(s).bind(...a).all()).results;
const valid=(s,n)=>typeof s==='string'&&s.length<=n;
const teacher=u=>['staff','admin'].includes(u.role);
const own=(u,l)=>l&&(u.role==='admin'||u.id===l.owner_id);
function members(db,id,ids){const statements=[];for(let i=0;i<ids.length;i+=25){const group=ids.slice(i,i+25);statements.push(db.prepare('INSERT INTO pseudo_members(lesson_id,student_id) VALUES '+group.map(()=>'(?,?)').join(',')).bind(...group.flatMap(student=>[id,student])))}return statements}
const dueValue=(v,fallback=null)=>v===undefined?fallback:v===null||v===''?null:typeof v==='string'&&Number.isFinite(Date.parse(v))?new Date(v).toISOString().slice(0,19).replace('T',' '):undefined;
export async function pseudoRequest(request,env,u,b={}){
 const path=new URL(request.url).pathname;if(!path.startsWith('/api/pseudo/'))return null;
 if(!u)return json({error:'Please sign in to use Pseudocode.'},401);
 const db=env.DB,m=request.method;
 if(path==='/api/pseudo/scratch'){
  if(m==='GET')return json(await one(db,'SELECT code,output,explanation,updated_at FROM pseudo_scratch WHERE user_id=?',u.id)||{code:'OUTPUT "Hello, world!"\n',output:''});
  if(m==='POST'){if(!valid(b.code,20000)||!valid(b.output,12000)||!valid(b.explanation||'',3000))return json({error:'Keep programs under 20,000 characters and output under 12,000 characters.'},400);await db.prepare('INSERT INTO pseudo_scratch(user_id,code,output,explanation) VALUES (?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET code=excluded.code,output=excluded.output,explanation=excluded.explanation,updated_at=CURRENT_TIMESTAMP').bind(u.id,b.code,b.output,b.explanation||'').run();return json({message:'Private practice saved.'})}
 }
 if(path==='/api/pseudo/lessons'){
  if(m==='POST'&&!teacher(u))return json({error:'Only staff can create Pseudocode lessons.'},403);
  if(m==='GET')return json(teacher(u)?await read(db,'SELECT l.id,l.title,l.closed,l.updated_at,u.username teacher,(SELECT COUNT(*) FROM pseudo_members m WHERE m.lesson_id=l.id) students FROM pseudo_lessons l JOIN users u ON u.id=l.owner_id WHERE (?=1 OR l.owner_id=?) ORDER BY l.updated_at DESC LIMIT 100',u.role==='admin'?1:0,u.id):await read(db,'SELECT l.id,l.title,l.closed,l.updated_at,u.username teacher FROM pseudo_lessons l JOIN pseudo_members m ON m.lesson_id=l.id JOIN users u ON u.id=l.owner_id WHERE m.student_id=? ORDER BY l.updated_at DESC LIMIT 100',u.id));
  if(m==='POST'&&teacher(u)){
   const ids=await selectedStudents(db,b.studentIds);if(!ids||!valid(b.title,160)||!b.title.trim()||!valid(b.prompt,5000)||!b.prompt.trim()||!valid(b.starterCode,20000))return json({error:'Enter a lesson title, programming question, starter code and select students.'},400);
   const due=dueValue(b.dueAt);if(due===undefined)return json({error:'Choose a valid optional due date.'},400);const id=crypto.randomUUID();await db.batch([db.prepare('INSERT INTO pseudo_lessons(id,owner_id,title,prompt,starter_code,demo_code,due_at) VALUES (?,?,?,?,?,?,?)').bind(id,u.id,b.title.trim(),b.prompt.trim(),b.starterCode,b.starterCode,due),...members(db,id,ids)]);return json({id,message:'Pseudocode lesson shared with the selected students.'});
  }
 }
 const match=path.match(/^\/api\/pseudo\/lessons\/([a-zA-Z0-9-]+)(?:\/(demo|settings|work|heartbeat|monitor|feedback))?$/);if(!match)return json({error:'Pseudocode action not found.'},404);
 const l=await one(db,'SELECT * FROM pseudo_lessons WHERE id=?',match[1]);if(!l)return json({error:'Pseudocode lesson not found.'},404);
 const isOwner=own(u,l),member=u.role==='student'&&await one(db,'SELECT 1 yes FROM pseudo_members WHERE lesson_id=? AND student_id=?',l.id,u.id);
 if(!isOwner&&!member)return json({error:'This Pseudocode lesson is not assigned to your account.'},403);
 if(!match[2]&&m==='GET'){
  const lesson={...l};if(!isOwner&&!l.sharing){lesson.demo_code='';lesson.demo_output=''}
  if(member){await db.prepare('INSERT OR IGNORE INTO pseudo_work(lesson_id,student_id,code,last_seen) VALUES (?,?,?,CURRENT_TIMESTAMP)').bind(l.id,u.id,l.starter_code).run();return json({lesson,work:await one(db,'SELECT * FROM pseudo_work WHERE lesson_id=? AND student_id=?',l.id,u.id),assessment:null})}
  return json({lesson,studentIds:(await read(db,'SELECT student_id FROM pseudo_members WHERE lesson_id=?',l.id)).map(s=>s.student_id)});
 }
 if(match[2]==='demo'&&m==='POST'&&isOwner){
  if(l.closed)return json({error:'This lesson has ended. Reopen it before sharing code.'},409);
  if(!valid(b.code,20000)||!valid(b.output,12000)||typeof b.sharing!=='boolean')return json({error:'Check demonstration code and output length.'},400);
  await db.prepare('UPDATE pseudo_lessons SET demo_code=?,demo_output=?,sharing=?,revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(b.code,b.output,b.sharing?1:0,l.id).run();return json({message:'Teacher demonstration updated.'});
 }
 if(match[2]==='settings'&&m==='POST'&&isOwner){
  if(!valid(b.title,160)||!b.title.trim()||!valid(b.prompt,5000)||!b.prompt.trim()||!valid(b.starterCode,20000)||typeof b.closed!=='boolean')return json({error:'Check lesson title, question and starter code.'},400);
  const ids=Array.isArray(b.studentIds)&&b.studentIds.length===0?[]:await selectedStudents(db,b.studentIds);if(!ids)return json({error:'Choose active registered students.'},400);
  const due=dueValue(b.dueAt,l.due_at);if(due===undefined)return json({error:'Choose a valid optional due date.'},400);await db.batch([db.prepare('UPDATE pseudo_lessons SET title=?,prompt=?,starter_code=?,closed=?,due_at=?,revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(b.title.trim(),b.prompt,b.starterCode,b.closed?1:0,due,l.id),db.prepare('DELETE FROM pseudo_members WHERE lesson_id=?').bind(l.id),...members(db,l.id,ids)]);return json({message:'Lesson question and student access saved.'});
 }
 if(match[2]==='heartbeat'&&m==='POST'&&member){if(l.closed)return json({closed:true});await db.prepare('UPDATE pseudo_work SET last_seen=CURRENT_TIMESTAMP WHERE lesson_id=? AND student_id=?').bind(l.id,u.id).run();return json({seen:true})}
 if(match[2]==='work'&&m==='POST'&&member){
  if(l.closed)return json({error:'This lesson has ended. Your saved work is still available.'},409);
  if(b.explanation!==undefined&&!valid(b.explanation,3000))return json({error:'Keep the program explanation under 3,000 characters.'},400);const kinds=['editing','running','success','error','stopped','submitted'];if(!valid(b.code,20000)||!valid(b.output,12000)||!kinds.includes(b.status)||!Number.isInteger(b.version)||b.version<0)return json({error:'Check program, output and saved version.'},400);
  const result=await db.prepare("UPDATE pseudo_work SET code=?,output=?,status=?,run_count=run_count+?,version=version+1,last_seen=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP,submitted_at=CASE WHEN ?='submitted' THEN CURRENT_TIMESTAMP ELSE NULL END,explanation=COALESCE(?,explanation) WHERE lesson_id=? AND student_id=? AND version=?").bind(b.code,b.output,b.status,b.status==='running'?1:0,b.status,b.explanation??null,l.id,u.id,b.version).run();
  if(!result.meta.changes)return json({error:'This work changed in another tab. Reload the lesson before saving again.'},409);
  if(b.status!=='editing')await db.prepare('INSERT INTO pseudo_events(lesson_id,student_id,kind) VALUES (?,?,?)').bind(l.id,u.id,b.status).run();
  return json({version:b.version+1,submittedAt:b.status==='submitted'?(await one(db,'SELECT submitted_at FROM pseudo_work WHERE lesson_id=? AND student_id=?',l.id,u.id)).submitted_at:null,message:b.status==='submitted'?'Work submitted to your teacher.':'Classroom work saved.'});
 }
 if(match[2]==='monitor'&&m==='GET'&&isOwner)return json({lesson:{id:l.id,title:l.title,closed:l.closed},students:await read(db,"SELECT u.id,u.username,COALESCE(u.display_name,u.username) name,w.code,w.output,w.version,w.explanation,COALESCE(w.status,'not started') status,COALESCE(w.run_count,0) run_count,w.last_seen,w.updated_at,w.submitted_at,w.feedback FROM pseudo_members m JOIN users u ON u.id=m.student_id LEFT JOIN pseudo_work w ON w.lesson_id=m.lesson_id AND w.student_id=m.student_id WHERE m.lesson_id=? ORDER BY u.username",l.id),events:await read(db,'SELECT e.id,e.kind,e.created_at,u.username FROM pseudo_events e JOIN users u ON u.id=e.student_id WHERE e.lesson_id=? ORDER BY e.id DESC LIMIT 50',l.id)});
 if(match[2]==='feedback'&&m==='POST'&&isOwner){if(!valid(b.feedback,3000)||!await one(db,'SELECT 1 yes FROM pseudo_members WHERE lesson_id=? AND student_id=?',l.id,Number(b.studentId)))return json({error:'Choose a student assigned to this lesson and feedback up to 3,000 characters.'},400);await db.batch([db.prepare('UPDATE pseudo_work SET feedback=? WHERE lesson_id=? AND student_id=?').bind(b.feedback,l.id,Number(b.studentId)),...(b.feedback.trim()?[db.prepare('INSERT INTO pseudo_feedback_messages(lesson_id,student_id,author_id,message) VALUES (?,?,?,?)').bind(l.id,Number(b.studentId),u.id,b.feedback)]:[])]);return json({message:'Feedback saved. The student can read it in this lesson.'})}
 return json({error:'This action is not permitted.'},403);
}
