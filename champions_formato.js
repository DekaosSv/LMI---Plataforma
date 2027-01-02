/* Formato de Champions de 12 clasificados, acotado a la temporada configurada. */
(function(root) {
  'use strict';
  function activo(data) {
    const config = data?.championsQualificationConfig;
    return config?.format === 'top2_playoff12' && config.season === data.season;
  }
  function rendimiento(a, b) {
    const pa = Math.max(1, Number(a.pj) || 0), pb = Math.max(1, Number(b.pj) || 0);
    for (const key of ['pts', 'dg', 'gf']) {
      const difference = (Number(b[key]) || 0) * pa - (Number(a[key]) || 0) * pb;
      if (difference) return difference;
    }
    return String(a.team?.name || '').localeCompare(String(b.team?.name || ''), 'es');
  }
  function cuadro(lideres, segundos, protegidos = []) {
    if (lideres.length !== 6 || segundos.length !== 6 || new Set([...lideres, ...segundos]).size !== 12) {
      throw new Error('El formato requiere los dos primeros de seis grupos: 12 clubes distintos.');
    }
    const directos = lideres.slice(0,4);
    const resto = [...lideres.slice(4), ...segundos];
    const previa = [];
    for(let i=0;i<4;i++)previa.push(resto[i],resto[resto.length-1-i]);
    const lugar = name => {
      const bye = directos.indexOf(name), play = previa.indexOf(name);
      return bye >= 0 ? {list:directos,index:bye,half:Math.floor(bye/2),jump:2} : play >= 0 ? {list:previa,index:play,half:Math.floor(play/4),jump:4} : null;
    };
    if(protegidos.length===2) {
      const a=lugar(protegidos[0]),b=lugar(protegidos[1]);
      if(a&&b&&a.half===b.half){const opposite=(b.index+b.jump)%b.list.length;[b.list[b.index],b.list[opposite]]=[b.list[opposite],b.list[b.index]];}
    }
    const matches=[];
    const add=(fase,team1,team2)=>matches.push({fase,team1,score1:'',team2,score2:'',estado:'Pendiente'});
    for(let i=0;i<4;i++)add(`Ronda Previa ${i+1}`,previa[i*2],previa[i*2+1]);
    for(let i=0;i<4;i++)add(`Cuartos ${i+1}`,directos[i],`Ganador Ronda Previa ${i+1}`);
    add('Semifinal 1','Ganador Cuartos 1','Ganador Cuartos 2');
    add('Semifinal 2','Ganador Cuartos 3','Ganador Cuartos 4');
    add('Final','Ganador Semifinal 1','Ganador Semifinal 2');
    return matches;
  }
  function provisional(groupNames) {
    return cuadro(Array.from({length:6},(_,i)=>`Mejor líder #${i+1}`),groupNames.map(name=>`2° ${name}`));
  }
  function protegidos(data) {
    return (data.championsQualificationConfig?.finalOnlyPair||[]).map(id=>(data.teams||[]).find(t=>t.id===id)?.name).filter(Boolean);
  }
  const api={activo,rendimiento,cuadro,provisional,protegidos};root.LMIChampions12=api;
  if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:window);
