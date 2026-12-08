/* The model supplies data. The page owns every SVG element and attribute. */
(() => {
  "use strict";
  const finite = n => Number.isFinite(n) && Math.abs(n) <= 1e7;
  const short = (s, n = 50) => typeof s === "string" && s.trim().length <= n && !/[<>\x00-\x1f]/.test(s) ? s.trim() : "";
  const pair = p => Array.isArray(p) && p.length === 2 && p.every(finite);
  const prompt = "可选 diagram 字段：函数、运动变化和空间几何题即使学生未要求也优先配图，仍需独立完整解答。纯文字要求、无助于理解或条件不足时省略。只给数据，不输出 SVG 代码。函数或运动图用 {kind:'plot',title,xLabel,yLabel,series:[{label,points:[[x,y],...]}]}，坐标来自题设或推导，注明单位，曲线取足够采样点。几何图用 {kind:'geometry',title,points:[['A',x,y],...],lines:[[点索引,点索引,...],...]}，索引从0起，所有点按数学坐标，保持长度和角度关系。";

  function validate(raw) {
    if (!raw || !short(raw.title, 90)) return null;
    const title = short(raw.title, 90);
    if (raw.kind === "geometry") {
      const { points, lines } = raw;
      if (!Array.isArray(points) || points.length < 2 || points.length > 32 ||
          !points.every(p => Array.isArray(p) && p.length === 3 && typeof p[0] === "string" && p[0] === short(p[0], 12) && pair(p.slice(1))) ||
          !Array.isArray(lines) || !lines.length || lines.length > 48 ||
          !lines.every(l => Array.isArray(l) && l.length >= 2 && l.length <= 40 && l.every(i => Number.isInteger(i) && i >= 0 && i < points.length))) return null;
      return { kind: raw.kind, title, points: points.map(p => p.slice()), lines: lines.map(l => l.slice()) };
    }
    if (raw.kind !== "plot" || !short(raw.xLabel, 24) || !short(raw.yLabel, 24) || !Array.isArray(raw.series) ||
        !raw.series.length || raw.series.length > 4 || !raw.series.every(s => s && short(s.label) && Array.isArray(s.points) &&
          s.points.length >= 2 && s.points.length <= 161 && s.points.every(pair))) return null;
    const marks = Array.isArray(raw.marks) ? raw.marks.slice(0, 8).filter(p =>
      Array.isArray(p) && p.length === 3 && finite(p[0]) && finite(p[1]) && typeof p[2] === "string" && p[2] === short(p[2], 16)) : [];
    return { kind: raw.kind, title, xLabel: short(raw.xLabel, 24), yLabel: short(raw.yLabel, 24), marks,
      series: raw.series.map(s => ({ label: short(s.label), points: s.points.map(p => p.slice()) })) };
  }

  function textOnly(s) {
    return /(?:只(?:要|用|需)?|仅(?:用|需)?|纯)文字|(?:全题|请|仅|用)\s*用?文字和(?:必要)?算式|(?:不要|不用|无需|别|不必|不需要)(?:再|另外|专门)?(?:画|绘|作图|配图|插图|图示)/.test(s);
  }

  // Familiar analytic models use the stated measurements; other problems can
  // supply a diagram through the same validated data format.
  function fromQuestion(question) {
    const q = question.normalize("NFKC").replace(/\s+/g, "").replace(/[−–]/g, "-")
      .replace(/\\(?:left|right)(?![a-zA-Z])/g, "").replace(/\\(?:lvert|rvert|vert)\b/g, "|")
      .replace(/\\(?:mathrm|text)\{([^{}]+)\}/g, "$1").replace(/\\[,;!]/g, "");
    let m = q.match(/\|x(?:\^?2|\^\{2\})-([\d.]+)\|=([a-z])/i);
    if (m && /三个不同|三个互异|3个不同/.test(q) && !/分段|平移|旋转/.test(q)) {
      const k = Number(m[1]);
      if (!(k > 0 && finite(k))) return null;
      const root = Math.sqrt(k), points = [];
      for (let i = -64; i <= 64; i++) {
        const x = root * i / 40;
        points.push([x, Math.abs(x*x - k)]);
      }
      return validate({kind:"plot",title:"水平线与绝对值函数的交点",xLabel:"x",yLabel:"y",
        marks:[[-Math.sqrt(2*k),k,""],[0,k,""],[Math.sqrt(2*k),k,""]],series:[
        {label:"y = |x² − " + k + "|",points},{label:"y = " + k,points:[[points[0][0],k],[points.at(-1)[0],k]]}]});
    }
    const w = q.match(/AB[=为]([\d.]+)(cm|厘米|mm|毫米|m|米)/i);
    const h = q.match(/BC[=为]([\d.]+)(cm|厘米|mm|毫米|m|米)/i);
    if (w && h && w[2] === h[2] && /(?:长方形|矩形).*ABCD/i.test(q) && /沿DE折叠/.test(q) &&
        /E在(?:边)?AB上|AB上(?:的)?一?点E|E是AB上/.test(q) &&
        /(?:点)?A.{0,12}落在(?:对角线)?BD上(?:的)?点?P/i.test(q)) {
      const a = Number(w[1]), b = Number(h[1]), d = Math.hypot(a,b);
      if (!(a > 0 && b > 0 && finite(d))) return null;
      return validate({kind:"geometry",title:"沿 DE 折叠，A 与 P 重合",points:[
        ["A",0,0],["B",a,0],["C",a,b],["D",0,b],["E",a*b/(b+d),0],["P",a*b/d,b-b*b/d]],
        lines:[[0,1,2,3,0],[3,1],[3,4],[4,5]]});
    }
    const v = q.match(/初速度(?:为|大小为)?([\d.]+)m\/s[，,、]?(?:方向)?(?:水平)?向([左右])/);
    const acc = q.match(/加速度(?:始终|方向|恒定|水平|为|均)*向([左右])[，,、]?(?:大小)?(?:为)?([\d.]+)m\/s(?:\^?2|\^\{2\})/);
    const t = q.match(/前([\d.]+)s/), positive = q.match(/(?:取|规定)(?:水平)?向([左右])为正/);
    if (v && acc && t && positive && /速度.{0,3}时间|v-t/i.test(q) && !/随后|分段|碰撞/.test(q)) {
      const v0 = Number(v[1]) * (v[2] === positive[1] ? 1 : -1);
      const a = Number(acc[2]) * (acc[1] === positive[1] ? 1 : -1), end = Number(t[1]);
      if (!(end > 0 && finite(end))) return null;
      const turn = -v0/a;
      const marks = turn>0 && turn<end ? [[turn,0,Number(turn.toPrecision(4))+" s 换向"]] : [];
      return validate({kind:"plot",title:"速度随时间的变化",xLabel:"t (s)",yLabel:"v (m/s)",marks,
        series:[{label:"速度 v",points:[[0,v0],[end,v0+a*end]]}]});
    }
    return null;
  }

  function render(raw) {
    const d = validate(raw);
    if (!d) return null;
    const geometry = d.kind === "geometry";
    const all = geometry ? d.points.map(p => p.slice(1)) : d.series.flatMap(s => s.points);
    const xs = all.map(p=>p[0]), ys = all.map(p=>p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const dx = maxX-minX || 1, dy = maxY-minY || 1;
    const sx = geometry ? Math.min(380/dx,178/dy) : 380/dx, sy = geometry ? sx : 178/dy;
    const X = x => 250+(x-(maxX+minX)/2)*sx, Y = y => 122-(y-(maxY+minY)/2)*sy;
    const fig = document.createElement("figure"), cap = document.createElement("figcaption");
    fig.className = "ai-teaching-figure"; cap.textContent = d.title;
    const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns,"svg");
    svg.setAttribute("viewBox","0 0 500 260"); svg.setAttribute("role","img"); svg.setAttribute("aria-label",d.title);
    fig.append(cap,svg);
    const add = (tag,attrs,content) => {
      const el = document.createElementNS(ns,tag);
      for (const [key,val] of Object.entries(attrs)) el.setAttribute(key,String(val));
      if (content !== undefined) el.textContent = content;
      svg.append(el);
    };
    const colors = ["#1355a3","#a64a12","#167060","#71449b"];
    const line = (pts,color,width=2) => add("polyline",{points:pts.map(([x,y])=>x+","+y).join(" "),fill:"none",stroke:color,"stroke-width":width,"stroke-linejoin":"round"});
    const label = (x,y,s,anchor="middle") => add("text",{x,y,"text-anchor":anchor,"font-size":14,fill:"#253958"},s);
    if (geometry) {
      d.lines.forEach((indices,i)=>line(indices.map(j=>[X(xs[j]),Y(ys[j])]),colors[Math.min(i,3)]));
      d.points.forEach(([name,x,y])=>{
        add("circle",{cx:X(x),cy:Y(y),r:3,fill:"#173a61"});
        if (name) label(X(x)+7,Y(y)+(Y(y)>172?17:-8),name,"start");
      });
    } else {
      const axisX = X(Math.max(minX,Math.min(0,maxX))), axisY = Y(Math.max(minY,Math.min(0,maxY)));
      line([[55,axisY],[449,axisY]],"#8899ad",1); line([[axisX,219],[axisX,26]],"#8899ad",1);
      const ticks = (min,max) => {
        if (min === max) return [min];
        const step0=(max-min)/4, power=10**Math.floor(Math.log10(step0));
        const step=([1,2,5,10].find(n=>n*power>=step0)||10)*power;
        const out = [];
        for (let i=Math.ceil(min/step); i<=Math.floor(max/step) && out.length<10; i++) out.push(Number((i*step).toPrecision(6)));
        return out;
      };
      ticks(minX,maxX).forEach(n=>{line([[X(n),axisY],[X(n),axisY+4]],"#8899ad",1);label(X(n),axisY+19,n);});
      ticks(minY,maxY).filter(n=>n!==0).forEach(n=>{line([[axisX-4,Y(n)],[axisX,Y(n)]],"#8899ad",1);label(axisX-7,Y(n)+4,n,"end");});
      label(484,245,d.xLabel,"end");label(14,19,d.yLabel,"start");
      d.series.forEach((s,i)=>line(s.points.map(([x,y])=>[X(x),Y(y)]),colors[i]));
      for (const [x,y,name] of d.marks) {
        if (x<minX || x>maxX || y<minY || y>maxY) continue;
        add("circle",{cx:X(x),cy:Y(y),r:3.8,fill:"#9d391a",stroke:"white","stroke-width":1.2});
        if (name) label(X(x),Y(y)-10,name);
      }
      const legend=document.createElement("div"); legend.className="ai-diagram-legend";
      d.series.forEach((s,i)=>{const span=document.createElement("span");span.style.color=colors[i];span.textContent="━ "+s.label;legend.append(span);});
      fig.append(legend);
    }
    return fig;
  }
  const api = {validate,fromQuestion,textOnly,prompt,render};
  if (typeof module !== "undefined" && module.exports) module.exports=api;
  if (typeof window !== "undefined") window.MasterLabTutorDiagram=api;
})();
