const PTIT = (() => {
  const day = 86400000;
  function date(text) {
    const [d,m,y] = text.split('/').map(Number);
    const year = y < 100 ? 2000 + y : y;
    const ms = Date.UTC(year, m-1, d);
    const dt = new Date(ms);
    return dt.getUTCDate() === d && dt.getUTCMonth() === m-1 ? ms : NaN;
  }
  const weekday = ms => (new Date(ms).getUTCDay()+6)%7;
  const monday = ms => ms - weekday(ms)*day;
  function parse(text) {
    const slots = [];
    const meetings = [];
    let incomplete = false;
    const parts = text.split(/(?=Thứ\s*[2-7]\b|Chủ\s*nhật\b|\bCN\s*,)/iu).map(s=>s.trim()).filter(Boolean);
    for (const part of parts) {
      const time = part.match(/^(?:Thứ\s*([2-7])|Chủ\s*nhật|CN)\s*,?\s*tiết\s*(\d+)(?:\s*(?:→|->|–|-|đến)\s*(\d+))?/iu);
      const dates = [...part.matchAll(/\b\d{1,2}\/\d{1,2}\/(?:\d{4}|\d{2})\b/g)].map(m=>date(m[0]));
      const [start, end = start] = dates;
      if (!time || !dates.length || dates.length>2 || !Number.isFinite(start) || !Number.isFinite(end) || end<start || end-start>366*day) {
        incomplete = true; continue;
      }
      const first = Number(time[2]), last = Number(time[3] ?? time[2]);
      if (first<1 || last<first || last>30) { incomplete=true; continue; }
      const offset = time[1] ? Number(time[1])-2 : 6;
      const firstDate = start + (offset-weekday(start)+7)%7*day;
      if (firstDate>end) incomplete=true;
      meetings.push({firstDate,end,first,last,teacher:part.slice(time[0].length,part.search(/\d{1,2}\//)).replace(/^[\s,;–-]+|[\s,;–-]+$/g,'')});
      for (let ms=firstDate; ms<=end; ms+=7*day)
        for (let period=first; period<=last; period++) slots.push([ms,period]);
    }
    return {slots, meetings, incomplete: incomplete || !slots.length};
  }
  function index(courses) {
    const weeks = new Map();
    for (const [id, course] of courses) for (const [ms,p] of course.slots) {
      const w=monday(ms), key=p+'/'+weekday(ms);
      if (!weeks.has(w)) weeks.set(w,new Map());
      const cells=weeks.get(w);
      if (!cells.has(key)) cells.set(key,new Set());
      cells.get(key).add(id);
    }
    return weeks;
  }
  function select(chosen, course) {
    const current=chosen.get(course.code);
    if (current?.id===course.id) {
      chosen.delete(course.code);
      return {message:'Đã bỏ '+course.label};
    }
    if (course.incomplete) return {message:'Chưa đọc đủ thời khóa biểu của '+course.label};
    const others=new Map(chosen);
    others.delete(course.code);
    const occupied=index(others), conflicts=[];
    for (const [ms,p] of course.slots) {
      const ids=occupied.get(monday(ms))?.get(p+'/'+weekday(ms));
      if (ids) conflicts.push({ms,p,other:others.get(ids.values().next().value)});
    }
    if (conflicts.length) return {message:'Chưa chọn '+course.label+' vì trùng '+conflicts[0].other.label,conflicts};
    chosen.set(course.code,course);
    return {message:current?'Đã thay '+current.label+' bằng '+course.label:'Đã chọn '+course.label};
  }
  return {parse,index,select,day,monday};
})();
