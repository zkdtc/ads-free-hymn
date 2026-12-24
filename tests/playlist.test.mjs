import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../index.html',import.meta.url),'utf8');
const script = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].at(-1)[1];
new vm.Script(script); // Also reject syntax errors anywhere in the application.
const pureSource = script.slice(0,script.indexOf('// Capture the pristine'));
const context = vm.createContext({TextEncoder,TextDecoder,URL,URLSearchParams,btoa,atob});
vm.runInContext(pureSource+'\nglobalThis.P=Playlist;',context);
const P=context.P;
const plain=x=>JSON.parse(JSON.stringify(x));
// Synthetic identifiers only; tests never request or play external media.
const A='aaaaaaaaaaa', B='bbbbbbbbbbb';
const sample={title:'周五小组 · 同心歌唱 🎵',auto:true,loop:false,songs:[{id:A,start:90,name:'第一首'},{id:B,start:0,name:'第二首'}]};

test('accepts supported hosts and video URL variants',()=>{
 for(const url of [`https://youtube.com/watch?v=${A}`,`https://www.youtube.com/watch?v=${A}&list=anything`,`https://youtu.be/${A}?si=ignored`,`https://m.youtube.com/shorts/${A}`,`https://www.youtube.com/live/${A}`,`https://www.youtube-nocookie.com/embed/${A}`,`https://music.youtube.com/watch?v=${A}`,`youtu.be/${A}`])assert.equal(P.parseLink(url)?.id,A,url);
});
test('rejects spoofed hosts, credentials, unsafe protocols, playlists and malformed IDs',()=>{
 for(const url of ['',`https://youtube.com.evil.example/watch?v=${A}`,`https://evil.example/?v=${A}`,`https://youtube.com@evil.example/watch?v=${A}`,`https://x@youtube.com/watch?v=${A}`,`javascript:alert(1)`,`https://youtube.com/playlist?list=abc`,`https://youtu.be/short`,`https://youtube.com/watch?v=${A}more`,`ftp://youtube.com/watch?v=${A}`,`https://youtube.com:123/watch?v=${A}`])assert.equal(P.parseLink(url),null,url);
});
test('preserves YouTube timestamp formats and bounds start time',()=>{
 for(const [time,expected]of [['90',90],['90s',90],['1m30s',90],['1h2m3s',3723],['1m',60],['-1',0],['garbage',0],['999999999',604800]])assert.equal(P.parseLink(`https://youtu.be/${A}?t=${time}`).start,expected);
 assert.equal(P.parseLink(`https://youtu.be/${A}#t=2m`).start,120);
});
test('Chinese and emoji share links round trip without losing order or timestamps',()=>{
 const encoded=P.encode(sample);assert.match(encoded,/^[\w-]+$/);assert.deepEqual(plain(P.decode(encoded)),plain(P.validate(sample)));
 const duplicate={...sample,songs:[sample.songs[1],sample.songs[0],sample.songs[1]]};assert.deepEqual(plain(P.decode(P.encode(duplicate))).songs,duplicate.songs);
});
test('validates bounds and rejects invalid and oversized shared payloads',()=>{
 for(const input of [null,{}, {...sample,songs:[]},{...sample,songs:[{id:'<script>'}]},{...sample,songs:Array(51).fill(sample.songs[0])}])assert.throws(()=>P.validate(input));
 assert.equal(P.validate({...sample,songs:Array(50).fill(sample.songs[0])}).songs.length,50);
 assert.throws(()=>P.decode('!invalid!'));assert.throws(()=>P.decode('a'.repeat(65001)));
 assert.equal(P.validate({...sample,songs:[{id:A,start:-2}]}).songs[0].start,0);
});
test('HTML export safely embeds hostile text and remains a standalone app',()=>{
 const hostile={...sample,title:'</script><script>alert(1)</script> $&',songs:[{id:A,name:'<img onerror=alert(1)>',start:0}]};
 const exported=P.exportHTML(html,hostile);
 const payload=exported.match(/<script id="initial-playlist" type="application\/json">([\s\S]*?)<\/script>/)[1];
 assert.equal(payload.includes('<'),false);assert.deepEqual(JSON.parse(payload),plain(P.validate(hostile)));
 assert.equal([...exported.matchAll(/<script(?:\s[^>]*)?>/g)].length,[...html.matchAll(/<script(?:\s[^>]*)?>/g)].length);
 const scripts=[...exported.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)];new vm.Script(scripts.at(-1)[1]);
 assert.ok(exported.includes('<style>'));assert.ok(exported.includes('function initialize()'));assert.ok(!exported.includes('<script src='));
});
test('can export an already exported HTML with a new playlist',()=>{
 const one=P.exportHTML(html,sample),other={...sample,title:'更新的歌单'};
 const two=P.exportHTML(one,other),payload=two.match(/<script id="initial-playlist" type="application\/json">([\s\S]*?)<\/script>/)[1];
 assert.equal(JSON.parse(payload).title,other.title);
});

function playerHarness({loop=false,auto=true}={}){
 const nodes=new Map();const calls=[];
 const node=id=>{if(!nodes.has(id))nodes.set(id,{hidden:false,innerHTML:'',textContent:'',lastElementChild:{textContent:''},classList:{toggle(){},remove(){}},append(){},setAttribute(){}});return nodes.get(id);};
 let callbacks;
 const api={destroy(){calls.push(['destroy']);},pauseVideo(){calls.push(['pause']);},loadVideoById(s){calls.push(['load',s]);},cueVideoById(s){calls.push(['cue',s]);},getIframe(){return {setAttribute(){}};}};
 const ctx=vm.createContext({Promise,console,location:{protocol:'https:',origin:'https://example.test'},document:{body:{classList:{remove(){}}},createElement(){return node('link');}},$:node,icon:()=>'',YT:{Player:class{constructor(_id,options){callbacks=options.events;return api;}}},history:{replaceState(){}},Playlist:P});
 const functions=script.slice(script.indexOf('function setView('),script.indexOf("$('playlist-form').addEventListener"));
 vm.runInContext(`let playlist=${JSON.stringify({...sample,loop,auto})};let current=0,player=null,playerReady=false,isPlaying=false,pendingPlay=false,loadingPlayer=false,generation=0,apiPromise=null;`+functions+`\nrenderQueue=()=>{};loadAPI=()=>Promise.resolve();setStatus=(text,error=false)=>{globalThis.status={text,error}};`,ctx);
 const run=code=>vm.runInContext(code,ctx);
 return {run,calls,api,events:()=>callbacks,node};
}
test('first click creates a player, onReady starts the requested song at its timestamp',async()=>{
 const h=playerHarness();await h.run('selectSong(0,true)');assert.equal(h.calls.length,0);h.events().onReady({target:h.api});assert.deepEqual(plain(h.calls[0]),['load',{videoId:A,startSeconds:90}]);
});
test('ended event advances in order and stops after the final song',async()=>{
 const h=playerHarness();await h.run('selectSong(0,true)');h.events().onReady({target:h.api});h.events().onStateChange({data:0});assert.equal(h.run('current'),1);assert.equal(h.calls.at(-1)[1].videoId,B);const count=h.calls.length;h.events().onStateChange({data:0});assert.equal(h.calls.length,count);assert.match(h.run('status.text'),/播放完毕/);
});
test('manual mode holds between songs and loop mode returns to first',async()=>{
 const manual=playerHarness({auto:false});await manual.run('selectSong(0,true)');manual.events().onReady({target:manual.api});manual.events().onStateChange({data:0});assert.equal(manual.run('current'),0);
 const loop=playerHarness({loop:true});await loop.run('selectSong(1,true)');loop.events().onReady({target:loop.api});loop.events().onStateChange({data:0});assert.equal(loop.run('current'),0);assert.equal(loop.calls.at(-1)[1].videoId,A);
});
test('editing pauses an initialized player without invalidating its event handlers',async()=>{
 const h=playerHarness();await h.run('selectSong(0,true)');h.events().onReady({target:h.api});h.run("setView('edit');setView('play')");assert.ok(h.calls.some(c=>c[0]==='pause'));h.events().onStateChange({data:1});assert.equal(h.run('isPlaying'),true);h.events().onStateChange({data:0});assert.equal(h.run('current'),1);
});
test('leaving while player loads cancels stale onReady and permits retry',async()=>{
 const h=playerHarness();await h.run('selectSong(0,true)');const stale=h.events();h.run("setView('edit')");stale.onReady({target:h.api});assert.equal(h.run('playerReady'),false);assert.equal(h.run('pendingPlay'),false);await h.run("setView('play');selectSong(1,true)");h.events().onReady({target:h.api});assert.equal(h.calls.at(-1)[1].videoId,B);
});
test('blocked autoplay and embedding errors give actionable messages without skipping content',async()=>{
 const h=playerHarness();await h.run('selectSong(0,true)');h.events().onReady({target:h.api});h.events().onAutoplayBlocked();assert.match(h.run('status.text'),/点击视频/);h.events().onError({data:153});assert.equal(h.run('status.error'),true);assert.match(h.run('status.text'),/来源/);assert.equal(h.run('current'),0);
});
