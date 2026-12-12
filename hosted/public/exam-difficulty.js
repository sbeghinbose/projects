(()=>{
 const el=id=>document.getElementById(id);
 window.refreshExamDifficulty=()=>{
  const info=el('examDifficultyInfo'),form=el('examForm');if(!info||!form)return;
  const difficulty=form.elements.difficulty.value,bank=window.teachingQuestionBank;if(!bank){info.textContent='Loading available question counts...';return}
  const matching=bank.filter(q=>q.paper===el('examPaper').value&&q.topic===el('examTopic').value&&!q.archived&&(q.approval_state||'approved')==='approved'),eligible=matching.filter(q=>['all','balanced'].includes(difficulty)||q.difficulty===difficulty),requested=Number(form.elements.questionCount.value);
  form.elements.questionCount.max=String(Math.min(100,Math.max(1,eligible.length)));
  const counts=(window.activeSyllabus==='2029-2031'?['easy','medium','intermediate','hard','unrated']:['easy','medium','hard','unrated']).map(level=>level+': '+matching.filter(q=>q.difficulty===level).length).join(' / ');
  info.textContent=(difficulty==='easy'&&window.activeSyllabus!=='2029-2031'?'Easy uses foundational recall and single-step questions. Harder or unrated questions are excluded. ':'')+eligible.length+' approved questions available for this selection. '+counts+'.'+(requested>eligible.length?' Reduce the question count to '+eligible.length+' or choose another topic or level.':'');
  info.className='status '+(requested>eligible.length?'error':'muted');
 };
 document.addEventListener('change',e=>{if(e.target.closest('#examForm'))window.refreshExamDifficulty()});document.addEventListener('input',e=>{if(e.target===el('examForm')?.elements.questionCount)window.refreshExamDifficulty()});
})();
