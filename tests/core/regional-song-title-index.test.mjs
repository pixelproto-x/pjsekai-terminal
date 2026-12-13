import test from "node:test"; import assert from "node:assert/strict";
import {buildRegionalSongTitleIndex} from "../../src/songs/regional-title-index.mjs";
const catalogues=[
 {region:"jp",songs:[{id:2,assetbundleName:"jacket_s_002",title:"ロキ",pronunciation:"ろき"},{id:110,assetbundleName:"jacket_s_110",title:"千本桜"}]},
 {region:"tw",songs:[{id:2,assetbundleName:"jacket_s_002",title:"ロキ",infos:[{title:"ROKI"}]},{id:110,assetbundleName:"jacket_s_110",title:"千本桜",infos:[{title:"千本櫻"}]}]},
 {region:"en",songs:[{id:2,assetbundleName:"jacket_s_002",title:"ROKI",pronunciation:"roki"},{id:110,assetbundleName:"jacket_s_110",title:"Senbonzakura"}]},
 {region:"kr",songs:[{id:2,assetbundleName:"jacket_s_002",title:"ロキ",infos:[{title:"로키"}]}]},
 {region:"cn",songs:[{id:2,assetbundleName:"jacket_s_002",title:"ロキ",infos:[{title:"ROKI"}]}]}
];
test("indexes official regional title, pronunciation, and infos title aliases",()=>{const e=buildRegionalSongTitleIndex(catalogues).get("jacket_s_002");assert.equal(e.jpMusicId,2);for(const v of ["ロキ","ろき","ROKI","roki","로키"])assert.ok(e.aliases.has(v));assert.equal(e.titlesByRegion.tw,"ROKI");assert.equal(e.titlesByRegion.kr,"로키");assert.equal(e.titlesByRegion.cn,"ROKI");});
test("uses official fields only, not community translations",()=>{const e=buildRegionalSongTitleIndex(catalogues,[{region:"community",titles:{"110":"community-only translation"}}]).get("jacket_s_110");for(const v of ["千本桜","千本櫻","Senbonzakura"])assert.ok(e.aliases.has(v));assert.equal(e.jpMusicId,110);assert.ok(!e.aliases.has("community-only translation"));assert.equal(e.titlesByRegion.tw,"千本櫻");});
test("matches by shared assetbundleName, not regional numeric IDs",()=>{const e=buildRegionalSongTitleIndex([{region:"jp",songs:[{id:2,assetbundleName:"jacket_s_002",title:"ロキ"}]},{region:"en",songs:[{id:9002,assetbundleName:"jacket_s_002",title:"ROKI"}]}]);assert.equal(e.size,1);assert.equal(e.get("jacket_s_002").jpMusicId,2);assert.ok(e.get("jacket_s_002").aliases.has("ROKI"));});
test("ignores malformed catalogues and missing bundle identities",()=>assert.equal(buildRegionalSongTitleIndex([null,{region:"tw",songs:[{id:1,title:"missing bundle"},null]}]).size,0));
test("rejects invalid IDs and ignores full-length duplicates",()=>{const e=buildRegionalSongTitleIndex([{region:"jp",songs:[{id:null,assetbundleName:"jacket_s_000",title:"bad"},{id:true,assetbundleName:"jacket_s_004",title:"bad"},{id:111,assetbundleName:"jacket_s_111",title:"full",isFullLength:true}]}]);assert.equal(e.get("jacket_s_000").jpMusicId,null);assert.equal(e.get("jacket_s_004").jpMusicId,null);assert.equal(e.has("jacket_s_111"),false);});
