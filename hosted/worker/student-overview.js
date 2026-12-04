const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
const one=(db,s,...a)=>db.prepare(s).bind(...a).first();
export async function studentOverview(request,env,u){
 if(new URL(request.url).pathname!=='/api/student/overview')return null;
 if(!u)return json({error:'Please sign in.'},401);
 if(u.role!=='student')return json({error:'Student dashboard access required.'},403);
 if(request.method!=='GET')return json({error:'Method not allowed.'},405);
 const quiz=await one(env.DB,"SELECT COUNT(*) completed,COALESCE(MAX(score),0) best,SUM(CASE WHEN score=10 THEN 1 ELSE 0 END) perfect FROM basic_attempts WHERE student_id=? AND status='submitted'",u.id);
 const python=await one(env.DB,"SELECT COUNT(*) assigned,SUM(CASE WHEN w.submitted_at IS NOT NULL THEN 1 ELSE 0 END) submitted FROM python_members m JOIN python_lessons l ON l.id=m.lesson_id LEFT JOIN python_work w ON w.lesson_id=m.lesson_id AND w.student_id=m.student_id WHERE m.student_id=?",u.id);
 const creator=await one(env.DB,"SELECT (EXISTS(SELECT 1 FROM python_scratch WHERE user_id=? AND LENGTH(TRIM(code))>0) OR EXISTS(SELECT 1 FROM python_work WHERE student_id=? AND version>0 AND LENGTH(TRIM(code))>0)) yes",u.id,u.id);
 const exams=await one(env.DB,'SELECT COUNT(*) n FROM exams e JOIN exam_students p ON p.exam_id=e.id WHERE p.student_id=? AND p.revoked=0 AND e.cancelled=0',u.id);
 const announcement=await one(env.DB,'SELECT a.title,a.created_at FROM announcements a WHERE a.archived=0 AND (a.group_id IS NULL OR EXISTS(SELECT 1 FROM group_members m WHERE m.group_id=a.group_id AND m.student_id=?)) ORDER BY a.id DESC LIMIT 1',u.id);
 return json({userId:u.id,name:u.display_name||u.username,announcement:announcement||null,quiz:{completed:quiz.completed,bestMarks:quiz.best*2,totalMarks:20},python:{assigned:python.assigned,submitted:python.submitted||0},approvedExams:exams.n,badges:[{id:'first-quiz',title:'First Steps',description:'Complete your first quiz.',earned:quiz.completed>0},{id:'perfect-quiz',title:'Perfect Ten',description:'Answer all 10 quiz questions correctly.',earned:(quiz.perfect||0)>0},{id:'five-quizzes',title:'Curious Mind',description:'Complete 5 practice quizzes.',earned:quiz.completed>=5},{id:'python-creator',title:'Python Creator',description:'Save a Python program.',earned:!!creator.yes}]});
}
