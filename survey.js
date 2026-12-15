function surveyCard(p) {
  const e=evidence[p.id] || {}, lines=[];
  const warn=e.issue || (e.review ? (e.variants[1]==='А+' ? 'А+ предварительно. При глубине от 30 м матрица даёт В+.' : 'А+ получен только при условном ИГ 1. При любой положительной глубине сценарий меняется.') : '') || (p.variable ? 'Сценарий зависит от неизвестной '+(p.kind==='карьер'?'глубины.':'высоты.') : '');
  if(e.review){
    lines.push(e.review);
    lines.push('Снимок Esri World Imagery, дата съёмки неизвестна. Фактическая глубина не подтверждена.');
  }
  if(e.water)lines.push('По снимку в карточке № 899 чаша затоплена. Л повышен до 3. Глубины соседних выработок не перенесены.');
  if(e.small)lines.push('Малый контур отмечен в реестре для проверки по снимку.');
  if(e.lic)lines.push('Лицензия в исходной записи — '+e.lic+'. Актуальность требует сверки.');
  if(e.fid)lines.push('Карьеры области, слой «карьеры_точки», запись № '+e.fid+'.');
  if(e.variants) {
    const [a,b,c]=e.variants;
    lines.push(p.variable?'Без значения (условно ИГ 1) — '+a+'. При значении больше 0 и меньше 30 м — '+b+'. От 30 м (ИГ 3, Л 3) — '+c+'.':'При проверке всех трёх уровней ИГ сценарий сохраняется ('+a+').');
  }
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
  return (warn?'<div class="sec amb">'+esc(warn)+'</div>':'')+(lines.length?'<details><summary>Данные для выбора сценария</summary>'+lines.map(t=>'<p>'+esc(t)+'</p>').join('')+'</details>':'');
}
for(const {properties:p} of DATA.objects.features){
  const e=evidence[p.id];
  if(e?.update)Object.assign(p,e.update);
  p.variable=new Set(e?.variants).size>1;
}
function surveyFilter(){
  const label=document.createElement('label');
  label.innerHTML='<span>Влияние недостающих данных</span><select id="sensitivity" style="display:block;width:100%;font:inherit;padding:5px"><option value="">Все объекты</option><option value="housing">А+ без подтверждённой глубины (22)</option><option value="variable">Сценарий меняется</option><option value="fixed">Сценарий сохраняется при смене ИГ</option><option value="known">Глубина или высота указана</option><option value="review">Требуется проверка объекта</option></select>';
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
