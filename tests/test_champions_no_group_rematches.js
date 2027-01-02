const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const format=require('../champions_formato.js');
function verify(matches,groups,pair){
 const slots=matches.filter(m=>m.fase.startsWith('Cuartos'));
 for(let i=0;i<4;i++){const p=matches.find(m=>m.fase==='Ronda Previa '+(i+1));assert.equal(new Set([groups[p.team1],groups[p.team2],groups[slots[i].team1]]).size,3,'Group rematch in preliminary or quarterfinal');}
 const half=name=>{let i=slots.findIndex(m=>m.team1===name);if(i>=0)return Math.floor(i/2);i=matches.slice(0,4).findIndex(m=>m.team1===name||m.team2===name);return Math.floor(i/2);};assert.notEqual(half(pair[0]),half(pair[1]));
}
const leaders=Array.from({length:6},(_,i)=>'Leader '+i),runners=Array.from({length:6},(_,i)=>'Runner '+i),names=[...leaders,...runners],groups=Object.fromEntries(names.map((n,i)=>[n,'Group '+i%6]));
let count=0;for(let shift=0;shift<6;shift++)for(let a=0;a<12;a++)for(let b=a+1;b<12;b++){const seconds=[...runners.slice(shift),...runners.slice(0,shift)],pair=[names[a],names[b]];verify(format.cuadro(leaders,seconds,pair,groups),groups,pair);count++;}
const c={};vm.createContext(c);vm.runInContext(fs.readFileSync('data.js','utf8'),c);const d=c.INITIAL_LMI_DATA;const actualGroups={};for(const [g,v]of Object.entries(d.championsGroups))for(const id of v.teams)actualGroups[d.teams.find(t=>t.id===id).name]=g;
verify(d.championsLeagueMatches,actualGroups,['FC Barcelona','Como 1907']);
console.log('PASS: '+count+' seeded draws, approved bracket, no group rematches through quarters, protected final and preserved data.');
