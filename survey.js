  const rules = [
    [[1,2],[1],[3],[1,2],[3]], [[2,3],[2,3],[3],[2,3],[3]],
    [[2,3,4],[2,3],[2,3],[3],[2]], [[3,4],[2,3],[2],[1,2],[1,2]],
    [[4],[3],[2,3],[3],[2,3]], [[4],[3],[1,2],[1],[1]],
    [[5],[1,2],[1],[1],[1]], [[5],[3],[1],[1],[1]]
  ];
function evaluateProfile(v, landfill=false){
  const scores=rules.map((row,j)=>landfill && j<2 ? Infinity : row.reduce((sum,allowed,i)=>sum+Math.min(...allowed.map(x=>Math.abs(x-v[i]))),0));
  const row=scores.indexOf(Math.min(...scores));
  return {row:row+1,scenario:['А+','Б+','В+','Г+','Д+','Д−','Д−','Д−'][row],score:scores[row]};
}
function profiles(p){
  if(!p.missing)return [p.criteria];
  const [position,,transport,landscape,investment]=p.criteria;
  return [1,2,3].map(ig=>[position,ig,transport,ig===3?3:landscape,investment]);
}
function alternatives(p){
  if(!p.outcomes)return '';
  const titles=['ИГ 1 · условный расчёт','ИГ 2 · больше 0 и меньше 30 м','ИГ 3 · от 30 м, Л 3'];
  return '<div class="sec"><b>'+(p.variable?'Варианты по матрице':'Сценарий сохраняется при всех ИГ')+'</b>'+
    p.outcomes.map((r,i)=>'<p>'+titles[i]+'<br><strong style="color:'+SC[r.scenario][1]+'">'+r.scenario+'</strong> · '+esc(SC[r.scenario][0])+'<br><small>Строка '+r.row+' · '+(r.score?'ближайшее сочетание':'точное совпадение')+'</small></p>').join('')+'</div>';
}
function surveyCard(p) {
  const e=evidence[p.id] || {}, lines=[];
  const warn=e.issue || (e.review ? (e.variants[1]==='А+' ? 'При глубине менее 30 м возможен А+. При глубине от 30 м матрица даёт В+.' : 'А+ получен только при условном ИГ 1. При любой положительной глубине сценарий меняется.') : '') || (p.variable ? 'Сценарий зависит от неизвестной '+(p.kind==='карьер'?'глубины.':'высоты.') : '');
  if(e.review){
    lines.push(e.review);
    lines.push('Снимок Esri World Imagery, дата съёмки неизвестна. Фактическая глубина не подтверждена.');
  }
  if(e.water)lines.push('По снимку в карточке № 899 чаша затоплена. Л повышен до 3. Глубины соседних выработок не перенесены.');
  if(e.small)lines.push('Малый контур отмечен в реестре для проверки по снимку.');
  if(e.lic)lines.push('Лицензия в исходной записи — '+e.lic+'. Актуальность требует сверки.');
  if(e.fid)lines.push('Карьеры области, слой «карьеры_точки», запись № '+e.fid+'.');
  if(e.prior)lines.push('В точечной карточке Широкореченского полигона указано предварительное превышение 28 м. Контуры оценок различаются. Требуется обмер.');
  if(e.dem) {
    const [v,bg,n]=e.dem;
    const pit=p.kind==='карьер';
    lines.push('Рельеф по модели Terrarium, уровень 12. '+(v>0?(pit?'Понижение':'Превышение')+' относительно местного уклона ≈ '+v.toLocaleString('ru')+' м.':'Выраженный перепад в ожидаемом направлении не выявлен.')+' Фоновое отклонение ≈ '+bg.toLocaleString('ru')+' м.'+(v<=bg?' Сигнал не превышает фон.':''));
    lines.push('Оценка по '+n+' ячейкам внутри контура, 90-й процентиль относительно плоскости по внешнему кольцу в 2–6 ячеек. На результат влияют лес, вода и застройка. В расчёт ИГ эта оценка не входит.');
  }
  if(e.overlap) {
    const names={protected:'ООПТ',water:'Водоёмы',housing:'Жилая территория',industry:'Промышленные и деловые территории'};
    lines.push('Пересечения по слоям OSM. '+Object.entries(e.overlap).map(([k,x])=>names[k]+' — '+(x<0?'точка внутри':x.toLocaleString('ru')+' % площади')).join('. ')+'. Требуется сверка границ и режима использования.');
  }
  return (warn?'<div class="sec amb">'+esc(warn)+'</div>':'')+(p.variable?alternatives(p):'')+(lines.length?'<details><summary>Данные для выбора сценария</summary>'+lines.map(t=>'<p>'+esc(t)+'</p>').join('')+'</details>':'');
}
for(const {properties:p} of DATA.objects.features){
  const e=evidence[p.id];
  if(e?.update)Object.assign(p,e.update);
  if(p.missing && !e?.issue){
    p.outcomes=profiles(p).map(v=>evaluateProfile(v,p.kind==='свалка'));
    p.variable=new Set(p.outcomes.map(r=>r.scenario)).size>1;
    p.scenario=p.variable?'±':p.outcomes[0].scenario;
    p.row=new Set(p.outcomes.map(r=>r.row)).size===1?p.outcomes[0].row:null;
    p.exact=p.outcomes.every(r=>!r.score);
  }
}
function surveyFilter(){
  const label=document.createElement('label');
  label.innerHTML='<span>Влияние недостающих данных</span><select id="sensitivity" style="display:block;width:100%;font:inherit;padding:5px"><option value="">Все объекты</option><option value="housing">А+ при условном ИГ 1 (22)</option><option value="variable">Сценарий неоднозначен</option><option value="fixed">Сценарий сохраняется при смене ИГ</option><option value="known">Глубина или высота указана</option><option value="review">Требуется проверка объекта</option></select>';
  document.querySelector('[data-filter="scenario"]').after(label);
  const input=$('sensitivity');
  input.onchange=()=>draw();
  $('reset').addEventListener('click',()=>{input.value='';draw()});
  function syncSurvey(){label.hidden=$('color').value==='groups'}
  $('color').addEventListener('change',syncSurvey);
  syncSurvey();
}
function matchesSurvey(p){
  const mode=$('sensitivity')?.value;
  return !mode || $('color').value==='groups' || (mode==='housing' && !!evidence[p.id]?.review) || mode===(p.scenario==='?'?'review':!p.missing?'known':p.variable?'variable':'fixed');
}
