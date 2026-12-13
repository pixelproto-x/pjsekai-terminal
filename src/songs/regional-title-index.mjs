/** Official five-server song title index using each game's infos[].title. */
export function buildRegionalSongTitleIndex(catalogues) {
 const index=new Map();
 const validId=value=>value!==null&&value!==undefined&&value!==""&&(typeof value==="number"||/^\d+$/.test(String(value).trim()))&&Number.isSafeInteger(Number(value))&&Number(value)>0;
 for(const catalogue of catalogues||[]){
  const region=String(catalogue?.region||"").trim(); if(!region||!Array.isArray(catalogue?.songs))continue;
  for(const song of catalogue.songs){
   if(!song||song.isFullLength)continue;
   const bundle=String(song.assetbundleName||"").trim(); if(!bundle)continue;
   let entry=index.get(bundle); if(!entry){entry={aliases:new Set(),titlesByRegion:{},jpMusicId:null};index.set(bundle,entry);}
   const title=String(song.title||"").trim(), pronunciation=String(song.pronunciation||"").trim();
   if(title)entry.aliases.add(title); if(pronunciation)entry.aliases.add(pronunciation);
   const infoTitles=Array.isArray(song.infos)?song.infos.map(info=>String(info?.title||"").trim()).filter(Boolean):[];
   for(const infoTitle of infoTitles)entry.aliases.add(infoTitle);
   entry.titlesByRegion[region]=infoTitles[0]||title;
   if(region==="jp"&&validId(song.id)&&entry.jpMusicId==null)entry.jpMusicId=Number(song.id);
  }
 }
 return index;
}
