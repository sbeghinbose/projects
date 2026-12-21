export async function questionHistory(db, user, studentIds) {
 const sql = `
  SELECT DISTINCT a.student_id, CAST(json_extract(q.value,'$.id') AS INTEGER) question_id
  FROM learning_attempts a JOIN json_each(a.snapshot_json) q
  LEFT JOIN exams e ON e.id=a.exam_id
  LEFT JOIN revision_assignments r ON r.id=a.assignment_id
  WHERE a.student_id IN (SELECT value FROM json_each(?))
    AND ((?=1 AND (e.id IS NOT NULL OR r.id IS NOT NULL)) OR e.owner_id=? OR r.owner_id=?)
  UNION
  SELECT DISTINCT m.student_id, CAST(q.value AS INTEGER)
  FROM exam_students m JOIN exams e ON e.id=m.exam_id JOIN json_each(e.assigned_questions_json) q
  WHERE m.student_id IN (SELECT value FROM json_each(?))
    AND m.revoked=0 AND e.cancelled=0 AND (?=1 OR e.owner_id=?)`;
 const ids = JSON.stringify(studentIds);
 const admin = Number(user.role==='admin');
 const {results} = await db.prepare(sql).bind(ids,admin,user.id,user.id,ids,admin,user.id).all();
 const seen = new Map();
 for (const row of results) {
  if (!row.question_id) continue;
  if (!seen.has(row.question_id)) seen.set(row.question_id,new Set());
  seen.get(row.question_id).add(row.student_id);
 }
 return seen;
}
