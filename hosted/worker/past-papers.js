import catalog from './past-paper-catalog.json';
import {selectedStudents} from './access.js';
const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
const rows=async(db,s,...a)=>(await db.prepare(s).bind(...a).all()).results;
export async function pastPapersRequest(request,env,u,b={}){
 const path=new URL(request.url).pathname;if(!path.startsWith('/api/past-papers'))return null;
 if(!u)return json({error:'Please sign in.'},401);
 const db=env.DB,teacher=['staff','admin'].includes(u.role),m=request.method;
 if(path==='/api/past-papers/catalog'&&m==='GET')return teacher?json(catalog.map(({questionUrl,solutionUrl,...p})=>({...p,hasSolutions:!!solutionUrl}))):json({error:'Only staff can browse the full catalogue.'},403);
 if(path==='/api/past-papers/assignments'){
  if(m==='GET'){
   const assignments=teacher?await rows(db,'SELECT a.*,u.username teacher FROM past_paper_assignments a JOIN users u ON u.id=a.owner_id WHERE (?=1 OR a.owner_id=?) ORDER BY a.created_at DESC',u.role==='admin'?1:0,u.id):await rows(db,'SELECT a.*,u.username teacher FROM past_paper_assignments a JOIN past_paper_members m ON m.assignment_id=a.id JOIN users u ON u.id=a.owner_id WHERE m.student_id=? AND a.revoked=0 ORDER BY a.created_at DESC',u.id);
   for(const a of assignments){const p=catalog.find(p=>p.id===a.paper_id);a.paper=p?{id:p.id,year:p.year,session:p.session,paper:p.paper,variant:p.variant,hasSolutions:!!p.solutionUrl}:null;if(teacher)a.studentIds=(await rows(db,'SELECT student_id FROM past_paper_members WHERE assignment_id=?',a.id)).map(x=>x.student_id)}return json(assignments);
  }
  if(m==='POST'&&teacher){const ids=await selectedStudents(db,b.studentIds),p=catalog.find(p=>p.id===b.paperId);if(!ids||!p||typeof b.title!=='string'||!b.title.trim()||b.title.length>160||typeof b.releaseSolutions!=='boolean')return json({error:'Select a paper, title and registered students.'},400);const id=crypto.randomUUID();await db.batch([db.prepare('INSERT INTO past_paper_assignments(id,owner_id,paper_id,title,solutions_released) VALUES (?,?,?,?,?)').bind(id,u.id,p.id,b.title.trim(),b.releaseSolutions?1:0),...ids.map(s=>db.prepare('INSERT INTO past_paper_members(assignment_id,student_id) VALUES (?,?)').bind(id,s))]);return json({id,message:'Paper assigned to selected students.'})}
 }
 const match=path.match(/^\/api\/past-papers\/assignments\/([a-zA-Z0-9-]+)\/(settings|paper|solutions)$/);
 if(match){const a=await db.prepare('SELECT * FROM past_paper_assignments WHERE id=?').bind(match[1]).first();if(!a)return json({error:'Assignment not found.'},404);const owner=teacher&&(u.role==='admin'||u.id===a.owner_id);const member=u.role==='student'&&!a.revoked&&await db.prepare('SELECT 1 yes FROM past_paper_members WHERE assignment_id=? AND student_id=?').bind(a.id,u.id).first();if(!owner&&!member)return json({error:'Your teacher has not assigned this paper to you.'},403);
  if(match[2]==='settings'&&m==='POST'&&owner){const ids=Array.isArray(b.studentIds)&&!b.studentIds.length?[]:await selectedStudents(db,b.studentIds);if((b.title!==undefined&&(typeof b.title!=='string'||!b.title.trim()||b.title.length>160))||!ids||typeof b.releaseSolutions!=='boolean'||typeof b.revoked!=='boolean')return json({error:'Check selected students and release options.'},400);await db.batch([db.prepare('UPDATE past_paper_assignments SET solutions_released=?,revoked=?,title=? WHERE id=?').bind(b.releaseSolutions?1:0,b.revoked?1:0,b.title?.trim()||a.title,a.id),db.prepare('DELETE FROM past_paper_members WHERE assignment_id=?').bind(a.id),...ids.map(s=>db.prepare('INSERT INTO past_paper_members(assignment_id,student_id) VALUES (?,?)').bind(a.id,s))]);return json({message:'Paper permissions saved.'})}
  if(m==='GET'&&['paper','solutions'].includes(match[2])){const p=catalog.find(p=>p.id===a.paper_id);if(match[2]==='solutions'&&!owner&&!a.solutions_released)return json({error:'Your teacher has not released solutions yet.'},403);const url=match[2]==='paper'?p?.questionUrl:p?.solutionUrl;if(!url)return json({error:'A verified mark scheme is not available for this paper yet.'},404);return new Response(null,{status:302,headers:{Location:url,'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}})}
 }
 return json({error:'Past paper action not permitted.'},403);
}
