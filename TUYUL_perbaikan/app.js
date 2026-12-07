(()=>{"use strict";
const $=id=>document.getElementById(id), KEY="tuyul_history_v2";
const state={current:null,tab:"4D"};
const pad=(n,w)=>String(n).padStart(w,"0"), sum=a=>a.reduce((x,y)=>x+y,0), avg=a=>a.length?sum(a)/a.length:0;
function parse(raw){
  // Terima satu angka per baris maupun angka yang dipisahkan spasi/koma/titik koma.
  // Token tetap berupa string agar nol di depan tidak hilang.
  const a=raw.trim().split(/[\s,;]+/).filter(Boolean);
  if(a.length!==30&&a.length!==31)throw Error(`Data terbaca ${a.length} angka. Masukkan tepat 30 atau 31 angka 4 digit.`);
  const i=a.findIndex(x=>!/^[0-9]{4}$/.test(x));
  if(i>=0)throw Error(`Angka ke-${i+1} (${a[i]}) harus tepat 4 digit. Contoh: 0728.`);
  return a;
}
const logp=(counts,d,alpha=1)=>(Math.log((counts[d]+alpha)/(sum(counts)+counts.length*alpha)));
function features(data,w){
 const seq=data.map(x=>x.slice(4-w)),n=seq.length,pos=Array.from({length:w},()=>Array(10).fill(0));
 const recent=Array.from({length:w},()=>Array(10).fill(0)),trans=Array.from({length:w},()=>Array.from({length:10},()=>Array(10).fill(0)));
 const pairs=Array.from({length:w},()=>Array(100).fill(0)),trips=Array.from({length:w},()=>Array(1000).fill(0)),all=Array(10).fill(0);
 seq.forEach((s,i)=>{for(let p=0;p<w;p++){let d=+s[p];pos[p][d]++;all[d]++;if(i>=n-8)recent[p][d]++;if(i>0)trans[p][+seq[i-1][p]][d]++;if(p<w-1)pairs[p][+(s[p]+s[p+1])]++;if(p<w-2)trips[p][+(s[p]+s[p+1]+s[p+2])]++;}});
 const entropy=pos.map(c=>{let t=sum(c);return -c.reduce((z,v)=>v?z+(v/t)*Math.log2(v/t):z,0);});
 const autocorr=seq.map((s,i)=>i?[...s].filter((c,p)=>c===seq[i-1][p]).length/w:0),lag=avg(autocorr.slice(1));
 const exp=Array.from({length:w},(_,p)=>{let v=0,alpha=.35;seq.forEach((s,i)=>v=i===0?+s[p]:alpha*(+s[p])+(1-alpha)*v);return v;});
 return {seq,n,pos,recent,trans,pairs,trips,entropy,lag,exp,all};
}
function score(s,f,w){
 let parts=Array(12).fill(0),last=f.seq[f.n-1];
 for(let p=0;p<w;p++){
  const d=+s[p],prev=+last[p],pc=f.pos[p],rc=f.recent[p],tc=f.trans[p][prev];
  parts[0]+=logp(f.all,d);parts[1]+=logp(pc,d);parts[2]+=logp(tc,d);parts[3]+=logp(pc,d,1.5);
  parts[4]+=logp(rc,d);parts[5]+=-Math.abs(d-f.exp[p])/9;parts[6]+=logp(tc,d,.75);
  if(p<w-1)parts[7]+=Math.log((f.pairs[p][+(s[p]+s[p+1])]+1)/(f.n+100));
  if(p<w-2)parts[8]+=Math.log((f.trips[p][+(s[p]+s[p+1]+s[p+2])]+1)/(f.n+1000));
  parts[9]+=logp(pc,d)*(1+(1-f.entropy[p]/Math.log2(10))*.15);parts[10]+=(d===prev?f.lag:-f.lag/9);
 }
 parts[11]=parts.slice(0,6).reduce((a,b)=>a+b,0)/6;
 const weights=[.08,.12,.10,.10,.12,.08,.08,.10,.06,.05,.04,.07];
 return parts.reduce((a,v,i)=>a+v*weights[i],0);
}
function generate(data,w){const f=features(data,w),out=[];for(let i=0;i<10**w;i++){let s=pad(i,w);out.push({number:s,score:score(s,f,w)});}out.sort((a,b)=>b.score-a.score||a.number.localeCompare(b.number));return out.slice(0,10).map((x,i)=>({...x,rank:i+1}));}
function walk(data){const hit={4:0,3:0,2:0},tr={4:0,3:0,2:0};for(let i=12;i<data.length;i++){let train=data.slice(0,i);for(const w of [4,3,2]){let top=generate(train,w).map(x=>x.number),target=data[i].slice(4-w);tr[w]++;if(top.includes(target))hit[w]++;}}return {hit,tr};}
function analyze(data){
 const r4=generate(data,4),r3=generate(data,3),r2=generate(data,2);
 const blend=(ind,suf)=>{const m=new Map();ind.forEach((x,i)=>m.set(x.number,.55/(i+1)));suf.forEach((x,i)=>m.set(x.number,(m.get(x.number)||0)+.45/(i+1)));return [...m].map(([number,score])=>({number,score})).sort((a,b)=>b.score-a.score||a.number.localeCompare(b.number)).slice(0,10).map((x,i)=>({...x,rank:i+1}));};
 const suffix3=r4.map(x=>({number:x.number.slice(1)})),suffix2=r4.map(x=>({number:x.number.slice(2)}));
 data.forEach(x=>{suffix3.push({number:x.slice(1)});suffix2.push({number:x.slice(2)});});
 const uniq=a=>[...new Map(a.map(x=>[x.number,x])).values()];
 return {id:Date.now()+"_"+Math.random().toString(36).slice(2,7),data,created:new Date().toISOString(),results:{"4D":r4,"3D":blend(r3,uniq(suffix3)),"2D":blend(r2,uniq(suffix2))},test:walk(data)};
}
function hist(){try{return JSON.parse(localStorage.getItem(KEY)||"[]")}catch{return [];}}
function persist(r){const h=hist();h.unshift(r);localStorage.setItem(KEY,JSON.stringify(h.slice(0,50)));renderHistory();}
function render(tab){state.tab=tab;document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));const a=state.current?.results[tab]||[];$("numberResults").innerHTML=a.map(x=>`<div class="num"><span class="rank">#${x.rank}</span><strong>${x.number}</strong></div>`).join("");}
function display(r){state.current=r;$("resultCard").classList.remove("hidden");$("diagnosticCard").classList.remove("hidden");$("resultMeta").textContent=`${r.data.length} DATA • ${new Date(r.created).toLocaleString("id-ID")}`;render("4D");const t=r.test;$("metrics").innerHTML=[4,3,2].map(w=>`<div><span class="muted">${w}D cocok dalam uji</span><b>${t.hit[w]} / ${t.tr[w]}</b></div>`).join("");$("backtestText").textContent=`Walk-forward memakai ${t.tr[4]} langkah uji.\nSampel sangat kecil; hasil ini deskriptif, bukan bukti kemampuan memprediksi. Jika semua angka seragam dan independen, 10 kandidat acak secara teori cocok sekitar 0,1% untuk 4D, 1% untuk 3D, dan 10% untuk 2D per percobaan.`;}
function renderHistory(){let h=hist();$("historyList").innerHTML=h.length?h.map((r,i)=>`<div class="history-item"><div class="history-top"><div><b>${new Date(r.created).toLocaleString("id-ID")}</b><div class="muted">${r.data.length} data • Top: ${r.results["4D"][0].number} / ${r.results["3D"][0].number} / ${r.results["2D"][0].number}</div></div><span class="pill">TERSIMPAN</span></div><div class="history-actions"><button class="secondary smallbtn" data-open="${i}">BUKA</button><button class="secondary smallbtn" data-use="${i}">PAKAI DATA LAMA</button><button class="secondary smallbtn" data-copy="${i}">SALIN DATA</button></div></div>`).join(""):"Belum ada riwayat tersimpan.";}
function copy(text){if(navigator.clipboard?.writeText)return navigator.clipboard.writeText(text).then(()=>alert("Berhasil disalin.")).catch(()=>fallback(text));fallback(text);}
function fallback(text){const t=document.createElement("textarea");t.value=text;document.body.append(t);t.select();try{document.execCommand("copy");alert("Berhasil disalin.");}catch{alert("Salin otomatis tidak didukung. Data sudah dipilih; salin secara manual.");}t.remove();}
function copyResult(){if(!state.current)return;let r=state.current.results;copy(["TUYUL — HASIL ANALISA","Skor pola historis, bukan kepastian.","",...["4D","3D","2D"].flatMap(k=>[k,...r[k].map(x=>x.number),""])].join("\n"));}
$("analyzeBtn").addEventListener("click",()=>{try{$("inputError").textContent="";const d=parse($("historyInput").value);$("analyzeBtn").disabled=true;$("analyzeBtn").textContent="MENGANALISA…";setTimeout(()=>{try{let r=analyze(d);display(r);persist(r);}catch(e){$("inputError").textContent="Analisis gagal: "+e.message;}finally{$("analyzeBtn").disabled=false;$("analyzeBtn").textContent="ANALISA SEKARANG";}},20);}catch(e){$("inputError").textContent=e.message;}});
$("clearInputBtn").onclick=()=>{$("historyInput").value="";$("inputError").textContent="";};
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>render(b.dataset.tab));
$("copyBtn").onclick=copyResult;$("saveBtn").onclick=()=>{if(state.current){persist(state.current);alert("Riwayat disimpan.");}};
$("clearHistoryBtn").onclick=()=>{if(confirm("Hapus semua riwayat di perangkat ini?")){localStorage.removeItem(KEY);renderHistory();}};
$("historyList").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;let h=hist(),i=Number(b.dataset.open??b.dataset.use??b.dataset.copy),r=h[i];if(!r)return;if(b.hasAttribute("data-open"))display(r);else if(b.hasAttribute("data-use")){$("historyInput").value=r.data.join("\n");$("inputError").textContent="Data lama dimasukkan. Ganti data periode terbaru sebelum menganalisis kembali.";$("historyInput").focus();window.scrollTo({top:0,behavior:"smooth"});}else copy(r.data.join("\n"));});
function net(){$("netStatus").textContent=navigator.onLine?"ONLINE":"OFFLINE READY";}window.addEventListener("online",net);window.addEventListener("offline",net);net();renderHistory();
if("serviceWorker"in navigator&&location.protocol!=="file:")addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
})();
