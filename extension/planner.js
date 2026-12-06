(() => {
  const host=document.createElement('div');
  host.style.cssText='display:block;width:100%;min-width:0;box-sizing:border-box;';
  const root=host.attachShadow({mode:'closed'});
  root.innerHTML=`
    <style>
      section{background:#fff;color:#202c31;border:1px solid #d9dcdf;border-radius:7px;overflow:hidden;font:13px/1.4 system-ui;text-align:left;margin-bottom:8px}
      header{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding:6px 12px;border-top:3px solid #a81524}
      header select{max-width:100%;padding:4px 7px;font:inherit;border:1px solid #bac5c9;border-radius:5px}
      #status{flex:1}button{font:inherit;cursor:pointer;border:1px solid #c3cbce;border-radius:5px;background:white;color:inherit}
      #body{height:calc(min(38vh, 390px) - 42px);min-height:120px;overflow:auto;padding:0 8px}
      #body.full{height:auto!important;overflow:visible}
      #resizer{height:10px;cursor:ns-resize;display:flex;align-items:center;justify-content:center;background:#f7f8f9;border-top:1px solid #e2e6e8;user-select:none;touch-action:none}
      #resizer::before{content:'';width:44px;height:3px;border-radius:2px;background:#b4bec2;transition:background .15s}
      #resizer:hover::before,#resizer.dragging::before{background:#a81524}
      #resizer[hidden]{display:none}
      #weeks{display:grid;grid-template-columns:repeat(auto-fit,minmax(132px,1fr));gap:7px;margin:4px 0 8px}
      table{width:100%;table-layout:fixed;border-collapse:collapse;font:10px/1.1 system-ui;text-align:center}
      caption{background:#9d1823;color:white;border-radius:5px 5px 0 0;padding:3px 0;font-weight:650}
      th,td{padding:0;height:12px;border:1px solid #c6cfd0}th{background:#f5f7f7}
      .busy{background:#93d95d}.conflict{background:#df484c;color:white}
      #picked button{margin:2px 4px 2px 0}#status.warn{color:#aa1820}
      #detail{white-space:pre-line;max-height:7em;overflow:auto;padding:4px 12px;background:#f1f7f3}
      #detail:empty{display:none}.cell{display:block;width:100%;height:100%;min-height:12px;padding:0;border:0;border-radius:0;background:transparent;font:inherit}
    </style>
    <section><header><strong>Lịch xếp thử</strong><select id="name-filter" aria-label="Chọn môn học"><option value="">Tất cả môn học</option></select><select id="teacher-filter" aria-label="Chọn giảng viên" disabled><option value="">Tất cả giảng viên</option></select><span id="matches" role="status"></span><span id="status" aria-live="polite">Bấm vào dòng lớp để chọn. Bấm lại để bỏ.</span><button id="full" type="button" aria-pressed="false" title="Hiện toàn bộ tất cả các tuần">Xem hết</button><button id="toggle" aria-expanded="true">Thu gọn</button></header>
    <div id="detail" aria-live="polite"></div><div id="body"><div id="picked"></div><div id="weeks"></div></div><div id="resizer" role="separator" aria-orientation="horizontal" title="Kéo lên/xuống để đổi chiều cao · Nhấp đúp để xem hết"></div></section>`;
  const $=s=>root.querySelector(s);
  const chosen=new Map(), parseCache=new Map();
  let rows=new Map(), start=Infinity, end=-Infinity, periodCount=14, timer, signature='', rejected=[];
  const fmt=ms=>new Date(ms).toISOString().slice(0,10).split('-').reverse().join('/');
  const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/đ/g,'d').trim();
  const week=7*PTIT.day;
  function filterNames() {
    const query=$('#name-filter').value;
    const teacher=$('#teacher-filter').value;
    let matches=0;
    for(const [row,entry] of rows) {
      const match=!query || (entry.course.code===query && (!teacher || entry.course.teachers.includes(teacher)));
      row.toggleAttribute('data-ptit-filtered',!match);
      if(match) matches++;
    }
    $('#matches').textContent=query ? matches+' lớp khớp trên trang này' : '';
  }
  function updateSubjects() {
    const names=new Map();
    for(const entry of rows.values()) names.set(entry.course.code,entry.name);
    const sorted=[...names].sort((a,b)=>a[1].localeCompare(b[1],'vi') || a[0].localeCompare(b[0]));
    const options=sorted.map(([code,name])=>[code,name+' · '+code]);
    setOptions($('#name-filter'),'Tất cả môn học',options);
    updateTeachers();
  }
  function setOptions(select,allLabel,options) {
    if(select.options.length!==options.length+1 || options.some(([code,label],i)=>select.options[i+1].value!==code || select.options[i+1].text!==label)) {
      const previous=select.value;
      select.replaceChildren(new Option(allLabel,''),...options.map(([code,label])=>new Option(label,code)));
      select.value=options.some(([value])=>value===previous)?previous:'';
    }
  }
  function updateTeachers() {
    const code=$('#name-filter').value;
    const select=$('#teacher-filter'), names=new Set();
    for(const {course} of rows.values()) {
      if(course.code===code) for(const name of course.teachers) names.add(name);
    }
    const sorted=[...names].sort((a,b)=>a.localeCompare(b,'vi'));
    setOptions(select,'Tất cả giảng viên',sorted.map(name=>[name,name]));
    select.disabled=!sorted.length;
    filterNames();
  }
  function teacherNames(meetings) {
    const names=new Set();
    for(const meeting of meetings) {
      for(const part of meeting.teacher.split(/[,;/&]/)) {
        const name=part.trim().replace(/^(?:GV\b|giảng viên)\s*[:.]?\s*/iu,'').trim().replace(/\s+/g,' ').normalize('NFC');
        if(name) names.add(name);
      }
    }
    return [...names];
  }
  $('#name-filter').onchange=()=>{ $('#teacher-filter').value=''; updateTeachers(); };
  $('#teacher-filter').onchange=filterNames;
  function expand(open) {
    $('#body').hidden=!open;
    $('#resizer').hidden=!open;
    $('#toggle').textContent=open?'Thu gọn':'Mở rộng';
    $('#toggle').setAttribute('aria-expanded',String(open));
    $('#detail').hidden=!open;
  }
  $('#toggle').onclick=()=>expand($('#body').hidden);
  const heightKey='ptit-xep-lich-height';
  function saveHeight(val) {
    try { if(val) localStorage.setItem(heightKey,val); else localStorage.removeItem(heightKey); } catch {}
  }
  function setFull(on) {
    const body=$('#body'), btn=$('#full');
    body.classList.toggle('full',on);
    if(!on) body.style.height='';
    btn.textContent=on?'Mặc định':'Xem hết';
    btn.setAttribute('aria-pressed',String(on));
    if(on && body.hidden) expand(true);
    saveHeight(on?'full':'');
  }
  $('#full').onclick=()=>setFull(!$('#body').classList.contains('full'));
  (()=>{
    const body=$('#body'), resizer=$('#resizer');
    try {
      const saved=localStorage.getItem(heightKey);
      if(saved==='full') setFull(true);
      else if(saved && /^\d+$/.test(saved)) body.style.height=Math.max(120,Number(saved))+'px';
    } catch {}
    let dragging=false, startY=0, startH=0;
    resizer.addEventListener('pointerdown',e=>{
      if(e.button!==0) return;
      e.preventDefault();
      dragging=true;
      resizer.classList.add('dragging');
      resizer.setPointerCapture(e.pointerId);
      startY=e.clientY;
      startH=body.getBoundingClientRect().height;
      if(body.classList.contains('full')) {
        body.classList.remove('full');
        $('#full').textContent='Xem hết';
        $('#full').setAttribute('aria-pressed','false');
      }
      body.style.height=Math.round(startH)+'px';
    });
    resizer.addEventListener('pointermove',e=>{
      if(!dragging) return;
      const nextH=Math.max(120,Math.round(startH+(e.clientY-startY)));
      body.style.height=nextH+'px';
    });
    function stopDrag(e) {
      if(!dragging) return;
      dragging=false;
      resizer.classList.remove('dragging');
      try { resizer.releasePointerCapture(e.pointerId); } catch {}
      saveHeight(String(Math.round(body.getBoundingClientRect().height)));
    }
    resizer.addEventListener('pointerup',stopDrag);
    resizer.addEventListener('pointercancel',stopDrag);
    resizer.ondblclick=()=>setFull(!body.classList.contains('full'));
  })();
  function pick(c) {
    const result=PTIT.select(chosen,c);
    rejected=result.conflicts || [];
    const first=rejected[0];
    $('#status').textContent=result.message+(first?' · '+fmt(first.ms)+' · Tiết '+first.p:'');
    $('#status').className=first || c.incomplete?'warn':'';
    expand(true);
    draw();
  }
  function draw() {
    $('#detail').textContent='';
    const picked=$('#picked');
    picked.replaceChildren();
    for (const c of chosen.values()) {
      const button=document.createElement('button');
      button.textContent='× '+c.label; button.title='Bỏ lớp';
      button.onclick=()=>pick(c); picked.append(button);
    }
    const occupied=PTIT.index(chosen);
    const red=new Set(rejected.map(s=>s.ms+'/'+s.p));
    const fragment=document.createDocumentFragment();
    const total=Number.isFinite(start)?Math.max(20,1+(end-start)/week):20;
    for(let i=0;i<total;i++) {
      const w=start+i*week, table=document.createElement('table');
      table.createCaption().textContent='Tuần '+(i+1)+(Number.isFinite(w)?' · '+fmt(w).slice(0,5):'');
      const head=table.insertRow();
      for(const name of ['Tiết','T2','T3','T4','T5','T6','T7','CN']) {
        const th=document.createElement('th');
        if(head.cells.length && Number.isFinite(w)) {
          const ms=w+(head.cells.length-1)*PTIT.day;
          th.append(detailButton(name,ms));
        } else th.textContent=name;
        head.append(th);
      }
      const cells=occupied.get(w);
      for(let p=1;p<=periodCount;p++) {
        const row=table.insertRow(); row.insertCell().textContent=p;
        for(let d=0;d<7;d++) {
          const cell=row.insertCell(), ids=cells?.get(p+'/'+d);
          if (!ids) continue;
          const ms=w+d*PTIT.day, conflict=red.has(ms+'/'+p);
          cell.className=conflict?'conflict':'busy';
          cell.append(detailButton(conflict?'!':'',ms,p));
          cell.title=fmt(ms)+' · Tiết '+p+' · '+chosen.get(ids.values().next().value).label;
        }
      }
      fragment.append(table);
    }
    $('#weeks').replaceChildren(fragment);
    for(const [row,entry] of rows) row.toggleAttribute('data-ptit-picked',chosen.get(entry.course.code)?.id===entry.course.id);
  }
  function detailButton(text,ms,period) {
    const b=document.createElement('button'); b.type='button'; b.className='cell'; b.textContent=text;
    b.title='Xem lịch '+fmt(ms)+(period?' · Tiết '+period:'');
    b.setAttribute('aria-label',b.title);
    b.onclick=()=>{
      const lines=[];
      for(const c of chosen.values()) for(const m of c.meetings) {
        if(ms<m.firstDate || ms>m.end || (ms-m.firstDate)%week || (period && (period<m.first || period>m.last))) continue;
        lines.push([c.label,'Tiết '+m.first+(m.last===m.first?'':'–'+m.last),m.teacher,c.room?'Phòng '+c.room:'',c.campus].filter(Boolean).join(' · '));
      }
      $('#detail').textContent=[fmt(ms),...(lines.length?new Set(lines):['Chưa có môn trong ngày này.'])].join('\n');
    };
    return b;
  }
  let anchor;
  function placeCalendar() {
    if(anchor?.isConnected && host.nextElementSibling===anchor && anchor.tagName!=='TABLE') return;
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    let node;
    while((node=walker.nextNode())) {
      if(!/^dang ky mon hoc\b/.test(fold(node.nodeValue))) continue;
      anchor=node.parentElement.closest('h1,h2,h3,h4,[role="heading"]') || node.parentElement;
      if(!anchor.getClientRects().length) continue;
      while(anchor.parentElement && anchor.parentElement!==document.body) {
        const style=getComputedStyle(anchor.parentElement);
        if(!(style.display.includes('flex') && style.flexDirection.startsWith('row')) && !['inline','contents'].includes(getComputedStyle(anchor).display)) break;
        anchor=anchor.parentElement;
      }
      break;
    }
    if(!node) {anchor=document.querySelector('main table,[role="main"] table,table');}
    if(!anchor) return;
    if(host.nextElementSibling===anchor) return;
    const r=anchor.getBoundingClientRect();
    let room=0;
    if(r.top<=innerHeight && r.width>0) {
      for(let h=12;h<=Math.min(390,innerHeight*.38,r.top);h+=12) {
        const clear=[.05,.5,.95].every(f=>{
          const el=document.elementFromPoint(r.left+r.width*f,r.top-h);
          return el && (el.contains(anchor) || (!el.textContent.trim() && !el.closest('button,input,img,svg,canvas,nav,header')));
        });
        if(!clear) break;
        room=h;
      }
    }
    host.style.marginTop=room?'-'+room+'px':'0';
    anchor.before(host);
  }
  const rowStyle=document.createElement('style');
  rowStyle.textContent='[data-ptit-filtered]{display:none!important}[data-ptit-preview] > td,[data-ptit-preview] > [role="gridcell"]{cursor:pointer;pointer-events:auto}[data-ptit-picked] > td,[data-ptit-picked] > [role="gridcell"]{box-shadow:inset 0 -2px #38924d}';
  function refresh() {
    // Read the portal's rendered timetable text before applying our filter again.
    for(const row of rows.keys()) row.removeAttribute('data-ptit-filtered');
    if(!/^\/course-registration\/?$/.test(location.pathname)) {
      host.remove();rowStyle.remove();chosen.clear();parseCache.clear();
      for(const row of rows.keys()){row.removeAttribute('data-ptit-preview');row.removeAttribute('data-ptit-picked');}
      rows.clear();start=Infinity;end=-Infinity;periodCount=14;signature='';rejected=[];
      updateSubjects();
      $('#status').textContent='Bấm vào dòng lớp để chọn. Bấm lại để bỏ.'; $('#status').className=''; expand(true); return;
    }
    placeCalendar();
    if(!rowStyle.isConnected) document.head.append(rowStyle);
    const next=new Map();
    for(const table of document.querySelectorAll('table,[role="grid"],[role="table"]')) {
      let cols;
      for(const row of table.querySelectorAll('tr,[role="row"]')) {
        const cells=[...row.querySelectorAll(':scope > th,:scope > td,:scope > [role="columnheader"],:scope > [role="gridcell"],:scope > [role="cell"]')];
        const values=cells.map(c=>c.innerText.trim());
        if(!cols) {
          const names=values.map(fold);
          const col=name=>names.findIndex(n=>n===name || n.startsWith(name+' ') || n.startsWith(name+'\n'));
          const positions=['ma mh','ten mon hoc','nhom','to','lop','thoi khoa bieu','chon','phong','co so'].map(col);
          if([0,1,2,5,6].every(i=>positions[i]>=0)) cols=positions;
          continue;
        }
        const [code,name,group,team,cls,schedule,,room,campus]=cols.map(i=>values[i] || '');
        if (!code || !name || !group) continue;
        const id=JSON.stringify([code,group,team,cls,schedule]);
        let course=parseCache.get(id);
        if (!course) {
          const label=[code,name,'N'+group,team && team!=='-'?'Tổ '+team:'',cls].filter(Boolean).join(' · ');
          course={code,id,label,room,campus,...PTIT.parse(schedule)};
          course.teachers=teacherNames(course.meetings);
          parseCache.set(id,course);
          for(const [ms,p] of course.slots) {
            const w=PTIT.monday(ms); start=Math.min(start,w); end=Math.max(end,w); periodCount=Math.max(periodCount,p);
          }
        }
        next.set(row,{course,name,selectCell:cells[cols[6]]});
        row.setAttribute('data-ptit-preview','');
        row.toggleAttribute('data-ptit-picked',chosen.get(code)?.id===id);
      }
    }
    for(const row of rows.keys()) if(!next.has(row)){row.removeAttribute('data-ptit-preview');row.removeAttribute('data-ptit-picked');}
    rows=next;
    updateSubjects();
    const range=[start,end,periodCount].join('/');
    if (range!==signature){signature=range;draw();}
  }
  document.addEventListener('click',event=>{
    const target=event.target;
    if (!(target instanceof Element) || event.button!==0 || event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
    const entry=rows.get(target.closest('[data-ptit-preview]'));
    if(!entry || entry.selectCell.contains(target) || target.closest('button,input,select,textarea,label,[role="button"]')) return;
    event.preventDefault(); event.stopImmediatePropagation(); pick(entry.course);
  },true);
  new MutationObserver(()=>{if(!timer) timer=setTimeout(()=>{timer=0;refresh();},120);})
    .observe(document.body,{childList:true,subtree:true,characterData:true});
  window.addEventListener('resize',()=>{
    if(host.isConnected && anchor) {
      host.remove(); placeCalendar();
    }
  });
  window.addEventListener('popstate',refresh); refresh();
})();
