// SUS -> USC parser adapted from Next-SEKAI/sonolus-next-sekai-engine (MIT).
// Source: https://github.com/Next-SEKAI/sonolus-next-sekai-engine
// This module contains chart conversion only; gameplay runtime is implemented locally.

function parseSus(sus) {
  const lines = [], measureChanges = [], meta = new Map();
  for (const raw of String(sus).split("\n").map(x => x.trim()).filter(x => x.startsWith("#"))) {
    const isLine = raw.includes(":");
    const index = raw.indexOf(isLine ? ":" : " ");
    if (index < 0) continue;
    const left = raw.slice(1, index).trim(), right = raw.slice(index + 1).trim();
    if (isLine) lines.push([left, right]);
    else if (left === "MEASUREBS") measureChanges.unshift([lines.length, Number(right)]);
    else meta.set(left, right);
  }
  return { lines, measureChanges, meta };
}
function ticksPerBeatFrom(meta) {
  const request = meta.get("REQUEST");
  if (!request) return 480;
  if (!request.startsWith('"ticks_per_beat ') || !request.endsWith('"')) throw new Error("SUS 的 ticks_per_beat 格式不正確");
  const n = Number(request.slice(16, -1));
  if (!Number.isFinite(n) || n <= 0) throw new Error("SUS 的 ticks_per_beat 無效");
  return n;
}
function toRaws([header, data], measureOffset, toTick) {
  const measure = Number(header.slice(0, 3)) + measureOffset;
  return (data.match(/.{2}/g) || []).map((value, i, values) => value !== "00" ? {
    tick: toTick(measure, i, values.length), value
  } : null).filter(Boolean);
}
function toNotes(line, measureOffset, toTick) {
  const lane = parseInt(line[0][4], 36);
  return toRaws(line, measureOffset, toTick).map(({ tick, value }) => ({
    tick, lane, width: parseInt(value[1], 36), type: parseInt(value[0], 36)
  }));
}
function getKey(note) { return `${note.lane}-${note.tick}`; }
function analyzeSus(sus) {
  const { lines, measureChanges, meta } = parseSus(sus);
  const offset = -(Number(meta.get("WAVEOFFSET") || 0));
  if (!Number.isFinite(offset)) throw new Error("SUS WAVEOFFSET 無效");
  const ticksPerBeat = ticksPerBeatFrom(meta);
  const barLengths = [];
  for (const [index, line] of lines.entries()) {
    const [header, data] = line;
    if (header.length !== 5 || !header.endsWith("02")) continue;
    const measure = Number(header.slice(0, 3)) + (measureChanges.find(([i]) => i <= index)?.[1] ?? 0);
    if (Number.isFinite(measure)) barLengths.push({ measure, length: Number(data) });
  }
  if (!barLengths.some(x => x.measure === 0)) barLengths.unshift({ measure: 0, length: 4 });
  barLengths.sort((a,b) => a.measure - b.measure);
  const bars = [];
  let ticks = 0, prev;
  for (const bar of barLengths) {
    if (prev) ticks += (bar.measure - prev.measure) * prev.length * ticksPerBeat;
    bars.push({ measure: bar.measure, ticksPerMeasure: bar.length * ticksPerBeat, ticks });
    prev = bar;
  }
  const toTick = (measure, p, q) => {
    let bar = bars[0];
    for (const candidate of bars) if (measure >= candidate.measure) bar = candidate; else break;
    return bar.ticks + (measure - bar.measure) * bar.ticksPerMeasure + (p * bar.ticksPerMeasure) / q;
  };
  const bpms = new Map(), bpmChanges = [], timeScaleChanges = [], tapNotes = [], directionalNotes = [], streams = new Map();
  for (const [index, line] of lines.entries()) {
    const [header, data] = line;
    const measureOffset = measureChanges.find(([i]) => i <= index)?.[1] ?? 0;
    if (header.length === 5 && header.startsWith("TIL")) {
      if (!data.startsWith('"') || !data.endsWith('"')) throw new Error("SUS Hi-Speed 格式不正確");
      for (const part of data.slice(1,-1).split(",").map(x=>x.trim()).filter(Boolean)) {
        const [m, rest] = part.split("'"); const [t, speed] = (rest || "").split(":");
        const measure = Number(m), tick = Number(t), timeScale = Number(speed);
        if (![measure,tick,timeScale].every(Number.isFinite)) throw new Error("SUS Hi-Speed 數值無效");
        timeScaleChanges.push({ beat: (toTick(measure,0,1)+tick)/ticksPerBeat, timeScale });
      }
      continue;
    }
    if (header.length === 5 && header.startsWith("BPM")) { bpms.set(header.slice(3), Number(data)); continue; }
    if (header.length === 5 && header.endsWith("08")) {
      for (const {tick,value} of toRaws(line,measureOffset,toTick)) bpmChanges.push({beat:tick/ticksPerBeat,bpm:bpms.get(value) ?? 0});
      continue;
    }
    if (header.length === 5 && header[3] === "1") { tapNotes.push(...toNotes(line,measureOffset,toTick)); continue; }
    if (header.length === 6 && (header[3] === "3" || header[3] === "9")) {
      const key = `${header[5]}-${header[3]}`;
      if (!streams.has(key)) streams.set(key,{type:Number(header[3]),notes:[]});
      streams.get(key).notes.push(...toNotes(line,measureOffset,toTick)); continue;
    }
    if (header.length === 5 && header[3] === "5") directionalNotes.push(...toNotes(line,measureOffset,toTick));
  }
  const slides = [];
  for (const stream of streams.values()) {
    let notes;
    for (const note of stream.notes.sort((a,b)=>a.tick-b.tick)) {
      if (!notes) { notes=[]; slides.push({type:stream.type,notes}); }
      notes.push(note);
      if (note.type === 2) notes = null;
    }
  }
  return { offset, ticksPerBeat, bpmChanges, timeScaleChanges, tapNotes, directionalNotes, slides };
}
export function susToUSC(sus) {
  const score = analyzeSus(sus);
  const flickMods = new Map(), traceMods = new Set(), criticalMods = new Set(), tickRemoveMods = new Set(), slideStartEndRemoveMods = new Set(), easeMods = new Map();
  const preventSingles = new Set(), dedupeSingles = new Set(), dedupeSlides = new Map();
  for (const slide of score.slides) if (slide.type === 3) for (const note of slide.notes) if ([1,2,3,5].includes(note.type)) preventSingles.add(getKey(note));
  for (const note of score.directionalNotes) {
    const key=getKey(note);
    if (note.type===1) flickMods.set(key,"up");
    else if (note.type===3) flickMods.set(key,"left");
    else if (note.type===4) flickMods.set(key,"right");
    else if (note.type===2) easeMods.set(key,"in");
    else if ([5,6].includes(note.type)) easeMods.set(key,"out");
  }
  for (const note of score.tapNotes) {
    const key=getKey(note);
    if ([2,6,8].includes(note.type)) criticalMods.add(key);
    if ([5,6].includes(note.type)) traceMods.add(key);
    if (note.type===3) tickRemoveMods.add(key);
    if ([7,8].includes(note.type)) slideStartEndRemoveMods.add(key);
  }
  const objects=[];
  for (const change of score.timeScaleChanges) objects.push({type:"timeScale",...change});
  for (const change of score.bpmChanges) objects.push({type:"bpm",...change});
  for (const note of score.tapNotes) {
    if (note.lane<=1 || note.lane>=14 || ![1,2,5,6].includes(note.type)) continue;
    const key=getKey(note); if(preventSingles.has(key)||dedupeSingles.has(key)) continue; dedupeSingles.add(key);
    const object={type:"single",beat:note.tick/score.ticksPerBeat,lane:note.lane-8+note.width/2,size:note.width/2,trace:[5,6].includes(note.type),critical:[2,6].includes(note.type)};
    const direction=flickMods.get(key); if(direction)object.direction=direction;
    objects.push(object);
  }
  for (const slide of score.slides) {
    const start=slide.notes.find(n=>n.type===1||n.type===2); if(!start) continue;
    const object={type:"slide",active:slide.type===3,critical:criticalMods.has(getKey(start)),connections:[]};
    for(const note of slide.notes) {
      const key=getKey(note), beat=note.tick/score.ticksPerBeat, lane=note.lane-8+note.width/2, size=note.width/2;
      const trace=traceMods.has(key), critical=object.critical||criticalMods.has(key), ease=easeMods.get(key)||"linear";
      if(note.type===1) {
        object.connections.push(!object.active||slideStartEndRemoveMods.has(key)?{type:"ignore",beat,lane,size,ease}:{type:"start",beat,lane,size,trace,critical,ease});
      } else if(note.type===2) {
        if(!object.active||slideStartEndRemoveMods.has(key)) object.connections.push({type:"ignore",beat,lane,size,ease});
        else { const end={type:"end",beat,lane,size,trace,critical}; const direction=flickMods.get(key); if(direction)end.direction=direction; object.connections.push(end); }
      } else if(note.type===3) {
        object.connections.push(tickRemoveMods.has(key)?{type:"attach",beat,critical}:{type:"tick",beat,lane,size,trace,critical,ease});
      } else if(note.type===5 && !tickRemoveMods.has(key)) object.connections.push({type:"ignore",beat,lane,size,ease});
    }
    if(object.connections.length) {
      if(object.active) { const key=getKey(start), previous=dedupeSlides.get(key); if(previous)objects.splice(objects.indexOf(previous),1); dedupeSlides.set(key,object); }
      objects.push(object);
    }
  }
  return {offset:score.offset,objects,ticksPerBeat:score.ticksPerBeat};
}
