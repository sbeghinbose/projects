import syllabusPdf from '../curriculum-files/0478-2029-2031-syllabus.pdf';
const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
export async function syllabusFiles(request,env,u){
 const path=new URL(request.url).pathname;if(!['/api/teaching/syllabuses','/api/teaching/syllabus/2029-2031.pdf'].includes(path))return null;
 if(!u)return json({error:'Please sign in.'},401);if(!['staff','admin'].includes(u.role))return json({error:'Staff access required.'},403);if(request.method!=='GET')return json({error:'Method not allowed.'},405);
 if(path.endsWith('.pdf'))return new Response(syllabusPdf,{headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="Cambridge-IGCSE-0478-Syllabus-2029-2031.pdf"','Content-Length':String(syllabusPdf.length),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
 const counts=(await env.DB.prepare("SELECT syllabus,COUNT(*) questions,COUNT(DISTINCT topic) chapters FROM questions WHERE archived=0 AND approval_state='approved' GROUP BY syllabus").all()).results;
 return json({syllabuses:['2026-2029','2029-2031'].map(id=>({id,...counts.find(c=>c.syllabus===id)}))});
}
