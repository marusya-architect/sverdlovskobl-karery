(()=>{
const positions=['Центральное или срединное положение в структуре населённого пункта','Срединное или примыкающее к застроенной территории','Срединное, примыкающее или периферийное, но функционально связанное с застройкой','Периферийное в пределах населённого пункта или в зоне его устойчивого влияния','Обособленное при слабой связи с застроенной территорией','Обособленное при слабой связи с застроенной территорией','Изолированное вне устойчивых связей с населённым пунктом','Изолированное вне устойчивых связей с населённым пунктом'];
const baseMatrix=matrix;
matrix=()=>{baseMatrix();const host=$('matrix');host.querySelector('table').outerHTML='<table><thead><tr>'+['Положение в системе расселения','ИГ','Т','Л','И','Напр.','Тип','Объектов'].map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+mx.map((r,i)=>'<tr class="'+(selected===i+1?'active':'')+'"><td>'+positions[i]+'</td>'+r.slice(1,5).map(v=>'<td>'+v+'</td>').join('')+'<td>'+(r[5].endsWith('−')?'−':'+')+'</td><td><span class="sct" style="background:'+SC[r[5]][1]+'">'+r[5][0]+'</span></td><td>'+features.filter(f=>f.properties.row===i+1).length+'</td></tr>').join('')+'</tbody></table>';
const totals=[['±','Сценарий неоднозначен'],['?','Требуется проверка объекта'],['same','Один сценарий в разных строках']];
const body=host.querySelector('tbody');
for(const [code,name] of totals){
 const n=features.filter(({properties:p})=>code==='same'?p.outcomes&&!p.variable&&!p.row:p.scenario===code).length;
 if(n)body.insertAdjacentHTML('beforeend','<tr><td colspan="7">'+name+'</td><td>'+n+'</td></tr>');
}
const key=document.createElement('div');key.className='nt';key.innerHTML='<div class="scenario-key">'+Object.entries(SC).map(([k,v])=>'<div><span class="sct" style="background:'+v[1]+'">'+k+'</span><span>'+v[0]+'</span></div>').join('')+'</div><p><b>Направление:</b> «+» — градостроительное использование; «−» — неградостроительное: биологическая рекультивация, лесонасаждение, консервация.</p><p><b>Уровни:</b> 1 — низкий, 2 — средний, 3 — высокий. ИГ — инженерно-геологическая сложность; Т — транспортная доступность; Л — ландшафтная выразительность; И — инвестиционная привлекательность.</p><p>При неизвестной глубине или высоте проверяются ИГ 1, 2 и 3. От 30 м также принимается Л 3. Если варианты различаются, объект учитывается отдельно (±). Сценарии предварительные.</p>';host.querySelector('table').after(key);
};matrix();
})();
