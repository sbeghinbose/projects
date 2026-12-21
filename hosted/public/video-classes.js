(() => {
 const get = id => document.getElementById(id);
 const form = get('classForm'), message = get('message');
 let staff = false, groups = [], classes = [], editing = null;

 async function api(path, body) {
  const response = await fetch(path,body ? {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)} : {});
  const data = await response.json();
  if (!response.ok) throw Error(data.error || 'Unable to load video classes.');
  return data;
 }

 const dateInput = iso => {
  const date = new Date(iso);
  return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
 };
 const action = fn => async () => {
  try { await fn(); } catch (error) { message.textContent = error.message; }
 };

 function reset() {
  editing = null;
  form.reset();
  get('meeting').required = true;
  get('meeting').placeholder = 'https://meet.google.com/…';
  get('cancelEdit').hidden = true;
  get('save').textContent = 'Schedule class';
  get('recipients').setStudentIds([]);
 }

 function edit(lesson) {
  editing = lesson.id;
  get('title').value = lesson.title;
  get('starts').value = dateInput(lesson.starts_at);
  get('ends').value = dateInput(lesson.ends_at);
  get('meeting').value = '';
  get('meeting').required = false;
  get('meeting').placeholder = 'Leave blank to keep current link';
  get('recipients').setStudentIds(lesson.studentIds);
  get('cancelEdit').hidden = false;
  get('save').textContent = 'Save changes';
  get('staffPanel').scrollIntoView();
 }

 function render() {
  const list = get('classes');
  list.replaceChildren();
  if (!classes.length) list.textContent = staff ? 'No video classes scheduled yet.' : 'Your teachers have not scheduled a video class for you.';
  for (const lesson of classes) {
   const item = document.createElement('article'), title = document.createElement('h3'), detail = document.createElement('p'), actions = document.createElement('div');
   item.className = 'item'; actions.className = 'actions';
   const now = Date.now(), starts = Date.parse(lesson.starts_at), ends = Date.parse(lesson.ends_at);
   title.textContent = lesson.title;
   detail.textContent = new Date(starts).toLocaleString()+' – '+new Date(ends).toLocaleString()+' · '+lesson.teacher+
     (staff ? ' · '+lesson.studentIds.length+' selected student(s)' : '')+
     (lesson.cancelled ? ' · Cancelled' : now>=ends ? ' · Ended' : now<starts ? ' · Upcoming' : ' · In progress');
   if (!lesson.cancelled && (staff || (now>=starts && now<ends))) {
    const link = document.createElement('a');
    link.className = 'button'; link.href = '/api/video-classes/'+lesson.id+'/join?portal='+(staff ? get('dashboard').dataset.role : 'student');
    link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = staff ? 'Open meeting as host' : 'Join class';
    actions.append(link);
   }
   if (staff) {
    const settings = document.createElement('button'), cancel = document.createElement('button');
    settings.textContent = 'Edit class and students'; settings.className = 'secondary'; settings.onclick = () => edit(lesson);
    cancel.textContent = lesson.cancelled ? 'Restore class' : 'Cancel class'; cancel.className = 'secondary';
    cancel.onclick = action(async () => {
     const result = await api('/api/video-classes/'+lesson.id,{cancelled:!lesson.cancelled});
     message.textContent = result.message;
     await load();
    });
    actions.append(settings,cancel);
   }
   item.append(title,detail,actions); list.append(item);
  }
 }

 async function load() { classes = await api('/api/video-classes'); render(); }
 get('refresh').onclick = action(load);
 get('cancelEdit').onclick = reset;
 get('selectGroup').onclick = () => {
  const group = groups.find(group=>String(group.id)===get('group').value);
  if (group) get('recipients').setStudentIds(group.students);
 };
 form.onsubmit = event => {
  event.preventDefault();
  const save = get('save');
  if (save.disabled) return;
  save.disabled = true;
  action(async () => {
   try {
    const result = await api('/api/video-classes'+(editing ? '/'+editing : ''),{
     title:get('title').value, meetingUrl:get('meeting').value.trim(),
     startsAt:new Date(get('starts').value).toISOString(), endsAt:new Date(get('ends').value).toISOString(),
     studentIds:get('recipients').getStudentIds()
    });
    message.textContent = result.message;
    reset();
    await load();
   } finally { save.disabled = false; }
  })();
 };
 action(async () => {
  const user = await api('/api/me');
  staff = ['staff','admin'].includes(user.role);
  const dashboard = get('dashboard');
  dashboard.dataset.role = user.role;
  dashboard.href = user.role === 'admin' ? '/admin.html' : staff ? '/staff-syllabuses.html' : '/student.html';
  if (staff) {
   const [students,classGroups] = await Promise.all([api('/api/teaching/students'),api('/api/teaching/groups')]);
   groups = classGroups;
   window.studentPicker('recipients',students);
   for (const group of groups) get('group').add(new Option(group.name,group.id));
   get('staffPanel').hidden = false;
   get('listTitle').textContent = 'Manage video classes';
  }
  await load();
  setInterval(render,15000);
 })();
})();
