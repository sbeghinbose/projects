import {selectedStudents} from './access.js';

const json = (data, status = 200) => Response.json(data, {status, headers: {'Cache-Control':'no-store'}});
const rows = async (db, sql, ...args) => (await db.prepare(sql).bind(...args).all()).results;

function meetingUrl(value) {
 if (typeof value !== 'string' || value.length > 2048) return null;
 try {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
  if (url.hostname === 'meet.google.com' && /^\/[a-z]{3}-[a-z]{4}-[a-z]{3}\/?$/.test(url.pathname)) return url;
  if ((url.hostname === 'zoom.us' || url.hostname.endsWith('.zoom.us')) && /^\/(?:j|my)\/[a-zA-Z0-9._-]+\/?$/.test(url.pathname)) return url;
 } catch {}
 return null;
}

export async function videoClasses(request, env, user, body) {
 const path = new URL(request.url).pathname;
 if (!path.startsWith('/api/video-classes')) return null;
 if (!user) return json({error:'Please sign in.'},401);
 const db = env.DB;
 const staff = ['staff','admin'].includes(user.role);
 const admin = user.role === 'admin' ? 1 : 0;

 if (path === '/api/video-classes' && request.method === 'GET') {
  const columns = 'c.id,c.title,c.starts_at,c.ends_at,c.cancelled,u.username teacher';
  const classes = staff
   ? await rows(db, `SELECT ${columns} FROM video_classes c JOIN users u ON u.id=c.owner_id WHERE (?=1 OR c.owner_id=?) ORDER BY c.starts_at DESC`,admin,user.id)
   : await rows(db, `SELECT ${columns} FROM video_classes c JOIN users u ON u.id=c.owner_id JOIN video_class_members m ON m.class_id=c.id WHERE m.student_id=? AND c.cancelled=0 ORDER BY c.starts_at DESC`,user.id);
  if (staff) for (const lesson of classes) lesson.studentIds = (await rows(db,'SELECT student_id FROM video_class_members WHERE class_id=?',lesson.id)).map(row=>row.student_id);
  return json(classes);
 }

 const match = path.match(/^\/api\/video-classes\/([a-f0-9-]+)(\/join)?$/);
 const lesson = match ? await db.prepare('SELECT * FROM video_classes WHERE id=?').bind(match[1]).first() : null;
 if (match && !lesson) return json({error:'Class not found.'},404);
 const owner = staff && lesson && (admin || lesson.owner_id === user.id);

 if (match?.[2] && request.method === 'GET') {
  if (!owner) {
   if (staff || lesson.cancelled || !await db.prepare('SELECT 1 allowed FROM video_class_members WHERE class_id=? AND student_id=?').bind(lesson.id,user.id).first()) return json({error:'This class is not available to your account.'},403);
   const now = Date.now();
   if (now < Date.parse(lesson.starts_at) || now >= Date.parse(lesson.ends_at)) return json({error:'The class can be joined during its scheduled time.'},403);
  }
  return new Response(null,{status:302,headers:{Location:lesson.meeting_url,'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
 }

 if (request.method !== 'POST' || !staff || (match && !owner) || (!match && path !== '/api/video-classes')) return json({error:'Class action not permitted.'},403);
 if (lesson && typeof body.cancelled === 'boolean') {
  await db.prepare('UPDATE video_classes SET cancelled=? WHERE id=?').bind(Number(body.cancelled),lesson.id).run();
  return json({message:body.cancelled?'Class cancelled.':'Class restored.'});
 }
 const students = await selectedStudents(db,body.studentIds);
 const start = Date.parse(body.startsAt), end = Date.parse(body.endsAt);
 const url = body.meetingUrl ? meetingUrl(body.meetingUrl)?.href : lesson?.meeting_url;
 if (!students || !url || typeof body.title !== 'string' || !body.title.trim() || body.title.length > 160 || !Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
  return json({error:'Enter a title, a Zoom or Google Meet join link, a valid time window, and select students.'},400);
 }
 const id = lesson?.id || crypto.randomUUID();
 const fields = [body.title.trim(),url,new Date(start).toISOString(),new Date(end).toISOString()];
 const statements = lesson
  ? [db.prepare('UPDATE video_classes SET title=?,meeting_url=?,starts_at=?,ends_at=? WHERE id=?').bind(...fields,id),db.prepare('DELETE FROM video_class_members WHERE class_id=?').bind(id)]
  : [db.prepare('INSERT INTO video_classes(title,meeting_url,starts_at,ends_at,id,owner_id) VALUES (?,?,?,?,?,?)').bind(...fields,id,user.id)];
 for (let offset=0; offset<students.length; offset+=25) {
  const batch = students.slice(offset,offset+25);
  statements.push(db.prepare('INSERT INTO video_class_members(class_id,student_id) VALUES '+batch.map(()=>'(?,?)').join(',')).bind(...batch.flatMap(student=>[id,student])));
 }
 await db.batch(statements);
 return json({message:'Class saved for '+students.length+' selected student(s).'});
}
