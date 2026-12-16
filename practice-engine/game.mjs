import { susToUSC } from "./sus.mjs";

const $ = s => document.querySelector(s);
const REGION = { jp:"sekai-master-db-diff", tw:"sekai-master-db-tc-diff", en:"sekai-master-db-en-diff", kr:"sekai-master-db-kr-diff", cn:"sekai-master-db-cn-diff" };
const CHART_API = "https://pjsekai-player-api.a0983439343.workers.dev/api/chart/";
const ASSET_REGION = { jp:"jp", tw:"tw", en:"en", kr:"kr", cn:"cn" };
const DIFFS = ["easy","normal","hard","expert","master","append"];
const audio = $("#audio");
const canvas = $("#stage");
const ctx = canvas.getContext("2d", { alpha:false });
const state = {
  region:"tw", songs:[], charts:[], vocals:[], song:null, chart:null, usc:null,
  events:[], slides:[], bpm:[], speedChanges:[], duration:0, running:false, started:false, jpMusicIdByBundle:new Map(),
  startAt:0, offset:0, speed:7, score:0, combo:0, maxCombo:0, counts:{PERFECT:0,GREAT:0,GOOD:0,BAD:0,MISS:0},
  pointers:new Map(), activeSlides:new Map(), feedback:"", feedbackUntil:0, raf:0, lastTime:0
};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const base36=n=>parseInt(n,36);
function status(s){ $("#status").textContent=s; }
function beatToSeconds(beat,bpmChanges){
  const changes=[...bpmChanges].filter(x=>x.bpm>0).sort((a,b)=>a.beat-b.beat);
  if(!changes.length) throw new Error("譜面缺少有效 BPM");
  if(changes[0].beat>0) changes.unshift({beat:0,bpm:changes[0].bpm});
  let sec=0, prevBeat=changes[0].beat, bpm=changes[0].bpm;
  if(beat<prevBeat) return (beat-prevBeat)*60/bpm;
  for(let i=1;i<changes.length;i++){
    const c=changes[i]; if(c.beat>=beat) break;
    sec+=(c.beat-prevBeat)*60/bpm; prevBeat=c.beat; bpm=c.bpm;
  }
  return sec+(beat-prevBeat)*60/bpm;
}
function toTimeline(usc){
  const bpm=usc.objects.filter(o=>o.type==="bpm");
  const time=o=>beatToSeconds(o.beat,bpm)+Number(usc.offset||0);
  const events=[], slides=[];
  for(const o of usc.objects){
    if(o.type==="single"){
      events.push({kind:"single",time:time(o),lane:o.lane,width:o.size*2,trace:o.trace,critical:o.critical,direction:o.direction,done:false});
    }else if(o.type==="slide" && o.active){
      const con=o.connections.filter(c=>c.type!=="ignore").map(c=>({...c,time:time(c)})).sort((a,b)=>a.time-b.time);
      if(con.length<2) continue;
      const slide={connections:con,start:con[0],end:con[con.length-1],events:[],done:false,pointerId:null,broken:false};
      for(let i=0;i<con.length;i++){
        const c=con[i];
        if(c.type==="start") slide.events.push({kind:"slide-start",time:c.time,lane:c.lane,width:c.size*2,slide,connection:c,done:false});
        if(c.type==="tick") slide.events.push({kind:"slide-tick",time:c.time,lane:c.lane,width:c.size*2,slide,connection:c,done:false});
        if(c.type==="end") slide.events.push({kind:"slide-end",time:c.time,lane:c.lane,width:c.size*2,slide,connection:c,done:false,direction:c.direction});
        if(c.type==="attach") slide.events.push({kind:"slide-tick",time:c.time,lane:con[Math.max(0,i-1)].lane,width:1,slide,connection:c,done:false});
        if(i>0 && c.beat-con[i-1].beat>0.5){
          const a=con[i-1], b=c;
          for(let beat=Math.ceil((a.beat+0.000001)/0.5)*0.5;beat<b.beat-0.01;beat+=0.5){
            const ratio=(beat-a.beat)/(b.beat-a.beat);
            const tickTime=beatToSeconds(beat,bpm)+Number(usc.offset||0);
            slide.events.push({kind:"slide-tick",time:tickTime,beat,lane:a.lane+(b.lane-a.lane)*ratio,width:(a.size??1)*2,slide,connection:null,done:false,hidden:true});
          }
        }
      }
      slide.events.sort((a,b)=>a.time-b.time);
      slides.push(slide); events.push(...slide.events);
    }
  }
  events.sort((a,b)=>a.time-b.time);
  const speedChanges=usc.objects.filter(o=>o.type==="timeScale").map(o=>({time:time(o),scale:Number(o.timeScale)||1})).sort((a,b)=>a.time-b.time);
  return {events,slides,bpm,speedChanges};
}
function classify(delta, flick=false){
  const ms=Math.abs(delta)*1000;
  if(ms<=41.67) return "PERFECT";
  if(ms<=83.33) return "GREAT";
  if(ms<=108.33) return "GOOD";
  if(ms<=125) return "BAD";
  return "MISS";
}
function judge(kind,delta){
  const flick=kind==="flick";
  const ms=Math.abs(delta)*1000;
  if(kind==="trace"||kind==="slide-tick") return ms<=125?"PERFECT":"MISS";
  if(kind==="slide-end"){
    if(delta < -0.125 || delta > 0.1417) return "MISS";
    if(ms<=58.33) return "PERFECT";
    if(ms<=108.33) return "GREAT";
    if(ms<=125) return "GOOD";
    return "BAD";
  }
  if(flick){
    if(ms<=41.67) return "PERFECT";
    if(ms<=108.33) return "GREAT";
    if(ms<=125) return "GOOD";
    if(ms<=141.67) return "BAD";
    return "MISS";
  }
  return classify(delta);
}
function addJudge(result,points=1){
  state.counts[result]=(state.counts[result]||0)+1;
  if(result==="MISS"||result==="BAD"||result==="GOOD") state.combo=0;
  else { state.combo++; state.maxCombo=Math.max(state.maxCombo,state.combo); }
  const weights={PERFECT:1,GREAT:.7,GOOD:.5,BAD:0,MISS:0};
  state.score+=Math.round(1000*points*(weights[result]||0));
  state.feedback=result; state.feedbackUntil=performance.now()+550;
  updateHud();
}
function updateHud(){
  $("#score").textContent=state.score.toLocaleString();
  $("#combo").textContent=state.combo;
  $("#judgement").textContent=state.feedback;
  $("#judgement").className="judgement "+state.feedback.toLowerCase();
}
function laneAt(clientX){
  const r=canvas.getBoundingClientRect();
  return clamp((clientX-r.left)/r.width*12-5.5,-5.5,5.5);
}
function noteLaneHit(note,lane){
  const tolerance=Math.max(.8,(Number(note.width)||1)/2+.45);
  return Math.abs(lane-note.lane)<=tolerance;
}
function findCandidate(lane,now,kind,velocity=0){
  let best=null,bestDelta=Infinity;
  for(const e of state.events){
    if(e.done || !["single","slide-start"].includes(e.kind) || e.trace) continue;
    const delta=now-e.time;
    const window=e.kind==="slide-start" ? 0.125 : 0.145;
    if(Math.abs(delta)>window || !noteLaneHit(e,lane)) continue;
      const abs=Math.abs(delta); if(abs<bestDelta){best=e;bestDelta=abs;}
  }
  return best;
}
function startSlide(event,pointerId){
  const slide=event.slide;
  if(slide.pointerId!==null) return;
  slide.pointerId=pointerId;
  state.activeSlides.set(pointerId,slide);
}
function handlePointerDown(ev){
  if(!state.running) return;
  const lane=laneAt(ev.clientX), now=audio.currentTime+state.offset;
  const candidate=findCandidate(lane,now,"down");
  const pointer={lane,x:ev.clientX,y:ev.clientY,lastX:ev.clientX,lastY:ev.clientY,lastAt:performance.now(),velocity:0};
  state.pointers.set(ev.pointerId,pointer);
  canvas.setPointerCapture?.(ev.pointerId);
  if(candidate){
    const delta=now-candidate.time;
    if(candidate.direction){ pointer.pendingFlick=candidate; }
    else {
      const kind=candidate.kind==="slide-start"?"slide-start":candidate.trace?"trace":"tap";
      candidate.done=true;
      addJudge(judge(kind==="slide-start"?"tap":kind,delta),candidate.trace ? 0.1 : 1);
      if(candidate.kind==="slide-start") startSlide(candidate,ev.pointerId);
    }
  }
}
function handlePointerMove(ev){
  const p=state.pointers.get(ev.pointerId); if(!p)return;
  const now=performance.now(), dt=Math.max(1,now-p.lastAt);
  const dx=ev.clientX-p.lastX, dy=ev.clientY-p.lastY;
  p.velocity=Math.hypot(dx,dy)/dt;p.lastDx=dx;p.lastDy=dy;
  p.lane=laneAt(ev.clientX);
  if(p.pendingFlick && p.velocity>.35){
    const note=p.pendingFlick, direction=note.direction;
    const valid=direction==="left"?dx<0:direction==="right"?dx>0:direction==="up"?dy<0:true;
    if(valid){note.done=true;addJudge(judge("flick",audio.currentTime+state.offset-note.time));p.pendingFlick=null;}
  }
  p.lastX=ev.clientX;p.lastY=ev.clientY;p.lastAt=now;
}
function flickMatches(direction,p){
  if(!p || p.velocity<.35)return false;
  if(direction==="left")return p.lastDx<0;
  if(direction==="right")return p.lastDx>0;
  if(direction==="up")return p.lastDy<0;
  return true;
}
function handlePointerUp(ev){
  const p=state.pointers.get(ev.pointerId);
  if(p){
    const slide=state.activeSlides.get(ev.pointerId);
    if(slide) slide.release={time:audio.currentTime+state.offset,lane:p.lane,flick:flickMatches(slide.end.direction,p)};
    state.pointers.delete(ev.pointerId);
  }
}
function laneForSlide(slide,time){
  const cs=slide.connections;
  let a=cs[0],b=cs[cs.length-1];
  for(let i=1;i<cs.length;i++) if(time<=cs[i].time){a=cs[i-1];b=cs[i];break;}
  const span=b.time-a.time, t=span>0?clamp((time-a.time)/span,0,1):0;
  return a.lane+(b.lane-a.lane)*t;
}
function processEvents(now){
  for(const e of state.events){
    if(e.done)continue;
    if(e.kind==="single"){
      if(e.trace){
        const active=[...state.pointers.values()].some(p=>noteLaneHit(e,p.lane)&&(!e.direction||flickMatches(e.direction,p)));
        if(Math.abs(now-e.time)<=.04 && active){e.done=true;addJudge("PERFECT",.1);}
      }
      if(now>e.time+.145){e.done=true;addJudge("MISS",e.trace ? 0.1 : 1);}
      continue;
    }
    if(e.kind==="slide-start"){
      if(now>e.time+.145 && !e.done){e.done=true;e.slide.broken=true;addJudge("MISS");}
      continue;
    }
    if(e.kind==="slide-tick"){
      if(now>e.time+.08 && !e.done){
        const slide=e.slide, pointerId=slide.pointerId, p=pointerId===null?null:state.pointers.get(pointerId);
        const lane=laneForSlide(slide,e.time);
        if(p && Math.abs(p.lane-lane)<=1.8){e.done=true;addJudge("PERFECT",.1);}
        else {e.done=true;addJudge("MISS",.1);slide.broken=true;}
      }
      continue;
    }
    if(e.kind==="slide-end" && now>e.time+.15 && !e.done){
      const slide=e.slide, release=slide.release;
      if(release){
        const delta=release.time-e.time;
        const flickOk=!e.direction||release.flick;
        e.done=true;addJudge(flickOk?judge("slide-end",delta):"MISS");
      }else{e.done=true;addJudge("MISS");}
      if(slide.pointerId!==null) state.activeSlides.delete(slide.pointerId);
    }
  }
}
function scrollDistance(from,to){
  if(to<=from)return to-from;
  let cursor=from,total=0,scale=1;
  for(const change of state.speedChanges){
    if(change.time<=from){scale=change.scale;continue;}
    if(change.time>=to)break;
    total+=(change.time-cursor)*scale;cursor=change.time;scale=change.scale;
  }
  return total+(to-cursor)*scale;
}
function draw(now){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  ctx.fillStyle="#0b1020";ctx.fillRect(0,0,w,h);
  const hitY=h*.84, topY=h*.06, laneW=w/12;
  for(let i=0;i<=12;i++){
    const x=i*laneW;ctx.strokeStyle=i===0||i===12?"#4c5b7a":"#273450";ctx.lineWidth=i===0||i===12?2:1;
    ctx.beginPath();ctx.moveTo(x,topY);ctx.lineTo(x,h*.94);ctx.stroke();
  }
  ctx.fillStyle="#8a9cbd";ctx.font="12px system-ui";ctx.textAlign="center";
  for(let i=0;i<12;i++)ctx.fillText(String(i+1),i*laneW+laneW/2,h*.965);
  ctx.strokeStyle="#dce8ff";ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(0,hitY);ctx.lineTo(w,hitY);ctx.stroke();
  const visibleAhead=4.2, pxPerSec=(hitY-topY)/visibleAhead*(state.speed/7);
  for(const slide of state.slides){
    const points=slide.connections.map(c=>({x:(c.lane+6)*laneW,y:hitY-(c.time-now)*pxPerSec}));
    if(points.length<2)continue;
    ctx.strokeStyle=slide.broken?"#526079":"#4de0b5";ctx.lineWidth=Math.max(5,laneW*.28);ctx.lineCap="round";ctx.lineJoin="round";
    ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);for(let i=1;i<points.length;i++)ctx.lineTo(points[i].x,points[i].y);ctx.stroke();
  }
  for(const e of state.events){
    if(e.done)continue;
    const dt=e.time-now;if(dt < -.18 || dt>visibleAhead)continue;
    const x=(e.lane+6)*laneW,y=hitY-scrollDistance(now,e.time)*pxPerSec,r=Math.max(7,laneW*.28);
    const flick=e.direction || e.kind==="flick";
    ctx.fillStyle=e.kind==="slide-end"?"#51e1b8":e.trace?"#a9e6a5":flick?"#ffd36b":e.critical?"#ff8aa8":"#f4f7ff";
    ctx.beginPath();
    if(flick){ctx.moveTo(x,y-r);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r,y);ctx.closePath();}
    else ctx.roundRect(x-r,y-r*.55,r*2,r*1.1,7);
    ctx.fill();
    if(flick){ctx.strokeStyle="#18233b";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,y+r*.45);ctx.lineTo(x,y-r*.35);ctx.stroke();}
  }
  if(state.feedbackUntil>performance.now()){
    ctx.fillStyle="#ffffff";ctx.font="bold 24px system-ui";ctx.textAlign="center";ctx.fillText(state.feedback,w/2,h*.68);
  }
}
function frame(){
  if(!state.running)return;
  const now=audio.currentTime+state.offset;
  processEvents(now);draw(now);
  if(audio.ended){finishGame();return;}
  state.raf=requestAnimationFrame(frame);
}
function finishGame(){
  if(!state.running)return;
  for(const e of state.events)if(!e.done){e.done=true;addJudge("MISS",(e.trace||e.kind==="slide-tick") ? 0.1 : 1);}
  state.running=false;state.started=false;cancelAnimationFrame(state.raf);
  $("#result").hidden=false;
  $("#resultSummary").textContent=`分數 ${state.score.toLocaleString()} · MAX COMBO ${state.maxCombo} · PERFECT ${state.counts.PERFECT} · GREAT ${state.counts.GREAT} · GOOD ${state.counts.GOOD} · BAD ${state.counts.BAD} · MISS ${state.counts.MISS}`;
  $("#start").disabled=false;status("演奏完成");
}
function resetGame(){
  state.score=0;state.combo=0;state.maxCombo=0;state.counts={PERFECT:0,GREAT:0,GOOD:0,BAD:0,MISS:0};
  state.events.forEach(e=>e.done=false);state.slides.forEach(s=>{s.done=false;s.pointerId=null;s.release=null;s.broken=false;});
  state.pointers.clear();state.activeSlides.clear();state.feedback="";updateHud();$("#result").hidden=true;
}
async function loadCatalog(){
  state.region=$("#region").value;
  const root="https://sekai-world.github.io/"+REGION[state.region];
  status("正在載入歌曲與難度資料…");
  const [songs,diffs,vocals,jpSongs]=await Promise.all([
    ...["musics","musicDifficulties","musicVocals"].map(async name=>{
      const r=await fetch(root+"/"+name+".json",{cache:"no-cache"});if(!r.ok)throw new Error(name+" 載入失敗 HTTP "+r.status);return r.json();
    }),
    state.region==="jp"?Promise.resolve(null):fetch("https://sekai-world.github.io/sekai-master-db-diff/musics.json",{cache:"no-cache"}).then(r=>{if(!r.ok)throw new Error("日服歌曲索引載入失敗");return r.json();})
  ]);
  state.songs=songs.filter(s=>s&&s.title&&!s.isFullLength);
  state.charts=diffs;state.vocals=vocals;
  state.jpMusicIdByBundle=new Map((jpSongs||songs).filter(s=>s?.assetbundleName).map(s=>[String(s.assetbundleName),Number(s.id)]));
  renderSongOptions();status("歌曲資料已載入 "+state.songs.length+" 首");
}
function renderSongOptions(){
  const query=$("#search").value.trim().toLocaleLowerCase();
  const matches=state.songs.filter(s=>!query||String(s.title).toLocaleLowerCase().includes(query)||String(s.composer||"").toLocaleLowerCase().includes(query)).slice(0,150);
  $("#song").innerHTML=matches.map(s=>`<option value="${s.id}">${escapeHtml(s.title)} · ${escapeHtml(s.composer||"")}</option>`).join("");
  $("#song").disabled=!matches.length;
  renderDifficulties();
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function renderDifficulties(){
  const id=Number($("#song").value);
  const list=state.charts.filter(c=>Number(c.musicId)===id);
  $("#difficulty").innerHTML=DIFFS.filter(d=>list.some(c=>c.musicDifficulty===d)).map(d=>{const c=list.find(x=>x.musicDifficulty===d);return `<option value="${d}">${d.toUpperCase()} · Lv.${c.playLevel}</option>`;}).join("");
  renderVocals();
}
function renderVocals(){
  const id=Number($("#song").value);
  const list=state.vocals.filter(v=>Number(v.musicId)===id&&v.assetbundleName);
  const order=["original_song","sekai","virtual_singer","another_vocal","streaming_live","instrumental"];
  list.sort((a,b)=>(order.indexOf(a.musicVocalType)<0?99:order.indexOf(a.musicVocalType))-(order.indexOf(b.musicVocalType)<0?99:order.indexOf(b.musicVocalType))||a.seq-b.seq);
  $("#vocal").innerHTML=list.map(v=>`<option value="${escapeHtml(v.assetbundleName)}">${escapeHtml(v.caption||v.musicVocalType)} · ${escapeHtml(v.assetbundleName)}</option>`).join("");
}
async function prepareGame(){
  const song=state.songs.find(s=>Number(s.id)===Number($("#song").value));
  const chart=state.charts.find(c=>Number(c.musicId)===Number(song?.id)&&c.musicDifficulty===$("#difficulty").value);
  const vocal=state.vocals.find(v=>Number(v.musicId)===Number(song?.id)&&v.assetbundleName===$("#vocal").value);
  if(!song||!chart||!vocal)throw new Error("歌曲、難度或音源資料不完整");
  status("正在取得官方 SUS 譜面…");
  const chartUrl=new URL(CHART_API+state.region+"/"+song.id+"/"+chart.musicDifficulty);
  const jpMusicId=state.jpMusicIdByBundle.get(String(song.assetbundleName||""));
  if(jpMusicId)chartUrl.searchParams.set("jpMusicId",String(jpMusicId));
  const response=await fetch(chartUrl,{cache:"no-cache",signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw new Error("譜面取得失敗 HTTP "+response.status);
  const sus=await response.text();
  if(!/#BPM[0-9A-Z]{2}:/i.test(sus))throw new Error("來源沒有回傳有效 SUS");
  status("正在解析譜面…");
  const usc=susToUSC(sus);
  const timeline=toTimeline(usc);
  if(!timeline.events.length)throw new Error("SUS 解析後沒有可遊玩的音符");
  const assetRegion=ASSET_REGION[state.region];
  const bundle=vocal.assetbundleName;
  audio.pause();audio.removeAttribute("src");
  let audioReady=false,lastAudioError=null;
  for(const format of ["mp3","wav","flac"]){
    const audioUrl=`https://storage.sekai.best/sekai-${assetRegion}-assets/music/long/${bundle}/${bundle}.${format}`;
    try{
      audioReady=await new Promise(resolve=>{
        let settled=false;const finish=value=>{if(settled)return;settled=true;clearTimeout(timeout);audio.removeEventListener("canplay",onReady);audio.removeEventListener("error",onError);resolve(value);};
        const onReady=()=>finish(true),onError=()=>finish(false),timeout=setTimeout(()=>finish(false),12000);
        audio.addEventListener("canplay",onReady,{once:true});audio.addEventListener("error",onError,{once:true});audio.src=audioUrl;audio.preload="auto";audio.load();
      });
      if(audioReady)break;
      lastAudioError=new Error(format+" 音源不可用");
    }catch(error){lastAudioError=error;}
  }
  if(!audioReady)throw lastAudioError||new Error("官方音源無法載入");
  state.song=song;state.chart=chart;state.usc=usc;state.events=timeline.events;state.slides=timeline.slides;state.bpm=timeline.bpm;state.speedChanges=timeline.speedChanges;
  state.offset=Number(usc.offset||0);
  $("#loadedTitle").textContent=song.title+" · "+chart.musicDifficulty.toUpperCase()+" Lv."+chart.playLevel;
  $("#start").disabled=false;status(`準備完成：${timeline.events.length} 個判定事件，音源已載入`);
  resetGame();
}
async function startGame(){
  if(!state.events.length)return;
  resetGame();await audio.play();
  state.running=true;state.started=true;$("#start").disabled=true;status("遊玩中");state.raf=requestAnimationFrame(frame);
}
function resize(){
  const r=canvas.getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1);
  canvas.width=Math.max(1,Math.round(r.width*dpr));canvas.height=Math.max(1,Math.round(r.height*dpr));
  ctx.setTransform(dpr,0,0,dpr,0,0);draw(audio.currentTime+state.offset);
}
$("#region").addEventListener("change",()=>loadCatalog().catch(e=>status(e.message)));
$("#search").addEventListener("input",renderSongOptions);
$("#song").addEventListener("change",renderDifficulties);
$("#load").addEventListener("click",()=>prepareGame().catch(e=>{status(e.message);$("#start").disabled=true;}));
$("#start").addEventListener("click",()=>startGame().catch(e=>status("無法開始播放："+e.message)));
$("#speed").addEventListener("input",()=>{state.speed=Number($("#speed").value);$("#speedValue").textContent=state.speed.toFixed(1);});
canvas.addEventListener("pointerdown",handlePointerDown);
canvas.addEventListener("pointermove",handlePointerMove);
canvas.addEventListener("pointerup",handlePointerUp);
canvas.addEventListener("pointercancel",handlePointerUp);
window.addEventListener("resize",resize);
audio.addEventListener("ended",finishGame);
state.speed=Number($("#speed").value);$("#speedValue").textContent=state.speed.toFixed(1);resize();
if(new URLSearchParams(location.search).get("test")==="1"){
  Object.defineProperty(window,"__PJSK_TEST__",{value:{
    events:()=>state.events.map(e=>({kind:e.kind,time:e.time,lane:e.lane,trace:!!e.trace,direction:e.direction||null,done:e.done})),
    counts:()=>({...state.counts}),
    combo:()=>state.combo,
    offset:()=>state.offset,
    audioTime:()=>audio.currentTime,
    audioReady:()=>audio.readyState>=3,
    loaded:()=>!!state.usc
  },configurable:false});
}
loadCatalog().then(()=>{renderSongOptions();}).catch(e=>status("歌曲資料載入失敗："+e.message));
