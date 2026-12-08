(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const dialog = $("tutorFileReview"), picker = $("tutorFilePicker"), input = $("aiTutorInput");
  if (!dialog || !picker || !input) return;
  const preview = $("tutorFileText"), status = $("tutorFileStatus"), insert = $("tutorFileInsert");
  const pageBox = $("tutorFilePages"), pageNumber = $("tutorFilePage"), pageCount = $("tutorFileCount");
  const base = new URL(".", document.currentScript.src);
  const pdfJs = () => import(new URL("vendor/pdfjs/pdf.min.mjs",base).href);
  const zipJs = () => import(new URL("vendor/fflate/fflate.mjs",base).href);
  let active, cmapArchive;

  class CMapReader {
    async fetch({name}) {
      if (!cmapArchive) cmapArchive = Promise.all([fetch(new URL("vendor/pdfjs/cmaps.zip",base)).then(r=>{
        if (!r.ok) throw new Error("字体映射加载失败"); return r.arrayBuffer();
      }),zipJs()]).then(([buf,z])=>z.unzipSync(new Uint8Array(buf))).catch(e=>{cmapArchive=null;throw e;});
      const data=(await cmapArchive)[name+".bcmap"];
      if (!data) throw new Error("缺少中文字体映射");
      return {cMapData:data,compressionType:1};
    }
  }

  function dispose() {
    if (!active) return;
    active.controller.abort();
    active.task?.destroy()?.catch(()=>{});
    active=null;
  }
  function valid(job) { return active === job && !job.controller.signal.aborted; }
  function updateInsert() { insert.disabled = !preview.value.trim() || !active || active.loading; }
  function readResult(job, value, message) {
    if (!valid(job)) return;
    job.loading=false; preview.readOnly=false; preview.value=value;
    status.textContent=message || "请核对题面，再加入提问。"; updateInsert();
  }
  async function recognize(blob,job) {
    const result=await window.MasterLabPhotoQuestion.read(blob,job.controller.signal);
    const flags=[result.unclear && "请核对 [?] 标记",result.truncated && "识别内容已截短，请补全题目",result.multiple && "识别到多道题，当前只取其中一道"].filter(Boolean);
    return {value:result.text,message:flags.join("。")};
  }
  async function pdfPage(job,n) {
    const serial=++job.serial;
    job.loading=true; preview.readOnly=true; preview.value=""; updateInsert(); status.textContent="正在读取本页…";
    try {
      const page=await job.pdf.getPage(n);
      const content=await page.getTextContent();
      let value=content.items.map(item=>(item.str||"")+(item.hasEOL?"\n":" ")).join("").trim();
      let message="可按页读取，或先在下方选中需要的题目。";
      if (!value) {
        if (!valid(job) || serial!==job.serial) return;
        status.textContent="本页为扫描件，正在识别题目…";
        const view=page.getViewport({scale:1});
        const viewport=page.getViewport({scale:Math.min(2,1800/Math.max(view.width,view.height))});
        const canvas=document.createElement("canvas"); canvas.width=Math.ceil(viewport.width); canvas.height=Math.ceil(viewport.height);
        await page.render({canvasContext:canvas.getContext("2d"),viewport}).promise;
        if (!valid(job) || serial!==job.serial) return;
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",0.88));
        const result=await recognize(blob,job); value=result.value; message=result.message;
      }
      if (serial===job.serial) readResult(job,value,message);
    } catch(e) { if (serial===job.serial) readResult(job,"",e.message || "这一页读取失败，请试试其他页。"); }
  }

  async function docx(file,job) {
    const {unzipSync}=await zipJs(), data=new Uint8Array(await file.arrayBuffer());
    const xml="word/document.xml";
    const entries=unzipSync(data,{filter:f=>f.name===xml && f.originalSize<=8*1024*1024});
    if (!entries[xml]) throw new Error("无法读取 Word 正文，请选择有效的 .docx 文件。");
    const doc=new DOMParser().parseFromString(new TextDecoder().decode(entries[xml]),"application/xml");
    if (doc.querySelector("parsererror")) throw new Error("Word 正文格式有误。");
    function wordText(node) {
      const child=name=>Array.from(node.children).find(el=>el.localName===name);
      const part=name=>{const el=child(name);return el?wordText(el):"";};
      switch (node.localName) {
        case "t": return node.textContent;
        case "tab": return "\t";
        case "br": return "\n";
        case "f": return "("+part("num")+")/("+part("den")+")";
        case "rad": return part("deg") ? "root("+part("deg")+", "+part("e")+")" : "√("+part("e")+")";
        case "sSup": return part("e")+"^("+part("sup")+")";
        case "sSub": return part("e")+"_("+part("sub")+")";
        case "sSubSup": return part("e")+"_("+part("sub")+")^("+part("sup")+")";
        case "rPr": case "del": return "";
      }
      const content=Array.from(node.children,wordText).join("");
      const align=child("rPr")?.getElementsByTagNameNS("*","vertAlign")[0];
      const val=align?.getAttributeNS(node.namespaceURI,"val");
      return val==="superscript"?"^("+content+")":val==="subscript"?"_("+content+")":content;
    }
    const paragraphs=Array.from(doc.getElementsByTagNameNS("*","p"),wordText);
    const value=paragraphs.join("\n").trim();
    const hasImages=doc.getElementsByTagNameNS("*","blip").length>0;
    if (value) return {value,message:hasImages?"已提取正文。内嵌插图请单独上传。":""};
    if (hasImages && doc.getElementsByTagNameNS("*","blip").length===1) {
      const relName="word/_rels/document.xml.rels";
      const rels=unzipSync(data,{filter:f=>f.name===relName && f.originalSize<=1024*1024});
      if (rels[relName]) {
        const id=Array.from(doc.getElementsByTagNameNS("*","blip")[0].attributes).find(a=>a.localName==="embed")?.value;
        const relationships=new DOMParser().parseFromString(new TextDecoder().decode(rels[relName]),"application/xml");
        const target=Array.from(relationships.getElementsByTagNameNS("*","Relationship")).find(r=>r.getAttribute("Id")===id)?.getAttribute("Target");
        if (/^media\/[\w.-]+\.(png|jpe?g|webp)$/i.test(target)) {
          const path="word/"+target;
          const image=unzipSync(data,{filter:f=>f.name===path && f.originalSize<=20*1024*1024})[path];
          if (image) return recognize(new Blob([image]),job);
        }
      }
    }
    throw new Error("文档没有可提取的题目正文，请将题目页另存为图片或 PDF。");
  }

  async function open(file) {
    if (!file) return;
    dispose();
    const job={controller:new AbortController(),serial:0,loading:true,session:window.MasterLabAITutor?.conversationId};
    active=job; preview.value=""; preview.readOnly=true; pageBox.hidden=true; updateInsert();
    $("tutorFileName").textContent=file.name || "粘贴的图片";
    status.textContent="正在读取附件…"; if (!dialog.open) dialog.showModal();
    try {
      if (!file.size || file.size>20*1024*1024) throw new Error("请选择小于等于 20 MB 的非空文件。");
      const ext=(file.name||"").split(".").at(-1).toLowerCase();
      if (ext==="pdf") {
        const lib=await pdfJs(); lib.GlobalWorkerOptions.workerSrc=new URL("vendor/pdfjs/pdf.worker.min.mjs",base).href;
        const data=new Uint8Array(await file.arrayBuffer()); if (!valid(job)) return;
        job.task=lib.getDocument({data,CMapReaderFactory:CMapReader,useWorkerFetch:false,isEvalSupported:false,useSystemFonts:true});
        job.pdf=await job.task.promise; if (!valid(job)) return;
        pageNumber.value="1";pageNumber.max=String(job.pdf.numPages);pageCount.textContent=" / "+job.pdf.numPages;
        pageBox.hidden=job.pdf.numPages===1; await pdfPage(job,1); return;
      }
      let result;
      if (ext==="docx") result=await docx(file,job);
      else if (["txt","md","csv"].includes(ext)) {
        const bytes=new Uint8Array(await file.arrayBuffer());
        const encoding=bytes[0]===0xff&&bytes[1]===0xfe?"utf-16le":bytes[0]===0xfe&&bytes[1]===0xff?"utf-16be":"utf-8";
        let value; try { value=new TextDecoder(encoding,{fatal:true}).decode(bytes); }
        catch { value=new TextDecoder("gb18030",{fatal:true}).decode(bytes); }
        if (!value.trim() || value.includes("\0")) throw new Error("文件没有可读取的文本。");
        result={value};
      } else if (/^image\//.test(file.type)||/^(png|jpe?g|webp)$/.test(ext)) {
        status.textContent="正在识别图片中的题目…"; result=await recognize(file,job);
      } else throw new Error("请选择 JPG、PNG、WebP、PDF、DOCX 或纯文本文件。");
      readResult(job,result.value,result.message);
    } catch(e) { readResult(job,"",e.name==="PasswordException"?"PDF 有密码保护，请上传解锁后的文件。":e.message || "附件读取失败。"); }
  }
  $("tutorFileButton").addEventListener("click",()=>picker.click());
  picker.addEventListener("change",()=>{const file=picker.files[0];picker.value="";open(file);});
  $("tutorFileCancel").addEventListener("click",()=>dialog.close());
  dialog.addEventListener("close",dispose);
  preview.addEventListener("input",updateInsert);
  pageNumber.addEventListener("change",()=>{
    const n=Number(pageNumber.value);
    if (active?.pdf && Number.isInteger(n) && n>=1 && n<=active.pdf.numPages) pdfPage(active,n);
  });
  insert.addEventListener("click",()=>{
    if (!active || active.session!==window.MasterLabAITutor?.conversationId) {dialog.close();return;}
    const a=preview.selectionStart,b=preview.selectionEnd;
    const part=(a!==b?preview.value.slice(a,b):preview.value).trim();
    const value=[input.value.trim(),part].filter(Boolean).join("\n\n");
    if (!part || !window.MasterLabAITutor.canFitDraft(value)) {status.textContent="超出单次提问长度，请在下方选中一道题或一段正文，再点加入提问。";return;}
    input.value=value;input.dispatchEvent(new Event("input",{bubbles:true}));dialog.close();input.focus();
  });
  const form=$("aiTutorForm");
  form.addEventListener("paste",e=>{const file=e.clipboardData?.files[0];if(file){e.preventDefault();open(file);}});
  form.addEventListener("dragover",e=>{if(e.dataTransfer?.types.includes("Files")) e.preventDefault();});
  form.addEventListener("drop",e=>{const file=e.dataTransfer?.files[0];if(file){e.preventDefault();open(file);}});
})();
