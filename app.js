"use strict";
/* ---------- MAPA: posicions segons el plànol del club ----------
   x,y: primer seient de la primera fila. dx,dy: pas entre seients. fx,fy: pas entre files.
   salts: passadissos (espai extra abans d'aquell seient).
   Si les dades porten seients o files de més, s'hi afegeixen. */
const rang=(a,b,...mes)=>[...Array.from({length:b-a+1},(_,i)=>String(a+i)),...mes];
const P=15;
const ZONES = [
 {nom:"Fila 0", x:905,y:457, dx:-P,dy:0, fx:0,fy:P, files:["A","B","C"], seients:rang(1,52), salts:{7:8,15:8,27:34,39:8,47:8}, desc:"A peu de pista, davant de la Principal VIP. Files A, B i C; la A és la més propera a la pista. Mirant la pista, el seient 1 és a la dreta i el 52 a l'esquerra."},
 {nom:"VIP 2N", x:955,y:543, dx:-P,dy:0, fx:0,fy:P, files:["1","2","3"], seients:rang(28,44,"45A","45B"), desc:"Principal VIP, darrere de la Fila 0. Mirant la pista, és la secció de la dreta, al costat nord."},
 {nom:"VIP 1", x:650,y:543, dx:-P,dy:0, fx:0,fy:P, files:["1","2","3"], seients:rang(46,62,"63A","63B","63C"), desc:"Principal VIP, darrere de la Fila 0. És la secció central, davant de mitja pista."},
 {nom:"VIP 2S", x:330,y:543, dx:-P,dy:0, fx:0,fy:P, files:["1","2","3"], seients:rang(63,80,"81A","81B"), desc:"Principal VIP, darrere de la Fila 0. Mirant la pista, és la secció de l'esquerra, al costat sud."},
 {nom:"VIP 9N 1", x:828,y:395, dx:0,dy:-P, fx:P,fy:0, files:["1","2","3","4"], seients:rang(1,10), desc:"Fons nord, entre la cistella i la Fila 0. La fila 1 és la més propera a la pista i el seient 1, el més proper a la Fila 0."},
 {nom:"VIP 9S 1", x:172,y:395, dx:0,dy:-P, fx:-P,fy:0, files:["1","2","3","4"], seients:rang(1,10), desc:"Fons sud, entre la cistella i la Fila 0. La fila 1 és la més propera a la pista i el seient 1, el més proper a la Fila 0."},
 {nom:"VIP 9S 2", x:172,y:157, dx:0,dy:-P, fx:-P,fy:0, files:["1","2","3","4"], seients:rang(11,18), desc:"Fons sud, a l'altra banda de la cistella, cap al costat de la taula d'anotadors. La fila 1 és la més propera a la pista."},
];
const VISTA={x:500,y:290,w:1000,h:600}, CLAU="empreses";

const $ = id => document.getElementById(id);
const norm = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const plural = (n,un,mes) => n+" "+(n===1?un:mes);
function el(tag, props, ...fills){ const e=document.createElement(tag); Object.assign(e,props||{}); e.append(...fills.filter(f=>f!=null)); return e; }
function svg(tag, attrs, text){ const e=document.createElementNS("http://www.w3.org/2000/svg",tag); for(const k in attrs) e.setAttribute(k,attrs[k]); if(text!=null) e.textContent=text; return e; }
const zonaDe = nom => { const n=norm(nom).replace(/^principal vip (?=vip)/,"").replace(/^fila 0 fila 0$/,"fila 0"); return ZONES.find(z=>norm(z.nom)===n); };
const ordre=(a,b)=>(parseInt(a)||0)-(parseInt(b)||0)||(a<b?-1:a>b?1:0);
function trams(ss){ const g=[]; for(const s of ss){ const u=g[g.length-1]; if(u&&/^\d+$/.test(s)&&/^\d+$/.test(u[1])&&+s===+u[1]+1) u[1]=s; else g.push([s,s]); } return g.map(([a,b])=>a===b?a:`${a} a ${b}`).join(", "); }

/* ---------- Lectura de les dades ---------- */
function separa(text){
 text=text.replace(/^\ufeff/,"");
 const cap=text.trimStart().split(/\r?\n/,1)[0];
 const sep=["\t",";",","].find(s=>cap.includes(s))||";";
 const files=[]; let fila=[], c="", dins=false;
 for(let i=0;i<text.length;i++){ const ch=text[i];
  if(dins){ if(ch==='"'){ if(text[i+1]==='"'){c+='"';i++;} else dins=false; } else c+=ch; }
  else if(ch==='"' && !c.trim()){ dins=true; c=""; }
  else if(ch===sep){ fila.push(c.trim()); c=""; }
  else if(ch==="\n"){ fila.push(c.trim()); files.push(fila); fila=[]; c=""; }
  else if(ch!=="\r") c+=ch;
 }
 fila.push(c.trim()); files.push(fila);
 return {sep, files:files.map((f,i)=>({f,n:i+1})).filter(x=>x.f.some(Boolean))};
}
function llegeixSeients(t){
 if(!t) return [];
 const out=new Set();
 for(const tros of t.toUpperCase().split(/[,;.\/+]|\s+I\s+|\s+Y\s+/).map(s=>s.trim()).filter(Boolean)){
  if(/^\d{1,3}[A-Z]$/.test(tros)){ out.add(tros); continue; }
  const m=tros.match(/^(\d{1,3})(?:\s*(?:-|–|—|A|AL|FINS A)\s*(\d{1,3}))?$/);
  if(!m) return null;
  let a=+m[1], b=+(m[2]||m[1]); if(a>b)[a,b]=[b,a];
  if(a<1||b>200) return null;
  for(let i=a;i<=b;i++) out.add(String(i));
 }
 return [...out].sort(ordre);
}
/* Export d'abonaments (columnes Titular i Localidad): es queda només amb les zones del mapa
   i amb el nom, la zona, la fila i el seient. La resta de dades personals no es guarda. */
function deAbonaments(files){
 const cap=files[0].map(norm), iT=cap.indexOf("titular"), iL=cap.indexOf("localidad");
 if(iT<0||iL<0) return null;
 const grups=new Map(); let fora=0;
 for(const f of files.slice(1)){
  const m=String(f[iL]||"").match(/^(.*) ([^\s-]+)-([^\s-]+)$/), t=String(f[iT]||"").replace(/\s*\([A-Z]-\d+\)\s*$/,"").trim();
  if(!m||!t) continue;
  const z=zonaDe(m[1]); if(!z){ fora++; continue; }
  const k=[t,z.nom,m[2].toUpperCase()], id=JSON.stringify(k);
  if(!grups.has(id)) grups.set(id,{k,s:[]}); grups.get(id).s.push(m[3].toUpperCase());
 }
 const q=v=>/[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;
 return {fora, csv:["Empresa;Zona;Fila;Seients;Assistents",...[...grups.values()].sort((a,b)=>a.k[0].localeCompare(b.k[0],"ca")||a.k[1].localeCompare(b.k[1])||ordre(a.k[2],b.k[2])).map(({k,s})=>[...k,trams(s.sort(ordre)),""].map(q).join(";"))].join("\n")};
}
/* Lector mínim d'.xlsx (primer full), sense llibreries. */
async function llegeixXlsx(buf){
 const v=new DataView(buf), td=new TextDecoder(); let p=buf.byteLength-22; while(p>=0&&v.getUint32(p,true)!==0x06054b50) p--;
 if(p<0) throw 0;
 const ent=new Map(); let q=v.getUint32(p+16,true);
 for(let i=v.getUint16(p+10,true);i>0;i--){ const nl=v.getUint16(q+28,true);
  ent.set(td.decode(new Uint8Array(buf,q+46,nl)),{m:v.getUint16(q+10,true),n:v.getUint32(q+20,true),o:v.getUint32(q+42,true)});
  q+=46+nl+v.getUint16(q+30,true)+v.getUint16(q+32,true); }
 const xml=async nom=>{ const e=ent.get(nom); if(!e) return null;
  const ini=e.o+30+v.getUint16(e.o+26,true)+v.getUint16(e.o+28,true); let b=new Blob([new Uint8Array(buf,ini,e.n)]);
  if(e.m) b=await new Response(b.stream().pipeThrough(new DecompressionStream("deflate-raw"))).blob();
  return new DOMParser().parseFromString(await b.text(),"application/xml"); };
 const txt=n=>[...n.getElementsByTagNameNS("*","t")].filter(t=>t.parentNode.localName!=="rPh").map(t=>t.textContent).join("");
 const ss=await xml("xl/sharedStrings.xml"), comuns=ss?[...ss.getElementsByTagNameNS("*","si")].map(txt):[];
 const full=await xml([...ent.keys()].filter(k=>/^xl\/worksheets\/[^/]+\.xml$/.test(k)).sort((a,b)=>a.localeCompare(b,"en",{numeric:true}))[0]);
 return [...full.getElementsByTagNameNS("*","row")].map(r=>{ const f=[]; let i=-1;
  for(const c of r.getElementsByTagNameNS("*","c")){ const ref=(c.getAttribute("r")||"").match(/^[A-Z]+/); i=ref?[...ref[0]].reduce((a,x)=>a*26+x.charCodeAt(0)-64,0)-1:i+1;
   const val=c.getElementsByTagNameNS("*","v")[0], t=c.getAttribute("t"); f[i]=t==="inlineStr"?txt(c):val?(t==="s"?comuns[+val.textContent]:val.textContent):""; }
  return Array.from(f,x=>x||""); }).filter(f=>f.some(Boolean));
}
function llegeix(csv){
 const avisos=[], empreses=new Map(), usats=new Map();
 const {files}=separa(csv);
 if(!files.length) return {empreses:[],avisos:["No hi ha cap dada."]};
 const cap=files[0].f.map(norm);
 const col=(...noms)=>cap.findIndex(c=>noms.includes(c));
 const iE=col("empresa","empreses","companyia"), iZ=col("zona","sector"), iF=col("fila"), iS=col("seients","seient","asientos","asiento"), iA=col("assistents","assistent","asistentes","noms","nom");
 if(iE<0||iZ<0) return {empreses:[],avisos:["La primera fila ha de tenir, com a mínim, les columnes Empresa i Zona."]};
 for(const {f,n} of files.slice(1)){
  const v=i=>i<0?"":(f[i]||"");
  const nom=v(iE), z=v(iZ);
  if(!nom||!z){ avisos.push(`Línia ${n}: falta l'empresa o la zona. No s'ha carregat.`); continue; }
  const zona=zonaDe(z); if(!zona) avisos.push(`Línia ${n}: la zona «${z}» no és al mapa. Es veurà a la fitxa però no es marcarà.`);
  let fila=null;
  if(v(iF)){ const m=v(iF).match(/^(?:fila\s*)?(\d{1,2}|[a-z])$/i); if(m) fila=m[1].toUpperCase(); else avisos.push(`Línia ${n}: no entenc la fila «${v(iF)}».`); }
  let seients=llegeixSeients(v(iS));
  if(!seients){ avisos.push(`Línia ${n}: no entenc els seients «${v(iS)}». Si l'Excel els ha convertit en una data, escriu-los com «5 a 10».`); seients=[]; }
  if(seients.length&&!fila) avisos.push(`Línia ${n}: hi ha seients però no fila. Es marcarà tota la zona.`);
  const a=v(iA), nombre=/^\d+$/.test(a)?+a:null;
  const noms=nombre!=null?[]:a.split(/[,;|\n]/).map(s=>s.trim()).filter(Boolean);
  if(seients.length&&Math.max(noms.length,nombre||0)>seients.length) avisos.push(`Línia ${n}: ${nom} té més assistents que seients.`);
  if(zona&&fila) for(const s of seients){ const k=zona.nom+"|"+fila+"|"+s;
   if(usats.has(k)) avisos.push(`Línia ${n}: ${zona.nom}, fila ${fila}, seient ${s} ja és de ${usats.get(k)}.`); else usats.set(k,nom); }
  const id=norm(nom)||nom;
  if(!empreses.has(id)) empreses.set(id,{id,nom,llocs:[]});
  empreses.get(id).llocs.push({zona:zona?zona.nom:z,alMapa:!!zona,fila,seients,noms,assistents:seients.length||nombre||noms.length});
 }
 return {empreses:[...empreses.values()].sort((a,b)=>a.nom.localeCompare(b.nom,"ca")),avisos};
}

/* ---------- Estat ---------- */
let estat={descripcions:{},csv:""}; // s'omple en desbloquejar
let empreses=[], triada=null, apropat=false, seientsSvg=new Map(), zonesSvg=new Map();
const descDe = nom => { const z=zonaDe(nom); return z?(estat.descripcions[z.nom]??z.desc):""; };

/* ---------- Partits i assistència ----------
   La llista de partits i l'assistència es desen en aquest dispositiu, cada partit per separat. */
const CLAU_P="partits", CLAU_A="assistencia:";
const NO_DESA="No s'ha pogut desar. Baixa l'Excel abans de tancar l'app.";
const avui=()=>{ const d=new Date(); return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,"0")).join("-"); };
let P0={llista:[],esborrats:[]};
const memoria=new Map(); // assistència ja llegida, per si el navegador no deixa desar
const assistDe=id=>{ if(!memoria.has(id)) memoria.set(id,{csv:null,vinguts:{},desats:{},t:{},pend:{},...llegeixLocal(CLAU_A+id)}); return memoria.get(id); };
let partit=null; // en obrir l'app sempre es tria el partit, per no passar llista en un altre
// Els partits passats conserven les empreses que hi havia aquell dia.
const csvDe=p=>p&&p.data<avui()&&assistDe(p.id).csv||estat.csv;
const clausDe=e=>[...new Map(e.llocs.filter(l=>l.alMapa&&l.fila).flatMap(l=>l.seients.map((s,i)=>[l.zona+"|"+l.fila+"|"+s,{k:l.zona+"|"+l.fila+"|"+s,l,s,nom:l.noms[i]||""}]))).values()];
const clauDe=e=>{ const c=clausDe(e)[0]; return c?c.k:""; }; // l'empresa desada s'apunta amb el seu primer seient
const esDesada=e=>!!(partit&&e&&assistDe(partit.id).desats[clauDe(e)]);
function posaDesada(e,val){ const d=assistDe(partit.id).desats, k=clauDe(e); if(!!d[k]===val) return; if(val) d[k]=1; else delete d[k]; Comparteix.anota(partit.id,"d|"+k); }
const haVingut=k=>!!partit&&!!assistDe(partit.id).vinguts[k];
const compta=cl=>cl.filter(c=>haVingut(c.k)).length;
const dataText=(p,o)=>new Date(p.data+"T12:00").toLocaleDateString("ca",o||{weekday:"short",day:"numeric",month:"short",year:"numeric"})+(p.hora?", "+p.hora:"");
let tAvis=0;
function avisa(t,ms=2200,accio){ $("avis-curt").replaceChildren(t); if(accio){ const b=el("button",{type:"button",textContent:accio[0]}); b.addEventListener("click",()=>{ $("avis-curt").classList.remove("visible"); accio[1](); }); $("avis-curt").append(b); } $("avis-curt").classList.add("visible"); clearTimeout(tAvis); tAvis=setTimeout(()=>$("avis-curt").classList.remove("visible"),ms); }
function posa(claus,val){
 const a=assistDe(partit.id); for(const k of claus) if(!!a.vinguts[k]!==!!val){ if(val) a.vinguts[k]=1; else delete a.vinguts[k]; Comparteix.anota(partit.id,"s|"+k); }
 a.csv=csvDe(partit); if(!desaLocal(CLAU_A+partit.id,a)) avisa(NO_DESA,6000);
 for(const k of claus){ const o=seientsSvg.get(k); if(o) o.c.classList.toggle("vingut",!!val); }
 refresca();
}
// Posa al dia tots els tics i comptadors que es veuen, sense refer la pantalla.
function refresca(){
 const b=$("partit-boto"); $("llegenda-vingut").hidden=$("resum-boto").hidden=!partit;
 const tots=empreses.flatMap(clausDe); $("resum-boto").lastChild.textContent=`${compta(tots)} de ${tots.length}`; b.replaceChildren(el("span",{textContent:"‹"}),...(partit?[escut(partit),el("b",{},partit.rival,el("small",{textContent:dataText(partit,{day:"numeric",month:"long"})}))]:[el("b",{textContent:"Tria un partit"}),el("span")]));
 for(const i of $("contingut").querySelectorAll("input[data-k]")) { i.checked=haVingut(i.dataset.k); }
 for(const c of $("contingut").querySelectorAll("[data-compta]")){ const ks=c.dataset.compta.split(";"); c.textContent=`${ks.filter(haVingut).length} de ${ks.length}`; }
 for(const b of $("contingut").querySelectorAll("#llista button")) b.posaAlDia();
 if(triada&&partit&&$("total")){ const cl=clausDe(triada), n=compta(cl), ple=n===cl.length, b=$("tots");
  const d=esDesada(triada); if(cl.length) $("total").textContent=`${d?"✓ Desat · ":""}Han vingut ${n} de ${cl.length}`; $("total").classList.toggle("desada",d);
  if(b){ b.textContent=ple?"Desmarca'ls tots":cl.length>1?`Marca'ls tots (${cl.length})`:"Marca'l"; b.classList.toggle("ple",ple); const alguns=n>1&&!ple; $("alguns").textContent=`Desmarca els ${n}`; $("alguns").hidden=!alguns; $("alguns").previousSibling.hidden=alguns; } }
 if(tocat&&tocat.e) { $("fitxa-tic").firstChild.checked=haVingut(tocat.k); }
}
function escut(p){ if(p.escut) return el("span",{className:"escut"},el("img",{src:p.escut,alt:""}));
 const w=p.rival.split(/\s+/).filter(x=>/^[\p{L}\d]/u.test(x)); return el("span",{className:"escut lletres",ariaHidden:"true",textContent:(w.length>1?w[0][0]+w[w.length-1][0]:p.rival.slice(0,2)).toUpperCase()}); }
function triaPartit(p){ partit=p; carrega(); $("partits").classList.add("fora"); $("app").inert=false; segueix(); }
/* ---------- Compartir amb els altres dispositius ---------- */
const alsPartits=()=>!$("partits").classList.contains("fora");
const seguent=()=>[...P0.llista].sort(compara).find(p=>p.data>=avui());
function segueix(){ const p=alsPartits()?seguent():partit; Comparteix.segueix(p?p.id:null); }
function refrescaPartits(){ const y=$("partits").scrollTop, d=$("partits").querySelector("details"), obert=d&&d.open; mostraPartits(); if(obert) $("partits").querySelector("details").open=true; $("partits").scrollTop=y; }
// Un altre dispositiu ha marcat alguna cosa: es refresca només el que es veu.
function haCanviat(id){
 if(partit&&partit.id===id){
  const v=assistDe(id).vinguts; for(const [k,o] of seientsSvg) o.c.classList.toggle("vingut",!!v[k]);
  refresca();
 }
 if($("reinicia-dlg").open) pintaReinicia(perReiniciar);
 if(resumit&&resumit.id===id) mostraResum(resumit);
 else if(alsPartits()&&!document.querySelector("dialog[open]")) refrescaPartits();
}
// Cada deu minuts com a molt, es mira si els altres han marcat partits que aquí no es veuen, com els ja jugats.
let repassat=0;
async function repassa(){ if(Date.now()-repassat<600000) return; repassat=Date.now(); if(!await Comparteix.posaAlDia(P0.llista.map(p=>p.id))) repassat-=540000; }
let tXarxa=0;
function mostraXarxa(){
 clearTimeout(tXarxa); if(!Comparteix.actiu) return;
 const posa=()=>{ const be=Comparteix.connectat; $("sense-xarxa").hidden=be; if($("xarxa")) $("xarxa").textContent=be?"Es comparteix amb els altres dispositius.":"Sense connexió. El que marquis es desa aquí i s'enviarà quan torni."; };
 if(Comparteix.connectat) posa(); else tXarxa=setTimeout(posa,4000); // un canvi de pantalla també reconnecta: no cal espantar
}

/* ---------- Excel d'assistència (.xlsx sense llibreries) ---------- */
const CRC=Array.from({length:256},(_,n)=>{ for(let k=0;k<8;k++) n=n&1?0xEDB88320^(n>>>1):n>>>1; return n>>>0; });
function zip(fitxers){
 const te=new TextEncoder(), parts=[], cent=[]; let pos=0;
 for(const [nom,text] of fitxers){ const n=te.encode(nom), d=te.encode(text); let c=~0; for(const b of d) c=CRC[(c^b)&255]^(c>>>8); c=~c>>>0;
  const cap=(sig,extra)=>{ const v=new DataView(new ArrayBuffer(extra?46:30)); let o=0; const u2=x=>{v.setUint16(o,x,true);o+=2;}, u4=x=>{v.setUint32(o,x,true);o+=4;};
   u4(sig); if(extra) u2(20); u2(20); u2(0x800); u2(0); u2(0); u2(0x21); u4(c); u4(d.length); u4(d.length); u2(n.length); u2(0); if(extra){ u2(0); u2(0); u2(0); u4(0); u4(pos); } return v.buffer; };
  cent.push(cap(0x02014b50,true),n); parts.push(cap(0x04034b50,false),n,d); pos+=30+n.length+d.length; }
 const mc=cent.reduce((a,x)=>a+(x.byteLength),0), f=new DataView(new ArrayBuffer(22));
 f.setUint32(0,0x06054b50,true); f.setUint16(8,fitxers.length,true); f.setUint16(10,fitxers.length,true); f.setUint32(12,mc,true); f.setUint32(16,pos,true);
 return new Blob([...parts,...cent,f.buffer],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}
function xlsx(fulls){
 const x=t=>String(t).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"), H='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', M="http://schemas.openxmlformats.org/", N=M+"spreadsheetml/2006/main", R=M+"officeDocument/2006/relationships", K=M+"package/2006/";
 const lletra=i=>String.fromCharCode(65+i);
 const full=f=>{ const cap=f.titol.length+1, fi=cap+f.files.length, ult=lletra(f.cap.length-1);
  const cel=(v,c,r,e)=>v===""||v==null?"":typeof v==="number"?`<c r="${lletra(c)}${r}" s="${e}"><v>${v}</v></c>`:`<c r="${lletra(c)}${r}" s="${e}" t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
  const fila=(vs,r,e)=>`<row r="${r}">${vs.map((v,c)=>cel(v,c,r,typeof e==="function"?e(c):e)).join("")}</row>`;
  return H+`<worksheet xmlns="${N}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="${cap}" topLeftCell="A${cap+1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${f.amples.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${f.titol.map((t,i)=>fila([t],i+1,i?0:2)).join("")}${fila(f.cap,cap,1)}${f.files.map((v,i)=>fila(v,cap+1+i,c=>f.percent===c?3:0)).join("")}${f.total?fila(f.total,fi+1,c=>f.percent===c?5:4):""}</sheetData>${f.files.length?`<autoFilter ref="A${cap}:${ult}${fi}"/>`:""}</worksheet>`; };
 const font=(b,c,z)=>`<font>${b?"<b/>":""}<sz val="${z}"/><color rgb="${c}"/><name val="Calibri"/></font>`, xf=(n,f,p)=>`<xf numFmtId="${n}" fontId="${f}" fillId="${p}" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/>`;
 return zip([
  ["[Content_Types].xml",H+`<Types xmlns="${K}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${fulls.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`],
  ["_rels/.rels",H+`<Relationships xmlns="${K}relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
  ["xl/workbook.xml",H+`<workbook xmlns="${N}" xmlns:r="${R}"><sheets>${fulls.map((f,i)=>`<sheet name="${x(f.nom)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join("")}</sheets></workbook>`],
  ["xl/_rels/workbook.xml.rels",H+`<Relationships xmlns="${K}relationships">${fulls.map((_,i)=>`<Relationship Id="rId${i+1}" Type="${R}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join("")}<Relationship Id="rId99" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
  ["xl/styles.xml",H+`<styleSheet xmlns="${N}"><fonts count="4">${font(0,"FF1C2529",11)}${font(1,"FFFFFFFF",11)}${font(1,"FF8F0B4E",15)}${font(1,"FF1C2529",11)}</fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF8F0B4E"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="6">${xf(0,0,0)}${xf(0,1,2)}${xf(0,2,0)}${xf(9,0,0)}${xf(0,3,0)}${xf(9,3,0)}</cellXfs></styleSheet>`],
  ...fulls.map((f,i)=>[`xl/worksheets/sheet${i+1}.xml`,full(f)])]);
}
// Cada empresa del partit amb els seus seients (cl), i v[k] diu si aquell seient ha vingut.
const registre=p=>({v:assistDe(p.id).vinguts, es:llegeix(csvDe(p)).empreses.map(e=>({e,cl:clausDe(e)})).filter(x=>x.cl.length)});
let resumit=null; // partit del resum que es veu
function mostraResum(p){
 const {v,es}=registre(p), grups=[["No ha vingut ningú",[]],["En falten alguns",[]],["Han vingut tots",[]]]; let si=0, total=0;
 for(const {e,cl} of es){
  const falten=cl.filter(c=>!v[c.k]), n=cl.length-falten.length; si+=n; total+=cl.length;
  const zones=new Map(); for(const l of e.llocs){ const s=l.seients.filter(x=>falten.some(c=>c.k===l.zona+"|"+l.fila+"|"+x)); if(s.length) zones.set(l.zona,[...(zones.get(l.zona)||[]),onEs({...l,seients:s})]); }
  grups[n?falten.length?1:2:0][1].push(el("li",{},el("div",{},el("b",{textContent:e.nom}),el("span",{textContent:`${n} de ${cl.length}`})),
   ...[...zones].map(([z,t])=>el("p",{textContent:`${n?"Falten: ":""}${z}. ${t.join("; ")}`}))));
 }
 $("resum-titol").textContent=p.rival; $("resum-dia").textContent=dataText(p,{weekday:"long",day:"numeric",month:"long"});
 $("resum-si").textContent=si; $("resum-no").textContent=total-si; $("resum-barra").style.width=(total?si/total*100:0)+"%";
 $("resum-llista").replaceChildren(...grups.filter(g=>g[1].length).map(([t,li])=>el("details",{open:t!=="Han vingut tots"},el("summary",{},t,el("span",{textContent:plural(li.length,"empresa","empreses")})),el("ul",{},...li))));
 $("resum-excel").onclick=()=>baixaExcel(p); resumit=p; Comparteix.segueix(p.id);
 if(!$("resum-dlg").open){ $("resum-dlg").showModal(); $("resum-dlg").scrollTop=0; }
}
function baixaExcel(p){
 const {v,es}=registre(p);
 const num=t=>/^\d+$/.test(t)?+t:t, titol=[`iLERNA Lleida - ${p.rival}`,dataText(p,{weekday:"long",day:"numeric",month:"long",year:"numeric"}),""];
 const files=si=>es.flatMap(({e,cl})=>cl.filter(c=>!!v[c.k]===si).map(c=>[e.nom,c.l.zona,num(c.l.fila),num(c.s),c.nom]));
 const res=es.map(({e,cl})=>{ const n=cl.filter(c=>v[c.k]).length; return [e.nom,cl.length,n,cl.length-n,n/cl.length]; });
 const s=i=>res.reduce((a,r)=>a+r[i],0), cap=["Empresa","Zona","Fila","Seient","Assistent"], amples=[44,14,8,10,30];
 baixa(`assistencia_${p.data}_${norm(p.rival).replace(/ /g,"-")}.xlsx`,xlsx([
  {nom:"Resum",titol,cap:["Empresa","Seients","Han vingut","Han faltat","Assistència"],amples:[44,11,13,13,13],files:res,percent:4,total:["Total",s(1),s(2),s(3),s(1)?s(2)/s(1):0]},
  {nom:"Han vingut",titol,cap,amples,files:files(true)},{nom:"Han faltat",titol,cap,amples,files:files(false)}]));
}

/* ---------- Dibuix del mapa ---------- */
const salt=(z,s)=>Object.entries(z.salts||{}).reduce((a,[n,m])=>a+(+n<=parseInt(s)?m:0),0)*Math.sign(z.dx);
const punt=(z,f,s,n)=>({x:z.x+z.dx*s+z.fx*f+(n?salt(z,n):0), y:z.y+z.dy*s+z.fy*f});
// La pista, amb les mides del plànol del club (unitats del dibuix original).
const LOGO="logo.webp";
function pista(){
 const g=svg("g",{transform:"translate(209.1 8.6) scale(.5709)"}), r=(x,y,width,height,fill,rx=0)=>g.append(svg("rect",{x,y,width,height,fill,rx}));
 r(5,6,1009,695,"#6e6e6e",10); r(76,70,873,571,"#ae703f");
 for(let y=88;y<630;y+=36) r(76,y,873,18,"#a56a39");
 r(102,92,820,526,"#dea55a");
 for(const y of [194,230,266,373,409,445,587]) r(102,y,820,18,"#d39d48");
 r(476,123,368,18,"#d39d48");
 for(const [x,y,w] of [[108,123,126],[655,141,170],[200,186,126],[590,230,170],[253,285,118],[590,391,170],[253,445,118],[797,516,119],[108,534,126],[655,551,170],[200,596,126]]) r(x,y,w,18,"#c59042");
 r(102,294,144,120,"#ae703f"); r(778,294,144,120,"#ae703f");
 const l=svg("g",{fill:"none",stroke:"#fff","stroke-width":8});
 l.append(svg("path",{d:"M102 92H922V618H102ZM512 92V618M102 294H246V414H102M922 294H778V414H922M246 294a60 60 0 0 1 0 120M778 294a60 60 0 0 0 0 120M102 151a203 203 0 0 1 0 406M922 151a203 203 0 0 0 0 406"}),
  svg("circle",{cx:512,cy:355,r:106}),svg("path",{d:"M246 294a60 60 0 0 0 0 120M778 294a60 60 0 0 1 0 120","stroke-dasharray":"13 8","stroke-linecap":"round"}));
 g.append(l,svg("image",{href:LOGO,x:434.3,y:271.0,width:155.4,height:168.0}));
 for(const [x,y,...t] of [[7,426,"GRUAS","CEREZO"],[7,507,"AGROFERTI"],[7,587,"KOSNER"],[976,428,"GAHER"],[976,509,"ILERNA","LLEIDA"],[976,588,"LUQSA"]]){
  r(x,y,35,69,"#8f0b4e",7);
  t.forEach((n,i)=>g.append(svg("text",{x:0,y:0,fill:"#fff","font-size":10.5,"font-weight":700,"text-anchor":"middle","dominant-baseline":"central",transform:`translate(${x+17.5+(i-(t.length-1)/2)*12*(x<500?1:-1)} ${y+34.5}) rotate(${x<500?-90:90})`},n)));
 }
 return g;
}
function dibuixa(){
 const m=$("mapa"); m.replaceChildren(); seientsSvg.clear(); zonesSvg.clear();
 m.append(pista(),svg("text",{class:"taula",x:500,y:38},"Taula d'anotadors"));
 const ocup=new Map(), mes=new Map(ZONES.map(z=>[z.nom,{f:new Set(z.files),s:new Set(z.seients)}]));
 for(const e of empreses) for(const l of e.llocs) if(l.alMapa&&l.fila){
  const M=mes.get(l.zona); M.f.add(l.fila);
  for(const s of l.seients){ M.s.add(s); ocup.set(l.zona+"|"+l.fila+"|"+s,e); }
 }
 for(const z of ZONES){
  const g=svg("g",{class:"zona"}), M=mes.get(z.nom), files=[...M.f].sort(ordre), ss=[...M.s].sort(ordre);
  // Si hi ha més seients dels previstos, s'estrenyen per no trepitjar la zona del costat.
  const esc=(z.seients.length-1)/(ss.length-1), Z={...z,dx:z.dx*esc,dy:z.dy*esc};
  const a=punt(Z,0,0), b=punt(Z,files.length-1,ss.length-1,ss[ss.length-1]), x0=Math.min(a.x,b.x)-9, y0=Math.min(a.y,b.y)-9, w=Math.abs(a.x-b.x)+18, h=Math.abs(a.y-b.y)+18;
  g.append(svg("rect",{class:"fons",x:x0,y:y0,width:w,height:h,rx:5}),svg("text",{class:"nom",x:x0+w/2,y:y0-6},z.nom));
  const r=6.5*Math.min(1,esc);
  files.forEach((f,i)=>{
   const q=punt(Z,i,-1); if(!z.dx) q.y+=2; else q.x-=2*Math.sign(z.dx); g.append(svg("text",{class:"lletra",x:q.x,y:q.y},f));
   ss.forEach((s,j)=>{ const q=punt(Z,i,j,s), k=z.nom+"|"+f+"|"+s, e=ocup.get(k);
    const c=svg("circle",{cx:q.x,cy:q.y,r:r.toFixed(2),class:"s"+(e?" ocupat":"")+(e&&haVingut(k)?" vingut":"")});
    const t=svg("text",{class:"num"+(s.length>2?" llarg":""),x:q.x,y:q.y},s);
    seientsSvg.set(k,{k,c,t,e,x:q.x,y:q.y,s,f,zona:z.nom}); g.append(c,t); }); });
  g.dataset.zona=z.nom;
  zonesSvg.set(z.nom,g); m.append(g);
 }
 tocat=null; tot(false);
}
let marcats=[], tocat=null;
function marca(llocs){
 for(const o of marcats) o.c.classList.remove("meu");
 marcats=[]; for(const g of zonesSvg.values()) g.classList.remove("activa");
 for(const l of llocs) if(l.alMapa){ zonesSvg.get(l.zona).classList.add("activa"); if(!l.tota) marcats.push(...seientsDe(l)); }
 for(const o of marcats) o.c.classList.add("meu");
}
const seientsDe=l=>[...seientsSvg.values()].filter(o=>o.zona===l.zona&&(!l.fila||(o.f===l.fila&&(!l.seients.length||l.seients.includes(o.s)))));

/* ---------- Càmera: ampliar i moure el mapa ---------- */
const PROP=2.7; // píxels per unitat quan s'amplia un seient (uns 40 px entre seients)
let cam={x:VISTA.x,y:VISTA.y,w:VISTA.w}, base=cam, meta=null, wAnt=VISTA.w, sencer=true, anim=0;
const mida=()=>{ const m=$("mapa-marc"); return {W:m.clientWidth||1,H:m.clientHeight||1}; };
const wTot=()=>{ const {W,H}=mida(); return Math.max(VISTA.w,VISTA.h*W/H); };
const limita=(v,a,b)=>Math.min(b,Math.max(a,v));
function aplica(c,movent=false){
 const {W,H}=mida(), max=wTot(), w=limita(c.w,Math.min(W/5,max),max), h=w*H/W;
 const eix=(v,centre,total,vist)=>vist>=total?centre:limita(v,centre-(total-vist)/2,centre+(total-vist)/2);
 cam={w,x:eix(c.x,VISTA.x,VISTA.w,w),y:eix(c.y,VISTA.y,VISTA.h,h)};
 sencer=w>=max-.5; const k=W/w, m=$("mapa");
 if(movent){ m.classList.add("movent"); m.style.transform=`translate3d(${(base.x-cam.x)*k}px,${(base.y-cam.y)*k}px,0) scale(${base.w/w})`; return; }
 base=cam; m.classList.remove("movent"); m.style.transform="";
 m.setAttribute("viewBox",[cam.x-w/2,cam.y-h/2,w,h].join(" "));
 m.style.setProperty("--lletra",limita(12/k,9,26)+"px");
 m.classList.toggle("nums",P*k>=18); m.classList.toggle("a-prop",k>=.8);
 $("tot").hidden=sencer; $("menys").hidden=sencer;
}
function vola(c,suau=true){
 cancelAnimationFrame(anim); if(!suau||matchMedia("(prefers-reduced-motion:reduce)").matches) return aplica(c);
 meta=c; const a=cam, t0=performance.now();
 const pas=t=>{ const p=limita((t-t0)/320,0,1), q=1-(1-p)**4; const e=Math.abs(c.w/a.w-1)<.01?q:(1-(c.w/a.w)**q)/(1-c.w/a.w); aplica({x:a.x+(c.x-a.x)*e,y:a.y+(c.y-a.y)*e,w:a.w*(c.w/a.w)**q},p<1); if(p<1) anim=requestAnimationFrame(pas); else meta=null; };
 anim=requestAnimationFrame(pas);
}
const tot=suau=>vola({x:VISTA.x,y:VISTA.y,w:wTot()},suau);
function enquadra(os){
 if(!os.length) return tot(); const {W,H}=mida(), xs=os.map(o=>o.x), ys=os.map(o=>o.y);
 const x0=Math.min(...xs), x1=Math.max(...xs), y0=Math.min(...ys), y1=Math.max(...ys);
 vola({x:(x0+x1)/2,y:(y0+y1)/2,w:Math.max(x1-x0+50,(y1-y0+70)*W/H,W/PROP)});
}
const aMapa=(px,py)=>{ const b=$("mapa-marc").getBoundingClientRect(), k=b.width/cam.w; return {x:cam.x+(px-b.left-b.width/2)/k,y:cam.y+(py-b.top-b.height/2)/k,k}; };
// Amplia per un factor mantenint quiet el punt que hi ha sota els dits.
function amplia(f,px,py){ cancelAnimationFrame(anim); const q=aMapa(px,py), w=limita(cam.w*f,mida().W/5,wTot()), r=w/cam.w; aplica({w,x:q.x+(cam.x-q.x)*r,y:q.y+(cam.y-q.y)*r},true); }
function toca(ev,desti){
 const g=desti.closest&&desti.closest(".zona");
 if(g&&desti.classList.contains("nom")) return mostraZona(ZONES.find(z=>z.nom===g.dataset.zona));
 const q=aMapa(ev.clientX,ev.clientY); let mes=null, d=Math.max(11,22/q.k);
 for(const o of seientsSvg.values()){ const e=Math.hypot(o.x-q.x,o.y-q.y); if(e<d){ d=e; mes=o; } }
 if(!mes) return tancaSeient();
 const petit=P*q.k<28, seva=partit&&triada&&mes.e&&mes.e.nom===triada.nom; // de lluny, el primer toc només acosta el mapa
 if(!seva) mostraSeient(mes);
 else { tancaSeient(); if(petit) avisa("Ara toca els seients per marcar-los"); else posa([mes.k],!haVingut(mes.k)); }
 if(petit) vola({x:mes.x,y:mes.y,w:mida().W/PROP});
}
function anima(e){ e.classList.remove("entra"); void e.offsetWidth; e.classList.add("entra"); }
function mostraSeient(o){
 if(tocat) tocat.c.classList.remove("tocat"); tocat=o; o.c.classList.add("tocat");
 const l=o.e&&o.e.llocs.find(l=>l.zona===o.zona&&l.fila===o.f&&l.seients.includes(o.s)), nom=l&&l.noms[l.seients.indexOf(o.s)];
 $("fitxa-lloc").textContent=(o.zona==="Fila 0"?`Fila 0 · ${o.f}`:`${o.zona} · Fila ${o.f}`)+` · Seient ${o.s}`;
 $("fitxa-qui").textContent=o.e?"":"Sense titular a les dades"; $("fitxa-qui").hidden=!!o.e;
 $("fitxa-empresa").textContent=o.e?o.e.nom+(nom?` (${nom})`:""):""; $("fitxa-empresa").hidden=!o.e; $("fitxa-tic").hidden=!o.e||!partit; refresca(); $("llegenda").hidden=true; $("fitxa").hidden=false; anima($("fitxa"));
}
function tancaSeient(){ if(tocat) tocat.c.classList.remove("tocat"); tocat=null; $("fitxa").hidden=true; $("llegenda").hidden=false; }
{
 const m=$("mapa-marc"), dits=new Map(); let mogut=false, ini=null, desti=null, vx=0, vy=0, abans=0, roda=0;
 m.addEventListener("pointerdown",ev=>{ if(ev.button||ev.target.closest("#controls")) return; $("cerca").blur(); cancelAnimationFrame(anim); meta=null; vx=vy=0;
  if(!dits.size){ mogut=false; ini={x:ev.clientX,y:ev.clientY}; desti=ev.target; } else mogut=true;
  dits.set(ev.pointerId,{x:ev.clientX,y:ev.clientY}); abans=ev.timeStamp; m.setPointerCapture(ev.pointerId); });
 m.addEventListener("pointermove",ev=>{ const a=dits.get(ev.pointerId); if(!a) return; const n={x:ev.clientX,y:ev.clientY};
  if(dits.size===1){ if(!mogut&&Math.hypot(n.x-ini.x,n.y-ini.y)<9) return; mogut=true; const k=mida().W/cam.w, dt=Math.max(1,ev.timeStamp-abans);
   vx=vx*.6+(n.x-a.x)/dt*.4; vy=vy*.6+(n.y-a.y)/dt*.4; abans=ev.timeStamp;
   aplica({...cam,x:cam.x-(n.x-a.x)/k,y:cam.y-(n.y-a.y)/k},true); }
  else if(dits.size===2){ const b=[...dits].find(([id])=>id!==ev.pointerId)[1], k=mida().W/cam.w; vx=vy=0;
   aplica({...cam,x:cam.x-(n.x-a.x)/2/k,y:cam.y-(n.y-a.y)/2/k},true);
   amplia(Math.hypot(a.x-b.x,a.y-b.y)/Math.max(1,Math.hypot(n.x-b.x,n.y-b.y)),(n.x+b.x)/2,(n.y+b.y)/2); }
  dits.set(ev.pointerId,n); });
 // En deixar anar el dit, el mapa continua una mica i frena.
 const llisca=()=>{ let t0=performance.now(); const pas=t=>{ const dt=Math.min(40,Math.max(0,t-t0)), k=mida().W/cam.w, f=Math.exp(-dt/220); t0=t;
   const viu=Math.hypot(vx,vy)>.03; aplica({...cam,x:cam.x-vx*dt/k,y:cam.y-vy*dt/k},viu); vx*=f; vy*=f; if(viu) anim=requestAnimationFrame(pas); };
  anim=requestAnimationFrame(pas); };
 const deixa=ev=>{ if(!dits.delete(ev.pointerId)) return; if(ev.type==="pointerup"&&!mogut) { aplica(cam); return toca(ev,desti); }
  if(dits.size) return; if(ev.timeStamp-abans<60&&Math.hypot(vx,vy)>.15&&!sencer) llisca(); else aplica(cam); };
 m.addEventListener("pointerup",deixa); m.addEventListener("pointercancel",deixa);
 m.addEventListener("wheel",ev=>{ ev.preventDefault(); amplia(Math.exp(limita(ev.deltaY,-120,120)*.002),ev.clientX,ev.clientY); clearTimeout(roda); roda=setTimeout(()=>aplica(cam),120); },{passive:false});
 const boto=f=>()=>vola({...cam,w:limita(cam.w*f,mida().W/5,wTot())});
 $("mes").addEventListener("click",boto(1/1.7)); $("menys").addEventListener("click",boto(1.7)); $("tot").addEventListener("click",()=>tot());
 $("fitxa-tanca").addEventListener("click",tancaSeient);
 $("fitxa-empresa").addEventListener("click",()=>{ if(tocat&&tocat.e){ $("cerca").value=""; tria(tocat.e,false); } });
 new ResizeObserver(()=>{ if(m.clientWidth){ cancelAnimationFrame(anim); const c=meta||cam; meta=null; c.w>=wAnt-.5?tot(false):aplica(c); wAnt=wTot(); } }).observe(m);
}

/* ---------- Cerca i fitxa ---------- */
function onEs(l){
 if(!l.fila) return "Tota la zona";
 if(!l.seients.length) return `Fila ${l.fila}`;
 return `Fila ${l.fila}, ${l.seients.length>1?"seients":"seient"} `+trams(l.seients);
}
const assist=e=>e.llocs.reduce((a,l)=>a+l.assistents,0);
const txtAssist=n=>n?plural(n,"seient","seients"):"Seients per confirmar";
function llista(items,buit){
 if(!items.length) return el("p",{className:"total",textContent:buit});
 return el("ul",{id:"llista"},...items.map(({e,sub})=>{ const b=el("button",{type:"button"},el("b",{textContent:e.nom}),el("span"));
  b.posaAlDia=()=>{ const d=esDesada(e); b.lastChild.textContent=(d?"✓ Desat · ":"")+(sub||resum(e)); b.lastChild.className=d?"desada":""; }; b.posaAlDia(); b.addEventListener("click",()=>tria(e)); return el("li",{},b); }));
}
const resum=e=>{ const cl=partit?clausDe(e):[]; return `${cl.length?`${compta(cl)} de ${cl.length} han vingut`:txtAssist(assist(e))} · ${[...new Set(e.llocs.map(l=>l.zona))].join(", ")}`; };
function busca(){
 const q=norm($("cerca").value); $("neteja").hidden=!$("cerca").value&&!$("app").classList.contains("escrivint");
 triada=null; $("app").classList.remove("oberta"); marca([]); tancaSeient();
 const res=[];
 for(const e of empreses){ const n=norm(e.nom);
  if(!q||n.includes(q)){ res.push({e,p:!q?0:n.startsWith(q)?0:(" "+n).includes(" "+q)?1:2}); continue; }
  const p=e.llocs.flatMap(l=>l.noms).find(x=>norm(x).includes(q)); if(p) res.push({e,sub:`Assistent: ${p}`,p:3});
 }
 res.sort((a,b)=>a.p-b.p);
 $("contingut").replaceChildren(llista(res,q?"No hi ha cap empresa ni assistent amb aquest nom. Prova només amb les primeres lletres.":"Encara no hi ha empreses. Afegeix-les des d'«Opcions», a la pantalla de partits."));
 refresca(); return res;
}
// Els tics es desen a l'instant. «Desa» apunta que l'empresa ja està feta i torna a la llista.
function accions(e){
 const tots=boto("",ev=>marcaTots(e,ev,compta(clausDe(e))<clausDe(e).length)), fet=boto("Desa",()=>desaEmpresa(e),"principal"); tots.id="tots";
 return el("div",{className:"accions"},tots,fet);
}
function desaEmpresa(e){
 const cl=clausDe(e), n=compta(cl); posaDesada(e,true); posa([],true); $("cerca").value=""; busca(); $("contingut").scrollTop=0; tot();
 if(desaLocal(CLAU_A+partit.id,assistDe(partit.id))) avisa(`Desat. ${e.nom}: ${n} de ${cl.length}`);
}
// Marca o desmarca de cop tots els seients d'una empresa. En desmarcar-los, queda com si encara no s'hi hagués passat llista.
let ultimTots=-1e4;
function marcaTots(e,ev,val){
 if(ev.timeStamp-ultimTots<600) return; ultimTots=ev.timeStamp; // un doble toc no ho desfà
 const p=partit, ks=clausDe(e).map(c=>c.k), abans=ks.filter(haVingut), desada=esDesada(e);
 if(!val) posaDesada(e,false); posa(ks,val);
 if(abans.length) avisa(`${val?"Tots marcats":"Tots desmarcats"}: ${e.nom}`,10000,["Desfés",()=>{
  if(partit!==p) return; posaDesada(e,desada); posa(ks.filter(k=>!abans.includes(k)),false); posa(abans,true); }]);
}
// Els seients d'una fila, com a botons: un toc marca que ha vingut i un altre ho desfà.
function filaSeients(l){
 const cl=l.seients.map((s,i)=>({k:l.zona+"|"+l.fila+"|"+s,s,nom:l.noms[i]||""})), n=el("span"); n.dataset.compta=cl.map(c=>c.k).join(";");
 return el("div",{className:"fila-seients"},el("p",{className:"on"},`Fila ${l.fila}`,n),el("div",{className:"seients"+(cl.some(c=>c.nom)?" amb-nom":"")},...cl.map(c=>{
  const i=el("input",{type:"checkbox",ariaLabel:`Fila ${l.fila}, seient ${c.s}${c.nom?", "+c.nom:""}`}); i.dataset.k=c.k;
  i.addEventListener("change",()=>posa([c.k],i.checked)); return el("label",{className:"seient"},i,el("span",{},c.s,c.nom?el("small",{textContent:c.nom}):null)); })));
}
function veure(ls){ const b=el("button",{type:"button",className:"al-mapa",textContent:"Veure al mapa"}); b.addEventListener("click",()=>{ tancaSeient(); enquadra(ls.flatMap(seientsDe)); }); return b; }
function tria(e,sencerMapa=true){
 const q=norm($("cerca").value), perNom=q&&!norm(e.nom).includes(q);
 triada=e; if(!perNom) $("cerca").value=e.nom; $("neteja").hidden=false; $("cerca").blur();
 $("app").classList.remove("escrivint"); $("app").classList.add("oberta");
 const zones=new Map(); for(const l of e.llocs){ if(!zones.has(l.zona)) zones.set(l.zona,[]); zones.get(l.zona).push(l); }
 const passa=partit&&clausDe(e).length;
 $("contingut").replaceChildren(...[el("h2",{textContent:e.nom}),el("p",{className:"total",id:"total",textContent:txtAssist(assist(e))}),passa?accions(e):null,passa?el("div",{className:"ajuda"},el("p",{textContent:"Toca els seients que han vingut."}),Object.assign(boto("",ev=>marcaTots(e,ev,false)),{id:"alguns"})):null,
  ...[...zones].map(([nom,ls])=>{ const d=descDe(nom);
   const noms=ls.flatMap(l=>l.noms.map((n,i)=>({n,on:l.fila&&l.seients[i]?`Fila ${l.fila} · ${l.seients[i]}`:""})));
   return el("section",{className:"lloc"},el("header",{},el("h3",{textContent:nom}),ls[0].alMapa?veure(ls):null),...ls.map(l=>passa&&l.alMapa&&l.fila&&l.seients.length?filaSeients(l):el("p",{className:"on",textContent:onEs(l)})),
    d?el("p",{className:"desc",textContent:d}):null, ls[0].alMapa?null:el("p",{className:"desc",textContent:"Aquesta zona no és al mapa."}),
    noms.length&&!passa?el("ul",{},...noms.map(x=>el("li",{className:perNom&&norm(x.n).includes(q)?"trobat":""},el("span",{textContent:x.n}),el("span",{textContent:x.on})))):null); })].filter(Boolean)); refresca();
 $("contingut").scrollTop=0; anima($("contingut")); marca(e.llocs);
 if(sencerMapa){ tancaSeient(); tot(); }
}
function mostraZona(z){
 $("cerca").value=""; busca();
 $("app").classList.remove("escrivint"); $("neteja").hidden=false; $("contingut").scrollTop=0;
 const dins=empreses.filter(e=>e.llocs.some(l=>l.zona===z.nom)).map(e=>({e,sub:e.llocs.filter(l=>l.zona===z.nom).map(onEs).join(" · ")}));
 $("contingut").replaceChildren(el("h2",{textContent:z.nom}),el("p",{className:"total",textContent:descDe(z.nom)}),llista(dins,"Cap empresa en aquesta zona."));
 marca([{zona:z.nom,alMapa:true,tota:true}]); enquadra(seientsDe({zona:z.nom}));
}
$("cerca").addEventListener("input",busca);
$("cerca").addEventListener("focus",()=>{ $("app").classList.add("escrivint"); $("neteja").hidden=false; $("cerca").select(); });
$("cerca").addEventListener("keydown",ev=>{ if(ev.key==="Enter"&&!triada){ const r=busca(); if(r.length&&$("cerca").value.trim()) tria(r[0].e); } });
$("neteja").addEventListener("click",()=>{ $("cerca").value=""; $("cerca").blur(); $("app").classList.remove("escrivint"); busca(); tot(); });

/* ---------- Diàleg de partits ---------- */
let editant=null, opcions=false; // «opcions» mostra el que només fa servir qui porta l'app
const compara=(a,b)=>(a.data+(a.hora||"")).localeCompare(b.data+(b.hora||""));
function boto(t,f,c){ const b=el("button",{type:"button",className:c||""},t); b.addEventListener("click",f); return b; }
function mostraPartits(){
 const d=avui(), t=[...P0.llista].sort(compara), futurs=t.filter(p=>p.data>=d), passats=t.filter(p=>p.data<d).reverse(), prox=futurs[0];
 const quants=p=>Object.keys(assistDe(p.id).vinguts).length, veureResum=p=>boto("Resum",()=>mostraResum(p));
 const fila=p=>{ const n=quants(p); return el("div",{className:"partit"},boto(el("span",{style:"display:contents"},escut(p),el("span",{},el("b",{textContent:p.rival}),el("small",{textContent:dataText(p)+(n?` · ${plural(n,"assistent","assistents")}`:"")}))),()=>triaPartit(p),"anar"),n?veureResum(p):null,opcions?boto("Canvia",()=>formulari(p)):null); };
 const peu=opcions?[boto("Afegeix un partit",()=>formulari(null)),boto("Canvia les empreses",obreDades),boto("Mapa sense partit",()=>triaPartit(null)),boto("Reinicia l'assistència",obreReinicia),boto("Amaga les opcions",()=>{ opcions=false; mostraPartits(); })]:[boto("Opcions",()=>{ opcions=true; mostraPartits(); $("partits").scrollTop=1e6; },"discret")];
 const res=prox?futurs.slice(1):[];
 const falta=estat.csv?null:el("div",{className:"falta"},el("b",{textContent:"Primer, carrega les empreses"}),el("p",{textContent:"Obre l'Excel d'abonaments o el fitxer reduït. L'app només guarda el nom de l'empresa i el seient: ni DNI, ni telèfons, ni correus."}),boto("Obre el fitxer",()=>$("fitxer-inicial").click(),"principal"));
 $("partits").replaceChildren(...[nova?avisVersio():null,prox?el("div",{id:"proper"},el("div",{},el("p",{textContent:prox.data===d?"Partit d'avui":"Pròxim partit a casa"}),
   el("div",{className:"duel"},el("span",{className:"escut nostre"},el("img",{src:LOGO,alt:"Força Lleida"})),el("b",{textContent:"–"}),escut(prox)),
   el("h1",{textContent:prox.rival}),el("p",{textContent:dataText(prox,{weekday:"long",day:"numeric",month:"long"})+(quants(prox)?` · ${plural(quants(prox),"assistent","assistents")}`:"")}),
   el("div",{className:"botons"},boto("Passa llista",()=>triaPartit(prox),"entrar"),veureResum(prox),opcions?boto("Canvia",()=>formulari(prox)):null))):null,
  el("div",{},falta,res.length?el("h2",{textContent:"Altres partits"}):null,res.length?el("div",{className:"grup"},...res.map(fila)):null,
   passats.length?el("details",{open:!prox},el("summary",{},"Partits jugats",el("span",{textContent:passats.length})),el("div",{className:"grup"},...passats.map(fila))):null,
   Comparteix.actiu?el("p",{id:"xarxa",className:"nota",role:"status"}):null,el("div",{className:"botons peu"},...peu))].filter(Boolean));
 $("partits").classList.remove("fora"); $("app").inert=true; segueix(); repassa(); miraVersio(); if($("xarxa")&&Comparteix.connectat) mostraXarxa();
}
function formulari(p){
 editant=p; const f=$("partit-form"); f.reset(); if(p) for(const k of ["rival","data","hora"]) f.elements[k].value=p[k]||"";
 $("form-titol").textContent=p?"Canvia el partit":"Afegeix un partit"; $("form-desa").textContent=p?"Desa els canvis":"Afegeix";
 $("form-esborra").hidden=!p; $("form-esborra").textContent="Esborra el partit"; $("partit-dlg").showModal();
}
// Redueix l'escut a 160 px perquè ocupi poc.
async function llegeixEscut(f){ const u=URL.createObjectURL(f); try{ const i=new Image(); i.src=u; await i.decode(); const w=i.naturalWidth||160, h=i.naturalHeight||160, k=160/Math.max(w,h), c=el("canvas",{width:Math.round(w*k),height:Math.round(h*k)}); c.getContext("2d").drawImage(i,0,0,c.width,c.height); return c.toDataURL("image/png"); }finally{ URL.revokeObjectURL(u); } }
$("partit-boto").addEventListener("click",()=>{ $("partits").scrollTop=0; mostraPartits(); });
$("form-cancela").addEventListener("click",()=>$("partit-dlg").close());
$("partit-form").addEventListener("submit",async ev=>{ ev.preventDefault(); const f=ev.target.elements, d={rival:f.rival.value.trim(),data:f.data.value,hora:f.hora.value}; if(!d.rival) return;
 if(f.escut.files[0]) try{ d.escut=await llegeixEscut(f.escut.files[0]); }catch(e){ avisa("No he pogut obrir aquesta imatge."); return; }
 else if(editant&&norm(editant.rival)!==norm(d.rival)) d.escut=undefined;
 if(editant) Object.assign(editant,d,{editat:true}); else P0.llista.push({id:"p"+Date.now().toString(36),...d});
 if(!desaLocal(CLAU_P,P0)) avisa(NO_DESA,6000); $("partit-dlg").close(); mostraPartits(); });
$("form-esborra").addEventListener("click",()=>{ const b=$("form-esborra"), p=editant, n=Object.keys(assistDe(p.id).vinguts).length;
 if(!b.dataset.segur){ b.dataset.segur=1; b.textContent=n?`Segur? S'esborrarà l'assistència (${n})`:"Segur? Torna-ho a tocar"; setTimeout(()=>{ delete b.dataset.segur; b.textContent="Esborra el partit"; },4000); return; }
 delete b.dataset.segur; P0.llista=P0.llista.filter(x=>x!==p); P0.esborrats.push(p.id); memoria.delete(p.id); esborraLocal(CLAU_A+p.id);
 desaLocal(CLAU_P,P0); $("partit-dlg").close(); mostraPartits(); });
$("fitxa-tic").firstChild.addEventListener("change",ev=>{ if(tocat&&partit) posa([tocat.k],ev.target.checked); });

/* ---------- Gestió de dades ---------- */
async function baixa(nom,text,tipus){
 const b=text instanceof Blob?text:new Blob([text],{type:tipus});
 if(window.CaixaNativa){ const u=await new Promise((ok,ko)=>{ const f=new FileReader(); f.onload=()=>ok(f.result); f.onerror=ko; f.readAsDataURL(b); }); CaixaNativa.desaFitxer(nom,b.type,u.slice(u.indexOf(",")+1)); return; }
 // A l'iPhone, una app de la pantalla d'inici no té baixades: s'obre el menú de compartir, amb «Desa a Fitxers», WhatsApp o correu.
 if(navigator.standalone){ const f=new File([b],nom,{type:b.type}); if(navigator.canShare&&navigator.canShare({files:[f]})){ try{ await navigator.share({files:[f]}); }catch(e){ if(e.name!=="AbortError") avisa("No s'ha pogut compartir. Torna-ho a provar.",5000); } return; } }
 const a=el("a",{href:URL.createObjectURL(b),download:nom}); document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),5000); }
function informe(t){ $("informe").hidden=!t; $("informe").textContent=t||""; if(t) $("informe").scrollIntoView({block:"nearest"}); }
function obreDades(){
 $("text").value=estat.csv; informe("");
 $("zones").replaceChildren(...ZONES.map(z=>{ const t=el("textarea",{value:descDe(z.nom)}); t.dataset.zona=z.nom; return el("label",{},z.nom,t); }));
 $("dades-dlg").showModal();
}
$("resum-boto").addEventListener("click",()=>mostraResum(partit));
$("resum-dlg").addEventListener("close",()=>{ resumit=null; alsPartits()?refrescaPartits():segueix(); });
$("resum-tanca").addEventListener("click",()=>$("resum-dlg").close());
$("tanca").addEventListener("click",()=>$("dades-dlg").close());
$("obre-fitxer").addEventListener("click",()=>$("fitxer").click());
$("fitxer").addEventListener("change",async()=>{ const f=$("fitxer").files[0]; if(f) await llegeixFitxer(f); });
async function llegeixFitxer(f){
 const b=await f.arrayBuffer(); $("fitxer").value=$("fitxer-inicial").value=""; let t, files;
 if(new Uint8Array(b,0,Math.min(2,b.byteLength)).join()==="80,75"){
  try{ files=await llegeixXlsx(b); }catch(e){ informe("No he pogut llegir aquest Excel. Desa'l com a .xlsx o CSV i torna-ho a provar."); return false; }
  t=files.map(r=>r.map(c=>/[;"\n]/.test(c)?'"'+c.replace(/"/g,'""')+'"':c).join(";")).join("\n");
 }else{ try{ t=new TextDecoder("utf-8",{fatal:true}).decode(b); }catch(e){ t=new TextDecoder("windows-1252").decode(b); } }
 $("text").value=t; const n=converteix();
 informe((n==null?"Fitxer obert.":`Fitxer obert. He deixat fora ${plural(n,"seient","seients")} d'altres zones.`)+" Prem «Desa les dades» per fer-lo servir.");
 return true;
}
$("baixa-csv").addEventListener("click",()=>baixa("seients-empreses.csv","\ufeff"+$("text").value.replace(/\r?\n/g,"\r\n"),"text/csv"));
function converteix(){ const fs=separa($("text").value).files.map(x=>x.f), r=fs.length?deAbonaments(fs):null; if(!r) return null; $("text").value=r.csv; return r.fora; }
function desa(){
 converteix();
 const csv=$("text").value, r=llegeix(csv);
 if(!r.empreses.length){ informe("No s'ha desat res.\n"+r.avisos.join("\n")); return false; }
 const descripcions={}; for(const t of $("zones").querySelectorAll("textarea")){ const z=zonaDe(t.dataset.zona); if(t.value.trim()!==z.desc) descripcions[z.nom]=t.value.trim(); }
 estat={descripcions,csv,versio:EMPRESES.versio};
 const guardat=desaLocal(CLAU,estat);
 carrega();
 informe(`${guardat?"Desat":"Carregat, però no s'ha pogut desar"}: ${plural(r.empreses.length,"empresa","empreses")}, ${plural(r.empreses.reduce((a,e)=>a+assist(e),0),"seient","seients")}.`+(r.avisos.length?"\n\nRevisa això:\n"+r.avisos.join("\n"):""));
 return true;
}
$("desa").addEventListener("click",desa);
let segurOriginals=0;
$("originals").addEventListener("click",()=>{ const b=$("originals"); if(!segurOriginals){ b.textContent="Segur? Es perdran els canvis fets aquí"; segurOriginals=setTimeout(()=>{ segurOriginals=0; b.textContent="Recupera les empreses de l'app"; },5000); return; } esborraLocal(CLAU); location.reload(); });

function carrega(){
 empreses=llegeix(csvDe(partit)).empreses;
 dibuixa(); $("cerca").value=""; busca();
}
/* ---------- Reiniciar l'assistència d'un partit ---------- */
let perReiniciar=null; // partit triat, pendent de confirmar
const nVinguts=p=>Object.keys(assistDe(p.id).vinguts).length;
const teMarques=p=>nVinguts(p)>0||Object.keys(assistDe(p.id).desats).length>0;
function obreReinicia(){
 pintaReinicia(null); $("reinicia-dlg").showModal();
 Comparteix.posaAlDia(P0.llista.map(p=>p.id)); // si un altre dispositiu ha marcat algun partit, haCanviat refà la llista
}
function pintaReinicia(p){
 perReiniciar=p; const d=avui(), tanca=boto("Tanca",()=>$("reinicia-dlg").close());
 if(p){
  const n=nVinguts(p), altres=!Comparteix.actiu?"":Comparteix.connectat?" També s'esborrarà dels altres dispositius.":" Ara no hi ha connexió: dels altres dispositius s'esborrarà quan torni.";
  $("reinicia-cos").replaceChildren(el("div",{className:"avis-partit"},escut(p),el("p",{},el("b",{textContent:p.rival}),dataText(p))),
   el("p",{textContent:`S'esborrarà tota l'assistència d'aquest partit (${plural(n,"assistent","assistents")}).${altres}`}),
   el("div",{className:"botons"},boto("Sí, reinicia",()=>reinicia(p),"perill"),boto("Enrere",()=>pintaReinicia(null))));
  return;
 }
 const amb=[...P0.llista].filter(teMarques).sort(compara), futurs=amb.filter(p=>p.data>=d), ordre=[...futurs.slice(0,1),...amb.filter(p=>p.data<d).reverse(),...futurs.slice(1)];
 $("reinicia-cos").replaceChildren(...(ordre.length?[el("p",{textContent:"Tria el partit que vols tornar a començar."}),...ordre.map(p=>el("div",{className:"partit"},
   boto(el("span",{style:"display:contents"},escut(p),el("span",{},el("b",{textContent:p.rival}),el("small",{textContent:`${dataText(p)} · ${plural(nVinguts(p),"assistent","assistents")}`}))),()=>pintaReinicia(p),"anar")))]
  :[el("p",{textContent:"Encara no s'ha passat llista en cap partit."})]),el("div",{className:"botons"},tanca));
}
function reinicia(p){
 const a=assistDe(p.id), abans={vinguts:a.vinguts,desats:a.desats};
 a.vinguts={}; a.desats={}; Comparteix.reinicia(p.id,abans); if(!desaLocal(CLAU_A+p.id,a)) avisa(NO_DESA,6000);
 $("reinicia-dlg").close(); haCanviat(p.id);
 avisa(`Assistència reiniciada: ${p.rival}`,10000,["Desfés",()=>{
  for(const [lletra,camp] of [["s|","vinguts"],["d|","desats"]]) for(const k in abans[camp]){ a[camp][k]=1; Comparteix.anota(p.id,lletra+k); }
  desaLocal(CLAU_A+p.id,a); haCanviat(p.id); }]);
}
/* ---------- Actualitzacions ----------
   L'app mira si n'hi ha una de publicada, la baixa i la passa a Android, que demana confirmació i comprova la signatura. */
let nova=null, mirat=0;
async function miraVersio(){
 if(!window.CaixaNativa||!CaixaNativa.versio||nova||Date.now()-mirat<600000) return; mirat=Date.now();
 nova=await Comparteix.versioNova(CaixaNativa.versio()); if(nova&&alsPartits()&&!document.querySelector("dialog[open]")) refrescaPartits();
}
function avisVersio(){
 const b=boto("Actualitza",async()=>{
  b.disabled=true; b.textContent="Baixant…";
  try{ const apk=await Comparteix.apk(); if(!apk) throw Error("buit"); CaixaNativa.instala(apk); b.textContent="Actualitza"; }
  catch(e){ b.textContent="Torna-ho a provar"; avisa("No s'ha pogut baixar. Comprova la connexió.",5000); }
  b.disabled=false; },"principal");
 return el("div",{id:"versio-nova",role:"status"},el("p",{},el("b",{textContent:"Hi ha una versió nova de l'app"}),el("span",{textContent:"No perdràs res del que has desat."})),b);
}
/* ---------- Arrencada ---------- */
$("fitxer-inicial").addEventListener("change",async()=>{ const f=$("fitxer-inicial").files[0]; if(!f) return;
 $("zones").replaceChildren(); const ok=await llegeixFitxer(f)&&desa(); mostraPartits(); avisa(ok?$("informe").textContent.split("\n")[0]+" Ja pots esborrar el fitxer del dispositiu.":$("informe").textContent,8000); });
function arrenca(){
 const g=llegeixLocal(CLAU);
 // Una versió nova de l'app porta empreses noves i substitueix les que hi hagués.
 estat=g&&g.versio===EMPRESES.versio?g:{descripcions:g?g.descripcions:{},csv:EMPRESES.csv,versio:EMPRESES.versio}; P0={llista:[],esborrats:[],...llegeixLocal(CLAU_P)};
 // El calendari de l'app s'actualitza sol, menys els partits canviats a mà.
 for(const p of PARTITS){ const i=P0.llista.findIndex(x=>x.id===p.id);
  if(i<0){ if(!P0.esborrats.includes(p.id)) P0.llista.push({...p}); } else if(!P0.llista[i].editat) P0.llista[i]={...p};  }
 Comparteix.engega(P0.llista.map(p=>p.id),haCanviat,mostraXarxa);
 carrega(); mostraPartits();
}
// Botó «enrere» d'Android. Torna false quan ja no queda res per tancar.
window.enrere=()=>{ const d=document.querySelector("dialog[open]"); if(d){ d.close(); return true; }
 if(!$("partits").classList.contains("fora")){ if(!opcions) return false; opcions=false; mostraPartits(); return true; }
 if(tocat){ tancaSeient(); return true; } if($("cerca").value||triada){ $("neteja").click(); return true; } mostraPartits(); return true; };
arrenca();
{ const i=$("inici"); i.addEventListener("pointerdown",()=>i.classList.add("surt"));
  i.addEventListener("animationend",ev=>{ if(ev.target===i) i.remove(); }); setTimeout(()=>i.remove(),3000); }
