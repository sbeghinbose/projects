(() => {
 const form = document.getElementById('examForm');
 const panel = document.getElementById('questionHistory');
 const button = document.getElementById('reviewHistory');
 const selected = new Set();
 let loadedFor = '', version = 0;
 const criteria = () => ({
  paper:form.elements.paper.value,
  topic:form.elements.topic.value,
  difficulty:form.elements.difficulty.value,
  studentIds:(document.getElementById('examStudents').getStudentIds?.() || []).sort((a,b)=>a-b)
 });
 const key = () => JSON.stringify(criteria());

 function clear() {
  selected.clear(); panel.hidden = true; loadedFor = ''; version++;
  button.disabled = false;
 }
 form.addEventListener('change', () => { if (loadedFor && loadedFor!==key()) clear(); });
 form.addEventListener('click', event => {
  if (event.target.closest('#selectExamClass,#examStudents button') && loadedFor && loadedFor!==key()) clear();
 });
 window.selectedExamQuestions = () => loadedFor===key() ? [...selected] : [];

 button.onclick = async () => {
  clear();
  const current = version;
  const request = criteria();
  loadedFor = JSON.stringify(request);
  panel.hidden = false;
  panel.textContent = 'Checking question history…';
  button.disabled = true;
  try {
   const response = await fetch('/api/teaching/exams/question-history',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request)
   });
   const data = await response.json();
   if (current!==version || loadedFor!==key()) return;
   if (!response.ok) throw Error(data.error);
   const summary = document.createElement('p'), count = document.createElement('p'), list = document.createElement('div');
   summary.textContent = data.questions.filter(q=>q.seen).length+' questions used before · '+data.questions.filter(q=>!q.seen).length+' fresh questions.';
   count.setAttribute('role','status');
   const update = () => {
    count.textContent = selected.size
     ? selected.size+' selected. Match the exam question count.'
     : 'Choose questions manually, or leave the selection empty to draw automatically.';
   };
   update();
   list.className = 'member-list';
   const draw = () => {
    list.replaceChildren();
    for (const question of [...data.questions].sort((a,b)=>a.seen-b.seen)) {
     const label = document.createElement('label'), check = document.createElement('input');
     check.type = 'checkbox';
     check.checked = selected.has(question.id);
     check.disabled = question.seen>0 && form.elements.avoidRepeats.checked;
     if (check.disabled) { selected.delete(question.id); check.checked=false; }
     check.onchange = () => {
      if (check.checked) selected.add(question.id); else selected.delete(question.id);
      update();
     };
     label.append(check,' #'+question.id+' · '+(question.seen ? 'Used for '+question.seen+' of '+data.students+' selected students' : 'Fresh for selected students')+' · '+question.question);
     list.append(label);
    }
    update();
   };
   form.elements.avoidRepeats.onchange = draw;
   panel.replaceChildren(summary,count,list);
   draw();
  } catch(error) {
   if (current===version) panel.textContent = error.message;
  } finally { if (current===version) button.disabled = false; }
 };
})();
