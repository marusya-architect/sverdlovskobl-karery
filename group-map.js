const groupMap = (() => {
  const register = new Map(features.map(f => [f.properties.id, f]));
  const byMember = new Map();
  const layers = L.layerGroup();
  const indexed = new Map();
  const number = n => n.toLocaleString('ru');
  const ids = g => [...g.pits, ...g.edges.map(e => e.id)];
  const props = id => register.get(id).properties;
  const label = id => {
    const p = props(id);
    return (p.name === 'Без названия' ? p.kind : p.name) + ' · ' + id;
  };
  for (const group of territoryGroups) {
    indexed.set(group.id, group);
    for (const id of ids(group)) byMember.set(id, group);
  }

  // The same allowed criterion levels and row order used by build_data.py.
  function assess(group) {
    const members = ids(group).map(props);
    let states=[[0,0,3,3,3]];
    for(const p of members){
      const unique=new Map();
      for(const prev of states)for(const v of profiles(p)){
        const next=v.map((x,i)=>i<2?Math.max(x,prev[i]):Math.min(x,prev[i]));
        unique.set(next.join(','),next);
      }
      states=[...unique.values()];
    }
    const options=states.map(v=>evaluateProfile(v));
    const codes=[...new Set(options.map(r=>r.scenario))];
    const profile=states[0],row=options[0].row-1,scenario=codes[0];
    const summary=states.map((v,i)=>v.join(' / ')+' — '+options[i].scenario+' · строка '+options[i].row+' ('+(options[i].score?'ближайшая':'точная')+')').join('<br>');
    if(codes.length>1 || members.some(p=>p.variable||p.scenario==='?')){
      return {members,summary,pending:true,whole:false,plan:codes.length>1?'Варианты для группы · '+codes.join(' / '):scenario+' · '+SC[scenario][0]+' (предварительно)',decision:'До уточнения данных нельзя определить, подходит ли единый сценарий всей группе. Варианты расчёта приведены в матрице.'};
    }
    const types = [...new Set(members.map(p => p.scenario))];
    const conflict = types.includes('Г+') && types.includes('А+');
    let decision;
    if (conflict) decision = 'Новый общий сценарий — поэтапное восстановление с функциональным разделением. Промышленное и жилое использование требуют раздельных площадок и проверки санитарных разрывов.';
    else if (types.length === 1 && types[0] === scenario) decision = 'Единый сценарий для всей группы предварительно согласуется с матрицей. Возможность его реализации зависит от проверок ниже.';
    else if (types.includes('Д−')) decision = 'Частичное освоение. На участках Д− приоритетны восстановление и консервация. На остальных следует отдельно проверить предлагаемые функции.';
    else if (types.includes('Г+') && types.length>1) decision = 'Частичное освоение с разделением функций. Для соседства промышленной площадки с другими зонами требуется проверка воздействия и защитных расстояний.';
    else decision = 'Поэтапное освоение по участкам. Различия между индивидуальными строками и групповой оценкой требуют проверки совместимости функций и доступа.';
    const whole = types.length === 1 && types[0] === scenario;
    const plan = whole ? scenario+' · '+SC[scenario][0] : conflict ? 'Поэтапное восстановление с разделением жилых и промышленных площадок' : 'Поэтапное восстановление с разными функциями участков';
    return {members,profile,row,scenario,decision,whole,plan,summary};
  }
  function card(g) {
    const a = assess(g);
    const counts = new Map();
    for (const p of a.members) counts.set(p.scenario,(counts.get(p.scenario)||0)+1);
    const deep = a.members.filter(p=>p.depth>=30).length;
    const missing = a.members.filter(p=>p.missing).length;
    const wet = a.members.filter(p=>/затоп/i.test(p.landscape)).length;
    const remote = a.members.filter(p=>p.criteria[2]===1).length;
    const checks = [
      ['Устойчивость склонов', deep ? 'Высота или глубина от 30 м у '+deep+' объектов. Требуются инженерные изыскания.' : 'Устойчивость склонов необходимо подтвердить инженерными изысканиями.'],
      ['Почвы и воды', wet ? 'Затопление отмечено у '+wet+' объектов. Требуется оценка состояния вод и загрязнения.' : 'Требуется обследование почв и вод на загрязнение.'],
      ['Безопасный доступ', remote ? 'Низкая расчётная доступность у '+remote+' объектов. Проверить подъезд и эвакуацию.' : 'Проверить фактический подъезд и возможность эвакуации.'],
      ['Правовой режим', 'Сверить границы участков, права, разрешённое использование и действующие ограничения.']
    ];
    if (counts.has('Г+') && counts.has('А+')) checks.push(['Совместимость функций', 'В группе предложены жилой и промышленный сценарии. Необходимо проверить взаимное воздействие и возможность пространственного разделения.']);
    const uncertain=a.members.filter(p=>p.variable||p.scenario==='?').length;
    const documented = g.edges.filter(e=>e.confirmed).length;
    const geometric = g.edges.filter(e=>!e.confirmed && e.dumpVolume>0 && e.pitVolume>0).length;
    const proximity = g.edges.length-documented-geometric;
    const evidence = [documented ? 'По исходным карточкам — '+documented : '', geometric ? 'Близость и оценка объёмов — '+geometric : '', proximity ? 'Близость без сравнения объёмов — '+proximity : ''].filter(Boolean).join('. ');
    const vol = n => n == null ? 'нет данных' : number(n)+' м³';
    const dumpSum = g.edges.reduce((sum,e)=>sum+(e.dumpVolume || 0),0);
    const pitEstimates = g.pits.map(id=>props(id)).map(p=>p.area>0 && p.depth>0 ? Math.round(p.area*10000*p.depth/2) : null);
    const complete = pitEstimates.every(n=>n!=null) && g.edges.every(e=>e.dumpVolume!=null);
    const pitSum = pitEstimates.reduce((sum,n)=>sum+(n||0),0);
    const balance = complete ? 'Суммарно: отвалы '+vol(dumpSum)+', выемки '+vol(pitSum)+'. '+
      (dumpSum>pitSum?'Объём отвалов превышает оценку выемок. Привязка требует пересмотра.':'По порядку объёмов явного превышения над выемками нет.') :
      'Для полного сопоставления объёмов группы не хватает размеров.';
    const links = g.edges.map(e => {
      const comparable = e.dumpVolume>0 && e.pitVolume>0;
      const basis = e.confirmed ? 'Подтверждена исходными карточками № 899 и № 202 для месторождения.' : comparable ? 'Расчётная гипотеза · близость и геометрическая оценка объёмов.' : 'Расчётная гипотеза · близость. Для сравнения объёмов не хватает размеров.';
      const warnings = [];
      if (!e.confirmed) warnings.push('Производственная связь документально не подтверждена.');
      if (e.closeAlternative && !e.confirmed) warnings.push('Есть сопоставимый кандидат. Выбор неоднозначен.');
      if (comparable && e.dumpVolume>e.pitVolume) warnings.push('Оценка объёма отвала превышает оценку выемки. Требуется проверка размеров и источника пород.');
      if (e.prior && !e.confirmed) warnings.push('В исходной записи совпадает наименование карьера. Само совпадение не подтверждает связь.');
      return '<li><strong>'+esc(label(e.id))+'</strong> → '+esc(label(e.target))+'<br><b>'+basis+'</b><br>Расстояние между геометриями '+number(e.dist)+' м. Отвал '+vol(e.dumpVolume)+', выемка '+vol(e.pitVolume)+'.'+(warnings.length?'<p>'+warnings.join(' ')+'</p>':'')+'</li>';
    }).join('');
    return '<article class="pop group-card"><div class="object-id">ГРУППА · '+esc(g.id)+'</div><h3>'+esc(g.title)+'</h3>'+
      '<div class="sec"><b>Общий сценарий</b>'+esc(a.plan)+'</div>'+
      '<div class="sec"><b>Предварительный вывод</b><strong>'+(a.pending?'Требуется уточнение.':a.whole?'Возможен единый сценарий для всей группы.':'Освоение по отдельным участкам.')+'</strong><p>'+esc(a.decision)+'</p>'+
      '<small>Допустимость освоения требует подтверждения.'+(uncertain?' Участков с неопределённым сценарием — '+uncertain+'. Вывод зависит от уточнения данных.':'')+'</small></div>'+
      '<details><summary>Матрица и сценарии участков</summary><p>П / ИГ / Т / Л / И</p><p>'+a.summary+'</p><p>Для всей группы взяты наиболее удалённое положение, максимальная инженерная сложность и минимальные Т, Л, И. Это проектное правило объединения.</p>'+
      '<p>'+[...counts].map(([k,n])=>esc(k)+' · '+SC[k][0]+' ('+n+')').join('<br>')+'</p><ul>'+a.members.map(p=>'<li>'+esc(label(p.id))+' — '+esc(p.variable?[...new Set(p.outcomes.map(r=>r.scenario))].join(' / '):p.scenario)+'</li>').join('')+'</ul></details>'+
      '<details><summary>Стоп-факторы группы</summary><p><b>Подтверждённые ограничения</b><br>В используемых данных нет документально подтверждённых стоп-факторов. Это не означает отсутствия ограничений.</p>'+
      '<p><b>Требует проверки</b></p><ul>'+checks.map(([n,t])=>'<li><strong>'+n+'</strong>. '+t+'</li>').join('')+'</ul>'+
      '<p><b>Нет данных</b><br>Не представлены заключения об устойчивости, результаты анализов загрязнения, подтверждение безопасного доступа и правовой допустимости.'+(missing?' Без глубины или высоты — '+missing+' объектов.':'')+'</p><p>До завершения проверок допустимость освоения не установлена. Показатели глубины, затопления и доступности служат основаниями для проверки и сами по себе не доказывают запрет.</p></details>'+
      '<details><summary>Основания и обоснованность связей</summary><p>'+evidence+'.</p><p>Расчётные связи являются гипотезами. Сопоставление условных объёмов не доказывает происхождение отвала.</p><p>'+balance+'</p><ul>'+links+'</ul><p>Расстояние измерено между контурами или реестровыми точками. В пределах 2 км от расстояния до ближайшего кандидата учитываются превышение объёма отвала над выемкой и совпадение названия в исходной записи. Сопоставимый кандидат отмечен при разнице оценок менее 200 м.</p>'+
      '<p>Оценка объёма = ½ площади основания × глубина или высота. Это условная геометрическая оценка. Для баланса вскрыши нужны доля вскрышных пород и коэффициент разрыхления. При отсутствии размеров объёмы не сравниваются.</p></details></article>';
  }
  const legend = document.createElement('div');
  legend.className='group-key';
  legend.textContent='Связанные территории · один цвет на группу. Пунктир — предполагаемая связь.';
  $('legend').after(legend);
  legend.hidden=true;
  const method = $('color');
  let groupPopup;
  function showCard(group, location) {
    groupPopup = L.popup().setLatLng(location).setContent(card(group)).openOn(map);
  }
  function drawLayers() {
    map.createPane('group-view');map.getPane('group-view').style.zIndex=610;
    for(const [i,g] of territoryGroups.entries()){
      const color='hsl('+Math.round((i*137.508)%360)+' 58% 38%)';
      const shapes=L.featureGroup().addTo(layers);
      for(const id of ids(g)){
        const f=register.get(id);
        if(f.geometry.type.includes('Polygon'))L.geoJSON(f,{pane:'group-view',style:{color,weight:2,fillOpacity:.2}}).addTo(shapes);
        const symbol=L.marker(f.properties.center,{pane:'group-view',title:'Карточка группы · '+label(id),icon:L.divIcon({className:'group-marker',html:'<i style="background:'+color+'"></i>',iconSize:[16,16],iconAnchor:[8,8]})}).addTo(shapes);
        symbol.bindTooltip(esc(label(id)));
      }
      for(const e of g.edges)L.polyline([props(e.id).center,props(e.target).center],{pane:'group-view',color,weight:3,dashArray:e.confirmed?undefined:'5 4'}).addTo(shapes);
      if(g.pits.length>1)for(const p of g.pits.slice(1))L.polyline([props(g.id).center,props(p).center],{pane:'group-view',color,weight:2}).addTo(shapes);
      shapes.on('click',e=>showCard(g,e.latlng));
    }
  }
  function syncMode() {
    const on = method.value === 'groups';
    legend.hidden = !on;
    $('legend').hidden = on;
    if (groupPopup) map.closePopup(groupPopup);
    if (on) {
      map.closePopup();
      if (!layers.getLayers().length) drawLayers();
      map.removeLayer(markers);
      map.removeLayer(shapes);
      layers.addTo(map);
    } else {
      map.removeLayer(layers);
      shapes.addTo(map);
      markers.addTo(map);
    }
  }
  method.addEventListener('change', syncMode);
  function open(id) {
    const group = indexed.get(id);
    if (!group) return;
    method.value = 'groups';
    method.dispatchEvent(new Event('change'));
    const bounds = L.geoJSON(ids(group).map(k => register.get(k))).getBounds();
    map.fitBounds(bounds,{padding:[32,32],maxZoom:16,animate:false});
    showCard(group, bounds.getCenter());
  }
  map.on('popupopen',({popup})=>{
    const b=popup.getElement().querySelector('[data-group-card]');
    if(b)b.onclick=()=>{map.closePopup();open(b.dataset.groupCard);};
  });
  function related(id){
    const g=byMember.get(id);
    if(!g)return '';
    return '<div class="sec"><b>Связанные территории</b>'+esc(g.title)+'<br><button class="chip" data-group-card="'+g.id+'">Показать вместе</button></div>';
  }
  return {related};
})();
