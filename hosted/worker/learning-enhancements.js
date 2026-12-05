const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
const rows=async(db,s,...a)=>(await db.prepare(s).bind(...a).all()).results;
const one=(db,s,...a)=>db.prepare(s).bind(...a).first();
const fields={title:160,explanation:5000,example:4000,practice:4000,exit:2000,expected:8000,code:12000,hint:3000};
export async function learningEnhancements(request,env,u,b={}){
 const p=new URL(request.url).pathname,m=request.method,db=env.DB;
 if(!['/api/lab/templates','/api/lab/recommendations'].includes(p)&&!/^\/api\/lab\/activities\/[a-zA-Z0-9-]+\/feedback$/.test(p))return null;
 if(!u)return json({error:'Please sign in.'},401);
 const teacher=['staff','admin'].includes(u.role);
 if(p==='/api/lab/templates'){
  if(!teacher)return json({error:'Staff access required.'},403);
  if(m==='GET')return json({templates:(await rows(db,'SELECT * FROM lab_templates WHERE owner_id=? ORDER BY created_at DESC,id DESC LIMIT 200',u.id)).map(t=>({...t,payload:JSON.parse(t.payload)}))});
  if(m!=='POST')return json({error:'Method not allowed.'},405);
  if(Object.entries(fields).some(([k,n])=>typeof b[k]!=='string'||b[k].length>n)||['title','explanation','practice','exit'].some(k=>!b[k].trim()))return json({error:'Add a title, explanation, practice task and exit ticket within the field limits.'},400);
  if((await one(db,'SELECT COUNT(*) n FROM lab_templates WHERE owner_id=?',u.id)).n>=200)return json({error:'You have reached 200 saved templates.'},400);
  const id=crypto.randomUUID(),payload=Object.fromEntries(Object.keys(fields).map(k=>[k,b[k]]));await db.prepare('INSERT INTO lab_templates(id,owner_id,title,payload) VALUES(?,?,?,?)').bind(id,u.id,b.title.trim(),JSON.stringify(payload)).run();return json({id,message:'Lesson template saved. Choose Use template, then select students before sharing.'});
 }
 if(p==='/api/lab/recommendations'){
  if(u.role!=='student')return json({error:'Student access required.'},403);if(m!=='GET')return json({error:'Method not allowed.'},405);
  const topics=new Map(),seen=new Set(),record=(key,paper,topic,correct,href,source)=>{if(seen.has(key)||!topic)return;seen.add(key);const k=JSON.stringify([paper,topic]);if(!topics.has(k))topics.set(k,{paper,topic,attempted:0,correct:0,href,source});const t=topics.get(k);t.attempted++;if(correct)t.correct++};
  const scores=await rows(db,"SELECT s.review_json FROM scores s JOIN exams e ON e.id=s.exam_id JOIN exam_students x ON x.exam_id=e.id AND x.student_id=s.student_id WHERE s.student_id=? AND x.revoked=0 AND e.cancelled=0 AND (e.release_policy='immediate' OR e.results_released=1 OR EXISTS(SELECT 1 FROM score_approvals a WHERE a.score_id=s.id)) ORDER BY s.id DESC LIMIT 100",u.id);
  for(const s of scores)for(const q of JSON.parse(s.review_json||'[]'))record('exam:'+JSON.stringify([q.paper,q.topic,q.question]),q.paper,q.topic,!!q.correct,'/student.html#resultsSection','Released exam results');
  const basics=new Map((await rows(db,'SELECT id,topic,correct_option FROM basic_questions')).map(q=>[String(q.id),q]));
  for(const a of await rows(db,"SELECT answers_json FROM basic_attempts WHERE student_id=? AND status='submitted' ORDER BY submitted_at DESC,id DESC LIMIT 100",u.id))for(const [id,answer]of Object.entries(JSON.parse(a.answers_json))){const q=basics.get(id);if(q)record('basic:'+id,'Computer science foundations',q.topic,answer===q.correct_option,'/student.html#basicPractice','Basic practice')}
  return json({scope:'Based on your latest answer per question in up to 100 basic quizzes and 100 released, still-permitted exam results. Suggestions do not unlock questions or exams.',recommendations:[...topics.values()].map(t=>({...t,accuracy:Math.round(t.correct/t.attempted*100),priority:t.correct/t.attempted<0.6?'Needs practice':t.correct/t.attempted<0.8?'Developing':'Secure'})).sort((a,b)=>a.accuracy-b.accuracy||b.attempted-a.attempted).slice(0,6)});
 }
 const id=p.split('/')[4],a=await one(db,'SELECT * FROM lab_activities WHERE id=?',id);if(!a)return json({error:'Activity not found.'},404);
 if(teacher){if(u.role!=='admin'&&a.owner_id!==u.id)return json({error:'You can view feedback only for your own activities.'},403);if(m!=='GET')return json({error:'Student feedback only.'},403);const list=await rows(db,'SELECT rating,comment FROM lab_lesson_feedback WHERE activity_id=?',id);return json({count:list.length,ratings:[1,2,3].map(rating=>({rating,count:list.filter(x=>x.rating===rating).length})),comments:list.filter(x=>x.comment.trim()).map(x=>x.comment)})}
 if(u.role!=='student'||!await one(db,'SELECT 1 yes FROM lab_members WHERE activity_id=? AND student_id=?',id,u.id))return json({error:'Activity not assigned to you.'},403);
 if(m==='GET')return json({feedback:await one(db,'SELECT rating,comment,updated_at FROM lab_lesson_feedback WHERE activity_id=? AND student_id=?',id,u.id)});
 if(m!=='POST')return json({error:'Method not allowed.'},405);
 if(![1,2,3].includes(b.rating)||typeof b.comment!=='string'||b.comment.length>1000)return json({error:'Choose a helpfulness rating and a comment up to 1,000 characters.'},400);
 await db.prepare('INSERT INTO lab_lesson_feedback(activity_id,student_id,rating,comment) VALUES(?,?,?,?) ON CONFLICT(activity_id,student_id) DO UPDATE SET rating=excluded.rating,comment=excluded.comment,updated_at=CURRENT_TIMESTAMP').bind(id,u.id,b.rating,b.comment).run();return json({message:'Thank you. Your teacher sees rating totals and comments without account names.'});
}
