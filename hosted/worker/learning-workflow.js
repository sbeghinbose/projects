const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
const one=(db,s,...a)=>db.prepare(s).bind(...a).first();
const rows=async(db,s,...a)=>(await db.prepare(s).bind(...a).all()).results;
const utcMillis=s=>s?Date.parse(s.includes('T')?s:s.replace(' ','T')+'Z'):null;
const assessmentScore=a=>a?{...a,total:a.correctness+a.readability+a.explanation_score,totalMarks:20}:null;
export async function releasedPythonAssessment(db,lessonId,studentId){return assessmentScore(await one(db,'SELECT a.*,u.username reviewer FROM python_assessments a JOIN users u ON u.id=a.assessed_by WHERE a.lesson_id=? AND a.student_id=? AND a.released_at IS NOT NULL ORDER BY a.released_at DESC,a.id DESC LIMIT 1',lessonId,studentId))}
async function feedback(db,student){
 const comments=await rows(db,'SELECT f.id,f.lesson_id,f.message,f.created_at,l.title,u.username teacher FROM python_feedback_messages f JOIN python_lessons l ON l.id=f.lesson_id JOIN python_members m ON m.lesson_id=f.lesson_id AND m.student_id=f.student_id JOIN users u ON u.id=f.author_id WHERE f.student_id=? ORDER BY f.id DESC LIMIT 100',student);
 const legacy=await rows(db,"SELECT w.lesson_id,w.feedback message,w.updated_at created_at,l.title,u.username teacher FROM python_work w JOIN python_lessons l ON l.id=w.lesson_id JOIN python_members m ON m.lesson_id=w.lesson_id AND m.student_id=w.student_id JOIN users u ON u.id=l.owner_id WHERE w.student_id=? AND LENGTH(TRIM(w.feedback))>0 AND NOT EXISTS(SELECT 1 FROM python_feedback_messages f WHERE f.lesson_id=w.lesson_id AND f.student_id=w.student_id) LIMIT 100",student);
 const assessments=await rows(db,'SELECT a.id,a.lesson_id,a.feedback message,a.released_at created_at,a.correctness+a.readability+a.explanation_score marks,a.work_version,l.title,u.username teacher FROM python_assessments a JOIN python_lessons l ON l.id=a.lesson_id JOIN python_members m ON m.lesson_id=a.lesson_id AND m.student_id=a.student_id JOIN users u ON u.id=a.assessed_by WHERE a.student_id=? AND a.released_at IS NOT NULL ORDER BY a.id DESC LIMIT 100',student);
 const exams=await rows(db,"SELECT s.id,s.exam_id,s.attempted_at created_at,s.score*2 marks,s.total*2 totalMarks,e.title,u.username teacher FROM scores s JOIN exams e ON e.id=s.exam_id JOIN exam_students p ON p.exam_id=e.id AND p.student_id=s.student_id AND p.revoked=0 JOIN users u ON u.id=e.owner_id WHERE s.student_id=? AND e.cancelled=0 AND (e.release_policy='immediate' OR e.results_released=1 OR EXISTS(SELECT 1 FROM score_approvals a WHERE a.score_id=s.id)) ORDER BY s.id DESC LIMIT 100",student);
 const read=new Set((await rows(db,'SELECT item_key FROM learning_feedback_reads WHERE student_id=?',student)).map(x=>x.item_key));
 const items=[...comments.map(x=>({...x,key:'comment-'+x.id,kind:'Teacher feedback',href:'/python.html?portal=student&lesson='+x.lesson_id})),...legacy.map(x=>({...x,key:'legacy-'+x.lesson_id,kind:'Teacher feedback',href:'/python.html?portal=student&lesson='+x.lesson_id})),...assessments.map(x=>({...x,key:'assessment-'+x.id,kind:'Python assessment',totalMarks:20,message:x.message||'Your Python assessment is ready.',href:'/python.html?portal=student&lesson='+x.lesson_id})),...exams.map(x=>({...x,key:'exam-'+x.id,kind:'Exam results',message:'Your teacher has released your result.',href:'/student.html#resultsSection'}))].sort((a,b)=>utcMillis(b.created_at)-utcMillis(a.created_at)||b.key.localeCompare(a.key)).slice(0,100).map(x=>({...x,unread:!read.has(x.key)}));
 return {items,unread:items.filter(x=>x.unread).length};
}
export async function learningWorkflow(request,env,u,b={}){
 const url=new URL(request.url),p=url.pathname,m=request.method,db=env.DB,assessmentPath=p.match(/^\/api\/python\/lessons\/([a-zA-Z0-9-]+)\/assessment$/);
 if(!['/api/student/tasks','/api/student/feedback','/api/student/feedback/read'].includes(p)&&!assessmentPath)return null;
 if(!u)return json({error:'Please sign in.'},401);
 if(assessmentPath){
  const lesson=await one(db,'SELECT * FROM python_lessons WHERE id=?',assessmentPath[1]);if(!lesson)return json({error:'Lesson not found.'},404);
  if(u.role==='student'){
   if(m!=='GET'||!await one(db,'SELECT 1 yes FROM python_members WHERE lesson_id=? AND student_id=?',lesson.id,u.id))return json({error:'This assessment is not available to your account.'},403);
   return json({assessment:await releasedPythonAssessment(db,lesson.id,u.id)});
  }
  if(!['staff','admin'].includes(u.role)||(u.role!=='admin'&&lesson.owner_id!==u.id))return json({error:'You can only assess your own lessons.'},403);
  const studentId=Number(m==='GET'?url.searchParams.get('studentId'):b.studentId);
  if(!await one(db,'SELECT 1 yes FROM python_members WHERE lesson_id=? AND student_id=?',lesson.id,studentId))return json({error:'Choose a student assigned to this lesson.'},404);
  const work=await one(db,'SELECT code,output,explanation,version,submitted_at FROM python_work WHERE lesson_id=? AND student_id=?',lesson.id,studentId);
  if(m==='GET')return json({work:work?.submitted_at?work:null,assessment:work?assessmentScore(await one(db,'SELECT * FROM python_assessments WHERE lesson_id=? AND student_id=? AND work_version=?',lesson.id,studentId,work.version)):null});
  if(m==='POST'){
   if(!work?.submitted_at||work.version!==b.workVersion)return json({error:'This submitted version changed. Reload the submission before assessing.'},409);
   if(!Number.isInteger(b.correctness)||b.correctness<0||b.correctness>10||!Number.isInteger(b.readability)||b.readability<0||b.readability>5||!Number.isInteger(b.explanationScore)||b.explanationScore<0||b.explanationScore>5||typeof b.feedback!=='string'||b.feedback.length>3000||typeof b.release!=='boolean')return json({error:'Use whole-number marks: correctness 0–10, readability 0–5 and explanation 0–5.'},400);
   const existing=await one(db,'SELECT released_at FROM python_assessments WHERE lesson_id=? AND student_id=? AND work_version=?',lesson.id,studentId,work.version);if(existing?.released_at)return json({error:'This version has already been released. Released assessments stay unchanged.'},409);
   const result=await db.prepare("INSERT INTO python_assessments(lesson_id,student_id,work_version,correctness,readability,explanation_score,feedback,code_snapshot,output_snapshot,explanation_snapshot,submitted_at,assessed_by,released_at) SELECT lesson_id,student_id,version,?,?,?,?,code,output,explanation,submitted_at,?,CASE WHEN ?=1 THEN CURRENT_TIMESTAMP ELSE NULL END FROM python_work WHERE lesson_id=? AND student_id=? AND version=? AND submitted_at IS NOT NULL ON CONFLICT(lesson_id,student_id,work_version) DO UPDATE SET correctness=excluded.correctness,readability=excluded.readability,explanation_score=excluded.explanation_score,feedback=excluded.feedback,assessed_by=excluded.assessed_by,released_at=excluded.released_at,updated_at=CURRENT_TIMESTAMP WHERE python_assessments.released_at IS NULL").bind(b.correctness,b.readability,b.explanationScore,b.feedback,u.id,b.release?1:0,lesson.id,studentId,b.workVersion).run();
   if(!result.meta.changes)return json({error:'This submission or assessment changed. Reload before continuing.'},409);
   return json({message:b.release?'Assessment released. The student can see the marks and feedback.':'Draft assessment saved. It is hidden from the student.',total:b.correctness+b.readability+b.explanationScore,totalMarks:20});
  }
  return json({error:'Method not allowed.'},405);
 }
 if(u.role!=='student')return json({error:'Student access required.'},403);
 if(p==='/api/student/tasks'&&m==='GET'){
  const exams=await rows(db,'SELECT e.id,e.title,e.starts_at,e.ends_at,e.grace_minutes,a.status,a.submitted_at,a.deadline,u.username teacher FROM exams e JOIN exam_students p ON p.exam_id=e.id AND p.student_id=? AND p.revoked=0 JOIN users u ON u.id=e.owner_id LEFT JOIN learning_attempts a ON a.exam_id=e.id AND a.student_id=p.student_id WHERE e.cancelled=0 ORDER BY e.starts_at DESC LIMIT 200',u.id);
  const lessons=await rows(db,'SELECT l.id,l.title,l.due_at,l.closed,w.status,w.version,w.submitted_at,(SELECT a.released_at FROM python_assessments a WHERE a.lesson_id=l.id AND a.student_id=m.student_id AND a.work_version=w.version) released_at,u.username teacher FROM python_members m JOIN python_lessons l ON l.id=m.lesson_id JOIN users u ON u.id=l.owner_id LEFT JOIN python_work w ON w.lesson_id=l.id AND w.student_id=m.student_id WHERE m.student_id=? ORDER BY l.updated_at DESC LIMIT 200',u.id);
  const now=Date.now(),tasks=[...exams.map(x=>({key:'exam-'+x.id,title:x.title,kind:'Exam',teacher:x.teacher,startsAt:x.starts_at,dueAt:x.ends_at,submittedAt:x.submitted_at,status:x.status==='submitted'?'Submitted':now<utcMillis(x.starts_at)?'Upcoming':x.status==='active'?(now>=Math.min(utcMillis(x.deadline)||Infinity,utcMillis(x.ends_at)+(x.grace_minutes||2)*60000)?'Window closed':'In progress'):now>=utcMillis(x.ends_at)?'Window closed':'Ready',href:'/student.html#exams'})),...lessons.map(x=>({key:'python-'+x.id,title:x.title,kind:'Python',teacher:x.teacher,dueAt:x.due_at,submittedAt:x.submitted_at,status:x.submitted_at?(x.released_at?'Assessed':utcMillis(x.due_at)&&utcMillis(x.submitted_at)>utcMillis(x.due_at)?'Submitted late':'Submitted'):x.closed?'Lesson ended':x.due_at&&now>utcMillis(x.due_at)?'Overdue':x.version>0?'In progress':'To do',href:'/python.html?portal=student&lesson='+x.id}))];
  tasks.sort((a,b)=>Number(['Submitted','Submitted late','Assessed','Window closed','Lesson ended'].includes(a.status))-Number(['Submitted','Submitted late','Assessed','Window closed','Lesson ended'].includes(b.status))||(utcMillis(a.dueAt)||Infinity)-(utcMillis(b.dueAt)||Infinity)||a.title.localeCompare(b.title));return json({tasks});
 }
 if(p==='/api/student/feedback'&&m==='GET')return json(await feedback(db,u.id));
 if(p==='/api/student/feedback/read'&&m==='POST'){
  if(typeof b.key!=='string'||b.key.length>120)return json({error:'Choose a feedback item.'},400);const inbox=await feedback(db,u.id);if(!inbox.items.some(x=>x.key===b.key))return json({error:'Feedback item not found.'},404);
  await db.prepare('INSERT INTO learning_feedback_reads(student_id,item_key) VALUES (?,?) ON CONFLICT(student_id,item_key) DO NOTHING').bind(u.id,b.key).run();return json({message:'Marked as read.'});
 }
 return json({error:'Method not allowed.'},405);
}
