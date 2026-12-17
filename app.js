'use strict';
const KEY='gestao-campeonato-v1';
const $=id=>document.getElementById(id);
const EMPTY=()=>({version:1,name:'Meu Campeonato',teams:[],games:[],playoffs:null,mode:'league',knock:null,started:false,generated:false,limit:null,minutes:0});
const palette=['#147d64','#315eaa','#bd4757','#aa7428','#794aa4','#1e8b9d','#454e62','#bf612e','#558c35','#bc4c94'];
const uid=()=>globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+Math.random().toString(36).slice(2);
const esc=x=>String(x??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
const validColor=x=>typeof x==='string' && /^#[0-9a-f]{6}$/i.test(x);
const validDate=x=>x===''||(/^\d{4}-\d{2}-\d{2}$/.test(x)&&!Number.isNaN(Date.parse(x))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x);
const isScore=x=>Number.isSafeInteger(x)&&x>=0&&x<=999;
const played=g=>isScore(g.homeScore)&&isScore(g.awayScore);
const num=x=>Number(x).toLocaleString('pt-BR',{maximumFractionDigits:2});
const signed=x=>x>0?'+'+x:String(x);
const dateLabel=d=>d?d.split('-').reverse().join('/'):'Sem data';
const fmtDate=d=>d?dateLabel(d):'';
const roundLabel=g=>g.round.trim()?('Rodada '+esc(g.round)):'Partida';
function normalize(raw){
 if(!raw||typeof raw!=='object'||typeof raw.name!=='string'||!raw.name.trim()||raw.name.length>80||!Array.isArray(raw.teams)||!Array.isArray(raw.games))throw Error('Arquivo de backup inválido.');
 const ids=new Set(), names=new Set();
 const teams=raw.teams.map(t=>{
  if(!t||typeof t.id!=='string'||!t.id||ids.has(t.id)||typeof t.name!=='string'||!t.name.trim()||t.name.length>60||names.has(t.name.trim().toLocaleLowerCase('pt-BR'))||!validColor(t.color))throw Error('Há times inválidos ou duplicados.');
  ids.add(t.id);names.add(t.name.trim().toLocaleLowerCase('pt-BR'));return {id:t.id,name:t.name.trim(),color:t.color,group:t.group==='B'?'B':t.group==='A'?'A':null};
 });
 const gamesSeen=new Set();
 const games=raw.games.map(g=>{
  if(!g||typeof g.id!=='string'||!g.id||gamesSeen.has(g.id)||!ids.has(g.home)||!ids.has(g.away)||g.home===g.away||
     !((g.homeScore===null&&g.awayScore===null)||played(g))||
     typeof g.round!=='string'||g.round.length>40||typeof g.date!=='string'||!validDate(g.date))throw Error('Há partidas inválidas no backup.');
  gamesSeen.add(g.id);return {id:g.id,home:g.home,away:g.away,homeScore:g.homeScore,awayScore:g.awayScore,round:g.round,date:g.date,created:Number.isFinite(g.created)?g.created:Date.now()};
 });
 const mode=['league','groups','knockout'].includes(raw.mode)?raw.mode:'league'; const started=raw.started??!!(games.length||raw.knock||raw.playoffs); if(mode==='groups'&&started)assignGroups(teams); return {version:1,name:raw.name.trim(),teams,games,mode,started,generated:raw.generated??!!(games.length||raw.knock),limit:Number.isInteger(raw.limit)?raw.limit:null,minutes:Number(raw.minutes)||0,playoffs:normalizePlayoffs(raw.playoffs,ids),knock:normalizeKnock(raw.knock,ids)};
}
function blankPlayoffScore(){return {homeScore:null,awayScore:null,homePens:null,awayPens:null};}
function normalizePlayoffs(raw,ids){
 if(raw==null)return null;
 if(!raw||!Array.isArray(raw.seeds)||raw.seeds.length!==6||new Set(raw.seeds).size!==6||raw.seeds.some(id=>!ids.has(id))||!Number.isSafeInteger(raw.teamCount)||raw.teamCount<6||!raw.scores)throw Error('Chave do mata-mata inválida.');
 const scores={};
 for(const key of ['semi1','semi2','final','third','bostinha']){
   const r=key==='third'&&!Object.hasOwn(raw.scores,'third')?blankPlayoffScore():raw.scores[key];
   if(!r||!validPlayoffScore(r))throw Error('Placar do mata-mata inválido.');
   scores[key]={homeScore:r.homeScore,awayScore:r.awayScore,homePens:r.homePens,awayPens:r.awayPens};
 }
 if((played(scores.final)||played(scores.third))&&(!played(scores.semi1)||!played(scores.semi2)))throw Error('A final e a disputa de terceiro lugar dependem das semifinais.');
 return {seeds:[...raw.seeds],teamCount:raw.teamCount,scores};
}
function validPlayoffScore(r){
 if(r.homeScore===null&&r.awayScore===null)return r.homePens===null&&r.awayPens===null;
 if(!played(r))return false;
 return r.homeScore===r.awayScore?isScore(r.homePens)&&isScore(r.awayPens)&&r.homePens!==r.awayPens:r.homePens===null&&r.awayPens===null;
}
let data=EMPTY(), initialError='';
try{const item=localStorage.getItem(KEY);if(item)data=normalize(JSON.parse(item));}catch(e){initialError='Não foi possível restaurar os dados locais. Importe um backup, se tiver um.';}
let currentView='overview', noticeTimer;
function notice(msg,error=false){const box=$('notice');box.textContent=msg;box.className='notice'+(error?' error':'');box.hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>box.hidden=true,6200);}
function persist(){
 try{localStorage.setItem(KEY+'-'+data.mode,JSON.stringify(data));localStorage.setItem(KEY,JSON.stringify(data));$('save-status').innerHTML='<span class="status-dot"></span> Dados salvos';}
 catch(e){$('save-status').textContent='Dados não salvos';notice('O navegador bloqueou o salvamento. Exporte um backup para preservar os dados.',true);}
 render();
}
const team=id=>data.teams.find(t=>t.id===id);
function initials(name){let words=name.trim().split(/\s+/);return (words.length>1?words.slice(0,2).map(w=>Array.from(w)[0]).join(''):Array.from(words[0]).slice(0,2).join('')).toLocaleUpperCase('pt-BR');}
function avatar(t){return '<span class="team-avatar" style="background:'+t.color+'" aria-hidden="true">'+esc(initials(t.name))+'</span>';}
function teamName(t){return '<div class="team-name">'+avatar(t)+'<strong>'+esc(t.name)+(data.mode==='groups'&&t.group?' <small class="team-group">Grupo '+t.group+'</small>':'')+'</strong></div>';}
function sortedGames(list=data.games){return [...list].sort((a,b)=>(b.date||'').localeCompare(a.date||'')||b.created-a.created);}
function calculate(list=data.mode==='knockout'?knockGames():data.games){
 const rows=data.teams.map(t=>({...t,j:0,v:0,e:0,d:0,gp:0,gc:0,sg:0,p:0,apr:0,form:[],clean:0,blank:0}));
 const map=new Map(rows.map(r=>[r.id,r]));
 const games=sortedGames(list).filter(played).reverse();
 for(const g of games){
  const a=map.get(g.home),b=map.get(g.away);const x=g.homeScore,y=g.awayScore;
  a.j++;b.j++;a.gp+=x;a.gc+=y;b.gp+=y;b.gc+=x;
  if(y===0)a.clean++;if(x===0)b.clean++;if(x===0)a.blank++;if(y===0)b.blank++;
  if(x>y){a.v++;b.d++;a.form.push('V');b.form.push('D');}
  else if(x<y){b.v++;a.d++;a.form.push('D');b.form.push('V');}
  else{a.e++;b.e++;a.form.push('E');b.form.push('E');}
 }
 rows.forEach(r=>{r.sg=r.gp-r.gc;r.p=3*r.v+r.e;r.apr=r.j?100*r.p/(3*r.j):0;r.form=r.form.slice(-5);});
 rows.sort((a,b)=>b.p-a.p||b.v-a.v||b.sg-a.sg||b.gp-a.gp||a.name.localeCompare(b.name,'pt-BR'));
 return rows;
}
function empty(icon,title,desc,action,label){return '<div class="empty"><div class="empty-mark" aria-hidden="true">'+icon+'</div><strong>'+esc(title)+'</strong><p>'+esc(desc)+'</p>'+(action?'<button class="button outline" data-action="'+action+'">'+esc(label)+'</button>':'')+'</div>';}
function metric(label,value,sub,icon,amber=false){return '<div class="metric"><div class="metric-label">'+label+'<span class="metric-icon '+(amber?'amber':'')+'" aria-hidden="true">'+icon+'</span></div><div class="metric-value">'+value+'</div><div class="metric-sub">'+esc(sub)+'</div></div>';}
function metricHTML(){
 const all=data.mode==='knockout'?knockGames():data.games;const games=all.filter(played),total=games.reduce((s,g)=>s+g.homeScore+g.awayScore,0);
 return metric('Times',data.teams.length,'Participantes cadastrados','◈')+
 metric('Partidas finalizadas',games.length,(all.length-games.length)+' partidas pendentes','✓')+
 metric('Gols marcados',total,'Total na competição','⚽')+
 metric('Média de gols',games.length?num(total/games.length):'—','Por partida finalizada','↗',true);
}
const cols=[['#','rank'],['Time','team'],['P','p'],['J','j'],['V','v'],['E','e'],['D','d'],['GP','gp'],['GC','gc'],['SG','sg'],['APR','apr'],['Últ. 5','form']];
function tableHTML(rows,full){
 if(!rows.length)return empty('≡','Nenhum time cadastrado','Adicione os times para iniciar a classificação.','new-team','+ Cadastrar time');
 const cs=full?cols:cols.filter(([_,k])=>['rank','team','p','j','v','sg'].includes(k));
 const rr=full?rows:rows.slice(0,7);
 return '<div class="table-wrap"><table class="'+(full?'full-table':'compact-table')+'"><thead><tr>'+cs.map(([label,k])=>'<th scope="col" class="'+(k==='team'?'team-col':k==='p'?'pts':'')+'">'+label+'</th>').join('')+'</tr></thead><tbody>'+rr.map((r,i)=>'<tr>'+cs.map(([label,k])=>{
 let value=r[k],cls='';
 if(k==='rank'){const qualification=data.mode==='groups'?(rows.length>=3?(i<2?'qualified':i===rows.length-1?'bottom':''):''):data.mode==='league'&&rows.length>=6?(i<4?'qualified':i>=rows.length-2?'bottom':''):'';value='<span class="rank '+(qualification?'q-rank '+qualification:(i===0&&r.j>0?'first':''))+'">'+(i+1)+'</span>';}
 if(k==='team'){value=teamName(r);cls='team-col';}
 if(k==='p')cls='pts';
 if(k==='sg'){cls=r.sg>0?'positive':r.sg<0?'negative':'';value=signed(r.sg);}
 if(k==='apr')value=r.j?num(r.apr)+'%':'—';
 if(k==='form')value='<div class="form-seq" title="Da mais antiga para a mais recente">'+Array.from({length:5},(_,i)=>{const c=r.form[i-(5-r.form.length)];return '<span class="form-pill '+(c?c.toLowerCase():'')+'">'+(c||'–')+'</span>';}).join('')+'</div>';
 return '<td class="'+cls+'">'+value+'</td>';
 }).join('')+'</tr>').join('')+'</tbody></table></div>';
}
function duel(g){
 const h=team(g.home),a=team(g.away);
 return '<div class="duel"><div class="duel-team">'+avatar(h)+'<span>'+esc(h.name)+'</span></div><div class="score">'+(played(g)?g.homeScore+' – '+g.awayScore:'— × —')+'</div><div class="duel-team">'+avatar(a)+'<span>'+esc(a.name)+'</span></div></div>';
}
function recentHTML(){
 const list=sortedGames(data.mode==='knockout'?knockGames():data.games).filter(played).slice(0,4);
 if(!list.length)return empty('⚽','Sem resultados ainda','As últimas partidas finalizadas aparecerão aqui.','new-game','+ Registrar partida');
 return '<div class="recent-list">'+list.map(g=>'<div class="recent-item"><div class="recent-date">'+roundLabel(g)+(g.date?' · '+fmtDate(g.date):'')+'</div>'+duel(g)+'</div>').join('')+'</div>';
}
function highlight(label,value,title,sub,type=''){return '<article class="highlight '+type+'"><div class="highlight-label">'+esc(label)+'</div><div class="highlight-value">'+esc(value)+'</div><div class="highlight-team">'+esc(title)+'</div><small>'+esc(sub)+'</small></article>';}
function best(rows,key,dir,label,unit,type,desc){
 const eligible=rows.filter(r=>r.j>0);
 if(!eligible.length)return highlight(label,'—','Sem resultados','Aguardando jogos finalizados',type);
 const value=(dir==='max'?Math.max:Math.min)(...eligible.map(r=>r[key]));
 const names=eligible.filter(r=>r[key]===value).map(r=>r.name).join(' · ');
 return highlight(label,value+' '+unit,names,desc,type);
}
function highlightsHTML(rows){return best(rows,'gp','max','TIME ARTILHEIRO','gols','','Mais gols marcados')+best(rows,'gc','min','MELHOR DEFESA','gols','','Menos gols sofridos')+best(rows,'gc','max','DEFESA MAIS FRACA','gols','bad','Mais gols sofridos')+best(rows,'gp','min','ATAQUE MENOS EFETIVO','gols','warning','Menos gols marcados');}
function gameList(){
 const teamFilter=$('game-team').value||'all',status=$('game-status').value;
 let games=[...data.games].filter(g=>(teamFilter==='all'||g.home===teamFilter||g.away===teamFilter)&&(status==='all'||(status==='played'?played(g):!played(g))));
 $('game-count').textContent=data.games.length;
 $('games-list').innerHTML=games.length?'<div class="games-list">'+games.map(g=>'<div class="game-row"><div class="game-meta"><strong>'+roundLabel(g)+'</strong>'+dateLabel(g.date)+'</div>'+duel(g)+'<div class="game-state"><span class="tag '+(played(g)?'done':'pending')+'">'+(played(g)?'Finalizada':'Pendente')+'</span></div><div class="game-actions"><button class="button outline mini" data-action="edit-game" data-id="'+esc(g.id)+'">Editar</button><button class="button danger-text mini" data-action="delete-game" data-id="'+esc(g.id)+'">Limpar</button></div></div>').join('')+'</div>':empty('⚽',data.games.length?'Nenhuma partida encontrada':'Nenhuma partida cadastrada',data.games.length?'Altere os filtros para ver outros jogos.':'Registre a primeira partida para calcular os resultados.',data.games.length?null:'new-game','+ Nova partida');
}
function updateFilters(){const select=$('game-team'),old=select.value;select.innerHTML='<option value="all">Todos os times</option>'+data.teams.map(t=>'<option value="'+esc(t.id)+'">'+esc(t.name)+'</option>').join('');if([...select.options].some(o=>o.value===old))select.value=old;}
function teamList(rows){
 $('team-count').textContent=data.teams.length;
 $('teams-list').innerHTML=rows.length?'<div class="teams-grid">'+rows.map(r=>'<article class="team-card">'+teamName(r)+'<div class="team-info"><div><small>Jogos</small><strong>'+r.j+'</strong></div><div><small>Vitórias</small><strong>'+r.v+'</strong></div><div><small>Gols</small><strong>'+r.gp+'</strong></div></div><div class="button-group"><button class="button outline mini" data-action="edit-team" data-id="'+esc(r.id)+'">Editar</button><button class="button danger-text mini" data-action="delete-team" data-id="'+esc(r.id)+'">Excluir</button></div></article>').join('')+'</div>':empty('◈','Nenhum time cadastrado','Cadastre os participantes para começar a lançar placares.','new-team','+ Novo time');
}
function chart(rows,key,red){
 const eligible=rows.filter(r=>r.j).sort((a,b)=>b[key]-a[key]||a.name.localeCompare(b.name,'pt-BR'));
 if(!eligible.length)return empty('▥','Sem dados','Aguardando partidas finalizadas.');
 const max=Math.max(1,...eligible.map(r=>r[key]));
 return eligible.map(r=>'<div class="bar-line">'+teamName(r)+'<div class="bar-track" role="meter" aria-label="'+esc(r.name)+'" aria-valuemin="0" aria-valuemax="'+max+'" aria-valuenow="'+r[key]+'"><div class="bar-fill '+(red?'red':'')+'" style="width:'+100*r[key]/max+'%"></div></div><div class="bar-num">'+r[key]+'</div></div>').join('');
}
function averages(rows){
 if(!rows.some(r=>r.j))return empty('▥','Sem partidas finalizadas','As médias são calculadas assim que houver resultados.');
 return '<div class="table-wrap"><table><thead><tr><th class="team-col">Time</th><th>J</th><th>GP / jogo</th><th>GC / jogo</th><th>Vitórias</th><th>Sem sofrer gols</th><th>Sem marcar</th><th>APR</th></tr></thead><tbody>'+rows.map(r=>'<tr><td class="team-col">'+teamName(r)+'</td><td>'+r.j+'</td><td class="positive">'+(r.j?num(r.gp/r.j):'—')+'</td><td>'+(r.j?num(r.gc/r.j):'—')+'</td><td>'+r.v+'</td><td>'+r.clean+'</td><td>'+r.blank+'</td><td>'+(r.j?num(r.apr)+'%':'—')+'</td></tr>').join('')+'</tbody></table></div>';
}
function recordHTML(rows){
 const games=(data.mode==='knockout'?knockGames():data.games).filter(played);
 function gameRecord(label,fn,sub){
  if(!games.length)return highlight(label,'—','Sem resultados','Aguardando jogos finalizados','neutral');
  const max=Math.max(...games.map(fn)),ties=games.filter(g=>fn(g)===max);
  return highlight(label,max+' gols',ties.map(g=>team(g.home).name+' '+g.homeScore+' × '+g.awayScore+' '+team(g.away).name).join(' · '),sub,'neutral');
 }
 return gameRecord('MAIOR GOLEADA',g=>Math.abs(g.homeScore-g.awayScore),'Maior diferença no placar')+gameRecord('JOGO COM MAIS GOLS',g=>g.homeScore+g.awayScore,'Total de gols em uma partida')+best(rows,'v','max','MAIS VITÓRIAS','vit.','','Maior número de vitórias')+best(rows,'clean','max','MAIS JOGOS SEM SOFRER','jogos','','Partidas com defesa invicta');
}
function render(){
 const rows=calculate();
 $('champ-title').textContent=data.name;document.title=data.name+' | Gestão de Campeonato';$('competition-name').value=data.name;
 $('metrics').innerHTML=metricHTML();$('table-metrics').innerHTML=metricHTML();
 $('quick-table').innerHTML=modeTable(rows,false);$('full-table').innerHTML=modeTable(rows,true);
 $('recent-games').innerHTML=recentHTML();
 $('highlights-home').innerHTML=highlightsHTML(rows);$('highlights-stats').innerHTML=highlightsHTML(rows);
 $('getting-started').innerHTML=!data.teams.length?'<div class="start-panel"><div><h2>Comece seu campeonato</h2><p>Cadastre os times e lance as partidas. Você também pode testar o painel com dados fictícios.</p></div><div class="button-group"><button class="button outline" data-action="demo">Carregar exemplo</button><button class="button primary" data-action="new-team">+ Adicionar time</button></div></div>':'';
 updateFilters();gameList();teamList(rows);
 if(data.mode==='knockout')renderKnock();else renderPlayoffs(rows); modeUI(); setupUI();
 $('attack-chart').innerHTML=chart(rows,'gp',false);$('defense-chart').innerHTML=chart(rows,'gc',true);$('average-table').innerHTML=averages(rows);$('records').innerHTML=recordHTML(rows);
}
const views={overview:'Visão geral',table:'Classificação',games:'Partidas',playoffs:'Mata-mata',teams:'Times',stats:'Estatísticas',settings:'Configurações'};
function view(name){if(!views[name])return;currentView=name;document.querySelectorAll('.view').forEach(x=>x.hidden=x.id!==name);document.querySelectorAll('.nav-item').forEach(x=>{x.classList.toggle('active',x.dataset.view===name);if(x.dataset.view===name)x.setAttribute('aria-current','page');else x.removeAttribute('aria-current');});$('breadcrumb').textContent=views[name];window.scrollTo({top:0,behavior:'instant'});}
const modal=$('modal');
function openModal(title,desc,body){$('modal-title').textContent=title;$('modal-desc').textContent=desc;$('modal-body').innerHTML=body;if(!modal.open)modal.showModal();}
function closeModal(){modal.close();}
$('close-modal').addEventListener('click',closeModal);
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeModal();}});
function actions(label){return '<div class="form-actions"><button type="button" class="button outline" data-action="close-modal">Cancelar</button><button class="button primary" type="submit">'+label+'</button></div>';}
function formError(msg){$('form-error').textContent=msg;$('form-error').hidden=false;}
function teamModal(id=null,after=null){
 const t=id?team(id):null;
 openModal(t?'Editar time':'Cadastrar time',t?'As alterações aparecerão em todas as partidas.':'Informe o nome e escolha uma cor de identificação.',
 '<form id="team-form"><div class="form-grid"><div class="form-field"><label for="team-name-input">Nome do time</label><input id="team-name-input" maxlength="60" required placeholder="Ex.: Atlético" value="'+esc(t?.name||'')+'"></div><div class="form-field"><label for="team-color">Cor do time</label><input id="team-color" type="color" value="'+(t?.color||palette[data.teams.length%palette.length])+'"></div></div><p class="form-error" id="form-error" role="alert" hidden></p>'+actions(t?'Salvar alterações':'Cadastrar time')+'</form>');
 $('team-form').addEventListener('submit',e=>{
  e.preventDefault();const name=$('team-name-input').value.trim(),color=$('team-color').value;
  if(!name)return formError('Informe um nome para o time.');
  if(data.teams.some(x=>x.id!==id&&x.name.toLocaleLowerCase('pt-BR')===name.toLocaleLowerCase('pt-BR')))return formError('Já existe um time com esse nome.');
  if(!t&&!canAddTeam())return formError('Esta fase decisiva já começou. Não é possível incluir outro time sem comprometer resultados.'); const item={id:t?.id||uid(),name,color};if(t)Object.assign(t,item);else{data.teams.push(item);if(data.started){if(data.mode==='groups')assignGroups(data.teams);if(data.mode==='knockout')addKnockTeam(item.id);else if(data.generated){if(data.playoffs)data.playoffs=null; rebuildSchedule();}}}
  persist();closeModal();notice(t?'Time atualizado.':'Time cadastrado com sucesso.');if(after)after();
 });
}
function gameModal(id=null,draft=null){
 if(data.mode==='knockout'){if(modal.open)closeModal();view('playoffs');return;}
 if(data.teams.length<2){
  teamModal(null,()=>{if(data.teams.length>=2)gameModal(id,draft);else notice('Cadastre pelo menos dois times para registrar uma partida.');});return;
 }
 const old=id?data.games.find(g=>g.id===id):null; if(!old&&!draft){const next=data.games.find(g=>!played(g));if(next)return gameModal(next.id);return notice('Nenhuma partida pendente. Adicione mais times para gerar confrontos.');}
 const g=draft||old||{home:'',away:'',homeScore:null,awayScore:null,date:'',round:''};
 const options=val=>'<option value="" disabled '+(!val?'selected':'')+'>Selecione o time</option>'+data.teams.map(t=>'<option value="'+esc(t.id)+'" '+(t.id===val?'selected':'')+'>'+esc(t.name)+'</option>').join('');
 openModal(old?'Editar partida':'Nova partida','Informe os times e os placares. Você pode salvar um jogo pendente.',
 '<div class="team-options"><p>Time ainda não cadastrado?</p><button class="text-button" id="inline-team" type="button">+ Adicionar time</button></div><form id="game-form"><div class="form-grid"><div class="form-field"><label for="home">Time mandante</label><select id="home" required>'+options(g.home)+'</select></div><div class="form-field"><label for="away">Time visitante</label><select id="away" required>'+options(g.away)+'</select></div><div class="form-field"><label for="home-score">Gols do mandante</label><input class="score-input" type="number" id="home-score" min="0" max="999" step="1" inputmode="numeric" placeholder="—" value="'+esc(g.homeScore??'')+'"></div><div class="form-field"><label for="away-score">Gols do visitante</label><input class="score-input" type="number" id="away-score" min="0" max="999" step="1" inputmode="numeric" placeholder="—" value="'+esc(g.awayScore??'')+'"></div><div class="form-field full"><p class="field-hint">Deixe os dois placares vazios para salvar a partida como pendente. Um empate por 0 a 0 deve ser preenchido com dois zeros.</p></div><div class="form-field"><label for="round">Rodada (opcional)</label><input id="round" maxlength="40" placeholder="Ex.: 1" value="'+esc(g.round)+'"></div><div class="form-field"><label for="game-date">Data (opcional)</label><input id="game-date" type="date" value="'+esc(g.date)+'"></div></div><p class="form-error" id="form-error" role="alert" hidden></p>'+actions(old?'Salvar alterações':'Salvar partida')+'</form>');
 if(old){$('home').disabled=true;$('away').disabled=true;}
 const readDraft=()=>({home:$('home').value,away:$('away').value,homeScore:$('home-score').value===''?null:Number($('home-score').value),awayScore:$('away-score').value===''?null:Number($('away-score').value),round:$('round').value.trim(),date:$('game-date').value});
 $('inline-team').addEventListener('click',()=>{const d=readDraft();teamModal(null,()=>gameModal(id,d));});
 $('game-form').addEventListener('submit',e=>{
  e.preventDefault();const draft=readDraft();
  if(!draft.home||!draft.away||draft.home===draft.away)return formError('Selecione dois times diferentes.'); if(old&&(draft.home!==old.home||draft.away!==old.away))return formError('Os confrontos são definidos automaticamente. Altere somente placar, data ou rodada.'); if(data.playoffs&&Object.values(data.playoffs.scores).some(played))return formError('A fase decisiva já tem resultados. Reinicie-a antes de alterar a primeira fase.'); if(data.playoffs)data.playoffs=null;
  if(!((draft.homeScore===null&&draft.awayScore===null)||(isScore(draft.homeScore)&&isScore(draft.awayScore))))return formError('Preencha os dois placares com números inteiros de 0 a 999, ou deixe ambos vazios.');
  const item={id:old?.id||uid(),...draft,created:old?.created||Date.now()};if(old)Object.assign(old,item);else data.games.push(item); 
  persist();closeModal();notice(old?'Partida atualizada. Classificação recalculada.':'Partida cadastrada com sucesso.');
 });
}
function confirmAction(title,desc,label,callback,destructive=true){
 openModal(title,'','<p class="confirm-text">'+esc(desc)+'</p><div class="form-actions"><button class="button outline" data-action="close-modal">Cancelar</button><button id="confirm" class="button '+(destructive?'danger-button':'primary')+'">'+esc(label)+'</button></div>');
 $('confirm').addEventListener('click',()=>{closeModal();callback();});
}
function download(name,content,type){const blob=new Blob([content],{type});const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);}
function backup(){download('backup-campeonato.json',JSON.stringify(data,null,2),'application/json');notice('Backup exportado. Guarde-o em um local seguro.');}
function csv(){const cell=v=>{const text=typeof v==='string'&&/^[\s]*[=+@-]/.test(v)?"'"+v:String(v);return '"'+text.replace(/"/g,'""')+'"';};const header=['Posição','Grupo','Time','P','J','V','E','D','GP','GC','SG','Aproveitamento (%)','Últimos 5'];const ranked=calculate();const rows=ranked.map((r,i)=>[data.mode==='groups'?ranked.filter(x=>x.group===r.group).indexOf(r)+1:i+1,r.group||'',r.name,r.p,r.j,r.v,r.e,r.d,r.gp,r.gc,r.sg,num(r.apr),r.form.join(' ')]);download('classificacao.csv','\uFEFF'+[header,...rows].map(r=>r.map(cell).join(';')).join('\r\n'),'text/csv;charset=utf-8');}
function demo(){
 const ts=['Atlético Verde','Real Norte','Estrela Azul','União FC','Fênix','Vila Nova','Alvorada','Nacional'].map((name,i)=>({id:uid(),name,color:palette[i]}));
 const games=[];[[0,1,3,1],[2,3,2,0],[4,5,1,1],[6,7,0,2],[0,2,2,2],[1,3,4,1],[4,6,0,0],[5,7,2,3],[0,4,5,0],[2,6,3,1],[1,7,1,2],[3,5,0,1],[0,6,2,0],[2,4,1,0],[1,5,0,0],[3,7,2,2],[0,7,null,null],[1,2,null,null]].forEach(([a,b,x,y],i)=>games.push({id:uid(),home:ts[a].id,away:ts[b].id,homeScore:x,awayScore:y,round:String(Math.floor(i/4)+1),date:'',created:Date.now()+i}));
 const load=()=>{data={...EMPTY(),name:'Copa de Demonstração',teams:ts,games: data.mode==='league'?games:[],mode:data.mode}; data.started=true;data.generated=data.mode!=='knockout';if(data.mode==='groups')assignGroups(data.teams);if(data.mode!=='knockout')rebuildSchedule();persist();view('overview');notice('Exemplo fictício carregado. Reinicie a competição nas configurações quando quiser usar seus dados.');};
 if(data.teams.length||data.games.length)confirmAction('Carregar exemplo','Isso substituirá os times e os jogos atuais. Exporte um backup antes de continuar.','Substituir dados',load);else load();
}
function action(name,id){
 switch(name){
 case 'start-setup':startSetup();break;
 case 'generate-schedule':scheduleModal();break;
 case 'choose-mode':chooseMode();break;
 case 'select-mode':selectMode(id);break;
 case 'next-knock':nextKnock();break;
 case 'knock-score':knockModal(id);break;
 case 'close-modal':closeModal();break;
 case 'new-team':teamModal();break;
 case 'edit-team':teamModal(id);break;
 case 'new-game':gameModal();break;
 case 'edit-game':gameModal(id);break;
 case 'start-playoffs':startPlayoffs();break;
 case 'reset-playoffs':resetPlayoffs();break;
 case 'playoff-score':playoffModal(id);break;
 case 'edit-title':view('settings');$('competition-name').focus();break;
 case 'delete-team':{if(data.mode==='knockout'&&data.knock){notice('Não é possível excluir times com chave iniciada.',true);break;}if(data.playoffs?.seeds.includes(id)){notice('Este time participa da fase final. Reinicie o mata-mata antes de excluí-lo.',true);break;}const t=team(id);const linked=data.games.filter(g=>g.home===id||g.away===id).length;confirmAction('Excluir '+t.name+'?',linked?'Este time tem '+linked+' partida(s). Todas elas também serão excluídas e a classificação será recalculada.':'O time será removido do campeonato.','Excluir time',()=>{data.teams=data.teams.filter(x=>x.id!==id);data.games=data.games.filter(g=>g.home!==id&&g.away!==id);rebuildSchedule();persist();notice('Time excluído.');});break;}
 case 'delete-game': {if(data.playoffs&&Object.values(data.playoffs.scores).some(played))return notice('Reinicie a fase final antes de remover um resultado.',true);confirmAction('Limpar resultado?','O confronto continuará na tabela como pendente.','Limpar placar',()=>{const g=data.games.find(x=>x.id===id);g.homeScore=g.awayScore=null;data.playoffs=null;persist();notice('Resultado limpo.');});break;}
 case 'backup':backup();break;
 case 'csv':csv();break;
 case 'import':$('import-file').click();break;
 case 'demo':demo();break;
 case 'reset':confirmAction('Reiniciar toda a competição?','Todos os times, partidas e estatísticas serão apagados deste navegador. Esta ação não pode ser desfeita sem um backup.','Reiniciar competição',()=>{data={...EMPTY(),mode:data.mode};persist();view('overview');notice('Competição reiniciada.');});break;
 }
}
document.addEventListener('click',e=>{const b=e.target.closest('button[data-action],button[data-view]');if(!b)return;if(b.dataset.action)action(b.dataset.action,b.dataset.id);else if(b.dataset.view)view(b.dataset.view);});
$('quick-game').addEventListener('click',()=>gameModal());
$('game-team').addEventListener('change',gameList);$('game-status').addEventListener('change',gameList);
$('champ-form').addEventListener('submit',e=>{e.preventDefault();const name=$('competition-name').value.trim();if(!name){notice('Informe um nome válido.',true);return;}data.name=name;persist();notice('Nome do campeonato atualizado.');});
$('import-file').addEventListener('change',async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;try{if(file.size>10*1024*1024)throw Error('O backup deve ter até 10 MB.');const next=normalize(JSON.parse(await file.text()));confirmAction('Restaurar backup?','Os dados atuais serão substituídos por '+next.teams.length+' time(s) e '+next.games.length+' partida(s) do backup.','Restaurar backup',()=>{data=next;persist();view('overview');notice('Backup restaurado com sucesso.');},false);}catch(err){notice('Não foi possível importar: '+err.message,true);}});
// A fase decisiva usa uma chave congelada quando a primeira fase é encerrada.
function playoffSeed(rows){if(!data.generated)return null;if(data.mode==='groups'){const a=rows.filter(r=>r.group==='A'),b=rows.filter(r=>r.group==='B');return a.length<3||b.length<3?null:[a[0],b[0],a[1],b[1],a.at(-1),b.at(-1)].map(r=>r.id);}return rows.length<6?null:[...rows.slice(0,4),...rows.slice(-2)].map(r=>r.id);}
function playoffWinner(g){if(!g||!g.home||!g.away||!played(g))return null;
 return g.homeScore>g.awayScore?g.home:g.awayScore>g.homeScore?g.away:g.homePens>g.awayPens?g.home:g.away;
}
function playoffLoser(g){const winner=playoffWinner(g);return winner?(winner===g.home?g.away:g.home):null;}
function playoffMatches(p){
 const s=p.seeds,r=p.scores;
 const semi1={...r.semi1,home:s[0],away:s[3]},semi2={...r.semi2,home:s[1],away:s[2]};
 return {semi1,semi2,final:{...r.final,home:playoffWinner(semi1),away:playoffWinner(semi2)},third:{...r.third,home:playoffLoser(semi1),away:playoffLoser(semi2)},bostinha:{...r.bostinha,home:s[4],away:s[5]}};
}
function makePlayoffs(rows){
 return {seeds:playoffSeed(rows),teamCount:rows.length,scores:{semi1:blankPlayoffScore(),semi2:blankPlayoffScore(),final:blankPlayoffScore(),third:blankPlayoffScore(),bostinha:blankPlayoffScore()}};
}
const playoffLabels={semi1:'Semifinal 1',semi2:'Semifinal 2',final:'Grande final',third:'Disputa de 3º lugar',bostinha:'Jogo do Bostinha'};
function playoffCard(key,g,p,preview){
 const resolved=Boolean(g.home&&g.away),winner=preview?null:playoffWinner(g);
 const title=playoffLabels[key],subtitle=key==='semi1'?(data.mode==='groups'?'1º A × 2º B':'1º × 4º'):key==='semi2'?(data.mode==='groups'?'1º B × 2º A':'2º × 3º'):key==='final'?'Vencedores das semifinais':key==='third'?'Perdedores das semifinais':data.mode==='groups'?'Último A × Último B':(p.teamCount-1)+'º × '+p.teamCount+'º';
 function slot(id,placeholder,score,pens){
   const t=id?team(id):null;
   return '<div class="playoff-slot '+(winner===id&&winner?'winner':'')+'">'+(t?teamName(t):'<span class="playoff-placeholder">'+placeholder+'</span>')+'<div class="playoff-goals">'+(played(g)&&!preview?score:'—')+(isScore(pens)&&!preview?'<small>('+pens+' pên.)</small>':'')+'</div></div>';
 }
 const loser=winner?(winner===g.home?g.away:g.home):null;
 let status=preview?'Projeção':winner?'Finalizada':resolved?'Aguardando placar':'Aguardando semifinal';
 return '<article class="panel playoff-card '+(key==='bostinha'?'playoff-bostinha':key==='third'?'playoff-third':'')+'"><div class="playoff-card-head"><div><h2>'+title+'</h2><p>'+subtitle+'</p></div><span class="tag '+(winner?'done':'pending')+'">'+status+'</span></div>'+slot(g.home,key==='final'?'Vencedor da semifinal 1':key==='third'?'Perdedor da semifinal 1':'A definir',g.homeScore,g.homePens)+slot(g.away,key==='final'?'Vencedor da semifinal 2':key==='third'?'Perdedor da semifinal 2':'A definir',g.awayScore,g.awayPens)+
 (winner?'<div class="playoff-result '+(key==='bostinha'?'loser-result':'')+'">'+(key==='final'?'🏆 Campeão: ':key==='third'?'🥉 3º lugar: ':key==='bostinha'?'Bostinha: ':'Classificado: ')+esc(team(key==='bostinha'?loser:winner).name)+(key==='third'?'<br><span class="playoff-fourth">4º lugar: '+esc(team(loser).name)+'</span>':'')+'</div>':'')+
 (!preview&&resolved?'<div class="playoff-card-actions"><button class="button '+(winner?'outline':'primary')+'" data-action="playoff-score" data-id="'+key+'">'+(winner?'Editar resultado':'Lançar placar')+'</button></div>':'')+'</article>';
}
function renderPlayoffs(rows){
 const p=data.playoffs,projected=playoffSeed(rows),eligible=!!projected;
 $('playoff-overview').innerHTML='<div class="start-panel playoff-entry"><div><h2>Fase final do campeonato</h2><p>'+ (p?'Acompanhe as semifinais, a final, a disputa de 3º lugar e o jogo do Bostinha.':eligible?'Confira a projeção do mata-mata pela classificação atual.':'Cadastre pelo menos seis times para montar os confrontos.')+'</p></div><button class="button primary" data-view="playoffs">Ver mata-mata ›</button></div>';
 $('playoff-actions').innerHTML=p?'<button class="button outline" data-action="reset-playoffs">Reiniciar fase final</button>':eligible?'<button class="button primary" data-action="start-playoffs">Iniciar mata-mata</button>':'';
 if(!p&&!eligible){$('playoff-status').innerHTML='';$('playoff-bracket').innerHTML='<article class="panel">'+empty('🏆','Mínimo de 6 times','São necessários quatro semifinalistas e dois times diferentes para o jogo do Bostinha.','new-team','Cadastrar time')+'</article>';return;}
 const active=p||makePlayoffs(rows),g=playoffMatches(active);
 const changed=p&&(!projected||p.teamCount!==rows.length||p.seeds.some((id,i)=>projected[i]!==id));
 $('playoff-status').innerHTML='<div class="playoff-info '+(changed?'playoff-alert':'')+'"><strong>'+ (changed?'A classificação mudou':p?'Chave definida':'Prévia da fase final')+'</strong><p>'+ (changed?'Os confrontos permanecem os que foram definidos inicialmente. Para atualizá-los, reinicie a fase final e inicie novamente.':p?'Os confrontos foram fixados. Lance os resultados das semifinais para definir a final e a disputa de 3º lugar.':'A projeção acompanha a tabela automaticamente. Após concluir a primeira fase, clique em Iniciar mata-mata para fixar os confrontos.')+'</p></div>';
 $('playoff-bracket').innerHTML='<div class="playoff-grid"><div class="playoff-column"><h2 class="playoff-heading">Semifinais</h2>'+playoffCard('semi1',g.semi1,active,!p)+playoffCard('semi2',g.semi2,active,!p)+'</div><div class="playoff-column playoff-final"><h2 class="playoff-heading">Decisão do título</h2>'+playoffCard('final',g.final,active,!p)+'</div></div><div class="playoff-side-games"><div class="playoff-bottom"><h2 class="playoff-heading">Disputa pelo bronze</h2>'+playoffCard('third',g.third,active,!p)+'</div><div class="playoff-bottom"><h2 class="playoff-heading">Disputa dos dois últimos</h2>'+playoffCard('bostinha',g.bostinha,active,!p)+'</div></div><div class="table-notes playoff-notes">Os resultados do mata-mata não alteram a classificação nem as estatísticas da primeira fase. Em caso de empate, informe o resultado dos pênaltis.</div>';
}
function startPlayoffs(){
 if(data.playoffs)return;
 if(data.mode==='knockout')return startKnock();const rows=calculate();if(!playoffSeed(rows))return notice('Cadastre pelo menos seis times (três por grupo).',true);
 const pending=data.games.filter(g=>!played(g)).length,unplayed=rows.filter(r=>!r.j).length;
 if(!data.generated)return notice('Gere a tabela primeiro.',true);const extra=(pending?' Existem '+pending+' jogos pendentes.':'')+(unplayed?' Há '+unplayed+' times sem partidas finalizadas.':'');
 confirmAction('Iniciar mata-mata?',' '+(data.mode==='groups'?'Os dois primeiros de cada grupo e os últimos de cada grupo serão fixados na fase final.':'Os quatro primeiros e os dois últimos colocados da tabela atual serão fixados na fase final.')+''+extra+' Confirme somente se a classificação estiver pronta.','Iniciar fase final',()=>{data.playoffs=makePlayoffs(calculate());persist();notice('Mata-mata iniciado. Registre os placares na fase final.');},false);
}
function resetPlayoffs(){
 if(!data.playoffs)return;
 confirmAction('Reiniciar mata-mata?','Todos os placares da fase final serão apagados. Os times, partidas e resultados da primeira fase permanecem intactos.','Reiniciar fase final',()=>{data.playoffs=null;persist();notice('Fase final reiniciada. A prévia voltou a acompanhar a classificação.');});
}
function playoffModal(key){
 const p=data.playoffs;if(!p||!Object.hasOwn(playoffLabels,key))return;
 const g=playoffMatches(p)[key];if(!g.home||!g.away)return;
 const field=(id,label,value)=>'<div class="form-field"><label for="'+id+'">'+esc(label)+'</label><input id="'+id+'" class="score-input" type="number" min="0" max="999" step="1" inputmode="numeric" placeholder="—" value="'+esc(value??'')+'"></div>';
 const hasFinal=key.startsWith('semi')&&(played(p.scores.final)||played(p.scores.third));
 openModal(playoffLabels[key],team(g.home).name+' × '+team(g.away).name,
 '<form id="playoff-form"><div class="form-grid">'+field('po-home',team(g.home).name,g.homeScore)+field('po-away',team(g.away).name,g.awayScore)+'<div id="po-pen-hint" class="full" hidden><p class="field-hint">Empate no tempo normal: preencha os pênaltis para determinar o vencedor.</p></div><div id="po-pens-home" hidden>'+field('po-home-pen','Pênaltis · '+team(g.home).name,g.homePens)+'</div><div id="po-pens-away" hidden>'+field('po-away-pen','Pênaltis · '+team(g.away).name,g.awayPens)+'</div><p class="field-hint full">Deixe ambos os placares vazios para remover o resultado.'+(hasFinal?' Se o vencedor mudar, os resultados da final e do terceiro lugar serão apagados.':'')+'</p></div><p class="form-error" id="form-error" role="alert" hidden></p>'+actions('Salvar resultado')+'</form>');
 const val=id=>$(id).value===''?null:Number($(id).value);
 function togglePens(){const a=val('po-home'),b=val('po-away');const tied=isScore(a)&&isScore(b)&&a===b;
 for(const id of ['po-pen-hint','po-pens-home','po-pens-away'])$(id).hidden=!tied;
 for(const id of ['po-home-pen','po-away-pen']){$(id).disabled=!tied;$(id).required=tied;}
 }
 $('po-home').addEventListener('input',togglePens);$('po-away').addEventListener('input',togglePens);togglePens();
 $('playoff-form').addEventListener('submit',e=>{
  e.preventDefault();const homeScore=val('po-home'),awayScore=val('po-away'),tied=isScore(homeScore)&&isScore(awayScore)&&homeScore===awayScore;
  const next={homeScore,awayScore,homePens:tied?val('po-home-pen'):null,awayPens:tied?val('po-away-pen'):null};
  if(!validPlayoffScore(next))return formError('Informe os dois placares inteiros. Em caso de empate, os pênaltis devem definir um vencedor.');
  const changed=key.startsWith('semi')&&playoffWinner(g)!==playoffWinner({...g,...next});
  const cleared=changed&&(played(p.scores.final)||played(p.scores.third));
  p.scores[key]=next;if(changed){p.scores.final=blankPlayoffScore();p.scores.third=blankPlayoffScore();}
  persist();closeModal();notice(cleared?'Resultado atualizado. Os placares da final e do terceiro lugar foram removidos porque um semifinalista mudou de posição.':'Resultado da fase final salvo.');
 });
}
const MODE_NAMES={league:'Pontos corridos + mata-mata',groups:'Grupos A × B + mata-mata',knockout:'Mata-mata direto'};
function assignGroups(teams){for(const t of teams){if(t.group)continue;const a=teams.filter(x=>x.group==='A').length,b=teams.filter(x=>x.group==='B').length;t.group=a<=b?'A':'B';}}
function pairKey(a,b){return JSON.stringify([a,b].sort());}
// Choose as many unique cross-group fixtures as possible, balancing degrees
// on each side. Played fixtures are immutable and count toward the target.
function chooseGroupFixtures(done,remaining,target){
 const a=shuffle(data.teams.filter(t=>t.group==='A')),b=shuffle(data.teams.filter(t=>t.group==='B'));
 if(!a.length||!b.length)return [];
 const degree=new Map(data.teams.map(t=>[t.id,0]));
 done.forEach(g=>{degree.set(g.home,degree.get(g.home)+1);degree.set(g.away,degree.get(g.away)+1);});
 const indices=new Map([...a,...b].map((t,i)=>[t.id,i+1])),sink=a.length+b.length+1;
 const graph=Array.from({length:sink+1},()=>[]);
 function edge(u,v,cap,cost,fixture=null){
  const f={to:v,rev:graph[v].length,cap,cost,fixture},r={to:u,rev:graph[u].length,cap:0,cost:-cost};
  graph[u].push(f);graph[v].push(r);return f;
 }
 // Marginal costs penalize adding matches to teams that already have more.
 for(const t of a){const d=degree.get(t.id);for(let i=d;i<Math.min(target,b.length);i++)edge(0,indices.get(t.id),1,i*2+1);}
 for(const t of b){const d=degree.get(t.id);for(let i=d;i<Math.min(target,a.length);i++)edge(indices.get(t.id),sink,1,i*2+1);}
 const matches=[];
 for(const g of shuffle(remaining)){const home=team(g.home),away=team(g.away);if(!home||!away||home.group===away.group)continue;
  const u=indices.get(home.group==='A'?home.id:away.id),v=indices.get(home.group==='B'?home.id:away.id);
  matches.push(edge(u,v,1,0,g));
 }
 // Successive shortest augmenting paths, including reverse edges.
 while(true){
  const dist=Array(graph.length).fill(Infinity),prev=Array(graph.length).fill(null),queued=Array(graph.length).fill(false),q=[0];dist[0]=0;queued[0]=true;
  for(let head=0;head<q.length;head++){const u=q[head];queued[u]=false;
   graph[u].forEach((e,i)=>{if(e.cap>0&&dist[u]+e.cost<dist[e.to]){dist[e.to]=dist[u]+e.cost;prev[e.to]=[u,i];if(!queued[e.to]){queued[e.to]=true;q.push(e.to);}}});
  }
  if(!prev[sink])break;
  for(let v=sink;v!==0;){const [u,i]=prev[v],e=graph[u][i];e.cap--;graph[v][e.rev].cap++;v=u;}
 }
 const chosen=matches.filter(e=>e.cap===0).map(e=>e.fixture),used=new Set(chosen.map(g=>pairKey(g.home,g.away)));
 chosen.forEach(g=>{degree.set(g.home,degree.get(g.home)+1);degree.set(g.away,degree.get(g.away)+1);});
 // If an odd-sized group and an extremely small limit would exclude a team,
 // give that team one fixture, even if its opponent must play one extra.
 for(const t of shuffle(data.teams)){
  if(degree.get(t.id)>0)continue;
  const options=shuffle(remaining).filter(g=>(g.home===t.id||g.away===t.id)&&!used.has(pairKey(g.home,g.away)));
  options.sort((x,y)=>degree.get(x.home===t.id?x.away:x.home)-degree.get(y.home===t.id?y.away:y.home));
  if(options.length){const g=options[0];chosen.push(g);used.add(pairKey(g.home,g.away));degree.set(g.home,degree.get(g.home)+1);degree.set(g.away,degree.get(g.away)+1);}
 }
 return chosen;
}
function groupScheduleSummary(){
 if(data.mode!=='groups'||!data.generated)return '';
 const count=new Map(data.teams.map(t=>[t.id,0]));data.games.forEach(g=>{count.set(g.home,(count.get(g.home)||0)+1);count.set(g.away,(count.get(g.away)||0)+1);});
 function range(group){const d=data.teams.filter(t=>t.group===group).map(t=>count.get(t.id)||0);if(!d.length)return '0';const lo=Math.min(...d),hi=Math.max(...d);return lo===hi?String(lo):lo+' a '+hi;}
 return 'Grupo A: '+range('A')+' jogo(s) por time · Grupo B: '+range('B')+' jogo(s) por time. '+(data.limit!==null?'Meta: '+data.limit+'. ':'')+'Todos seguem participando; diferenças de quantidade são permitidas quando os grupos são desiguais.';
}
function rebuildSchedule(){
 if(data.mode==='knockout'||!data.generated)return;
 const done=data.games.filter(played),seen=new Set(done.map(g=>pairKey(g.home,g.away))),pending=new Map(data.games.filter(g=>!played(g)).map(g=>[pairKey(g.home,g.away),g])),remaining=[];
 for(let i=0;i<data.teams.length;i++)for(let j=i+1;j<data.teams.length;j++){
  const a=data.teams[i],b=data.teams[j],key=pairKey(a.id,b.id);
  if(seen.has(key)||(data.mode==='groups'&&a.group===b.group))continue;
  remaining.push(pending.get(key)||{id:uid(),home:a.id,away:b.id,homeScore:null,awayScore:null,date:'',round:'',created:Date.now()});
 }
 if(data.limit!==null&&data.mode==='groups'){
  if(!data.teams.some(t=>t.group==='A')||!data.teams.some(t=>t.group==='B'))return false;
  const chosen=chooseGroupFixtures(done,remaining,data.limit);remaining.splice(0,remaining.length,...chosen);
 }else if(data.limit!==null){
  const ids=data.teams.map(t=>t.id), degree=new Map(ids.map(id=>[id,0]));
  done.forEach(g=>{degree.set(g.home,degree.get(g.home)+1);degree.set(g.away,degree.get(g.away)+1);});
  const target=data.limit, candidates=shuffle(remaining), chosen=[];
  // Exact residual degree search, bounded to keep the interface responsive.
  let budget=150000;
  function solve(edges){if(--budget<0)return false;const need=ids.map(id=>[id,target-degree.get(id)]).filter(x=>x[1]>0);if(!need.length)return true;
   need.sort((a,b)=>a[1]-edges.filter(g=>g.home===a[0]||g.away===a[0]).length-(b[1]-edges.filter(g=>g.home===b[0]||g.away===b[0]).length));
   const [id,n]=need[0], options=edges.filter(g=>(g.home===id||g.away===id)&&degree.get(g.home)<target&&degree.get(g.away)<target);if(options.length<n)return false;
   const rest=edges.filter(g=>g.home!==id&&g.away!==id);
   function pick(i,left){if(--budget<0)return false;if(!left)return solve(rest);if(options.length-i<left)return false;for(let j=i;j<=options.length-left;j++){const g=options[j];chosen.push(g);degree.set(g.home,degree.get(g.home)+1);degree.set(g.away,degree.get(g.away)+1);if(pick(j+1,left-1))return true;chosen.pop();degree.set(g.home,degree.get(g.home)-1);degree.set(g.away,degree.get(g.away)-1);}return false;}
   return pick(0,n);
  }
  if(ids.some(id=>degree.get(id)>target)||!solve(candidates)){notice('Não foi possível manter a quantidade exata de jogos. Tabela anterior preservada; ajuste a quantidade ou escolha todos os confrontos.',true);return false;}
  remaining.splice(0,remaining.length,...chosen);
 }else remaining.splice(0,remaining.length,...shuffle(remaining));
 // Prefer teams that have waited longest, avoid immediate repeats whenever feasible.
 const last=new Map(),counts=new Map();done.forEach((g,i)=>{for(const id of [g.home,g.away]){last.set(id,i);counts.set(id,(counts.get(id)||0)+1);}});
 const ordered=[];while(remaining.length){
  const pos=done.length+ordered.length;
  const score=g=>{const a=pos-(last.get(g.home)??-1),b=pos-(last.get(g.away)??-1);return Math.min(a,b)*10000+(a+b)*100-(counts.get(g.home)||0)-(counts.get(g.away)||0);};
  let best=0;for(let i=1;i<remaining.length;i++)if(score(remaining[i])>score(remaining[best]))best=i;
  const g=remaining.splice(best,1)[0];g.round=String(pos+1);ordered.push(g);for(const id of [g.home,g.away]){last.set(id,pos);counts.set(id,(counts.get(id)||0)+1);}
 }
 data.games=[...done,...ordered];return true;
}
function modeTable(rows,full){
 if(data.mode==='groups'&&data.started)return ['A','B'].map(g=>'<div class="group-title">Grupo '+g+'</div>'+tableHTML(rows.filter(r=>r.group===g),full)).join('');
 if(data.mode==='knockout')return '<div class="table-notes">Desempenho geral dos times. O campeão é definido exclusivamente pela chave.</div>'+tableHTML(rows,full);
 return tableHTML(rows,full);
}
function chooseMode(){
 openModal('Escolha a modalidade','Cada formato mantém seus próprios dados neste navegador.',
 Object.entries(MODE_NAMES).map(([id,label])=>'<button class="mode-option" data-action="select-mode" data-id="'+id+'"><strong>'+label+'</strong><span>'+({league:'Todos contra todos; semifinal, terceiro lugar, final e Bostinha.',groups:'Grupo A enfrenta Grupo B; dois melhores de cada grupo avançam.',knockout:'Eliminação direta; jogos únicos, final e terceiro lugar.'}[id])+'</span>'+(data.mode===id&&(data.teams.length||data.games.length)?'<small>Continuar campeonato atual</small>':'')+'</button>').join(''));
}
function selectMode(mode){
 if(!Object.hasOwn(MODE_NAMES,mode))return;
 if(mode!==data.mode){try{localStorage.setItem(KEY+'-'+data.mode,JSON.stringify(data));const raw=localStorage.getItem(KEY+'-'+mode);data=raw?normalize(JSON.parse(raw)):{...EMPTY(),mode};}catch(e){return notice('Não foi possível trocar de modalidade.',true);}}
 persist();closeModal();view('overview');
}
function modeUI(){
 $('mode-current').textContent=MODE_NAMES[data.mode];
 const ko=data.mode==='knockout',group=data.mode==='groups';
 $('quick-game').textContent=ko?'Lançar placar':'Próximo jogo';
 document.querySelectorAll('button[data-view="games"]').forEach(b=>b.hidden=ko);
 document.querySelectorAll('.qualification-legend').forEach(x=>{x.hidden=ko;x.innerHTML=group?'<span><i class="q-dot qualified"></i> Dois primeiros de cada grupo: semifinais</span><span><i class="q-dot bottom"></i> Último de cada grupo: Bostinha</span>':'<span><i class="q-dot qualified"></i> 1º ao 4º: semifinais</span><span><i class="q-dot bottom"></i> Dois últimos: Bostinha</span>';});
 $('playoffs').querySelector('.page-head p').textContent=ko?'Eliminação direta com final e disputa de terceiro lugar.':group?'Os dois primeiros de cada grupo disputam o título; os últimos disputam o Bostinha.':'Os quatro primeiros disputam o título e o terceiro lugar. Os dois últimos disputam o jogo do Bostinha.';
 $('games').querySelector('.page-head p').textContent='Calendário automático em ordem de realização. Cadastre os placares sem precisar montar os confrontos.';
 $('games').querySelector('.page-head button').textContent='Próximo jogo';
 $('stats').querySelector('.page-head .tag').textContent=ko?'Mata-mata · partidas finalizadas':'Primeira fase · partidas finalizadas';
 $('table').querySelector('.panel-head p').textContent=ko?'Desempenho nos jogos eliminatórios':group?'Confrontos exclusivamente entre os grupos A e B · 3 pontos por vitória':'Fase classificatória · 3 pontos por vitória · 1 por empate · 0 por derrota';
}
function canAddTeam(){if(data.mode==='knockout'){const r=data.knock?.rounds.at(-1);return !r||r.kind==='pre'||(r.kind==='semi'&&!r.games.some(played))|| (r.kind==='final'&&data.teams.length<4&&!r.games.some(played));}return !data.playoffs||!Object.values(data.playoffs.scores).some(played);}
function normalizeKnock(raw,ids){
 if(raw==null)return null;
 if(!Array.isArray(raw.rounds)||!Array.isArray(raw.waiting)||raw.waiting.some(id=>!ids.has(id)))throw Error('Chave direta inválida.');
 const rounds=raw.rounds.map(r=>{
  if(!['pre','semi','final'].includes(r.kind)||!Array.isArray(r.games)||!Array.isArray(r.byes)||r.byes.some(id=>!ids.has(id)))throw Error('Fase eliminatória inválida.');
  return {kind:r.kind,byes:r.byes,games:r.games.map(g=>{if(!g.id||!ids.has(g.home)||!ids.has(g.away)||g.home===g.away||!validPlayoffScore(g))throw Error('Resultado eliminatório inválido.');return {...g};})};
 });
 return {rounds,waiting:[...raw.waiting]};
}
function knockoutRound(ids){
 const n=ids.length,kind=n===4?'semi':n===2?'final':'pre';let matches=n===4?2:n===2?1:n-Math.pow(2,Math.floor(Math.log2(n-1)));
 const games=[];for(let i=0;i<matches;i++)games.push({id:uid(),home:ids[i*2],away:ids[i*2+1],...blankPlayoffScore(),round:kind==='semi'?'Semifinal':kind==='final'?'Final':'Eliminatória',date:'',created:Date.now()+i});
 return {kind,games,byes:ids.slice(matches*2)};
}
function startKnock(){
 if(data.knock)return;if(!data.started)return notice('Inicie o campeonato primeiro.',true);if(data.teams.length<2)return notice('Cadastre pelo menos dois times.',true);
 data.generated=true;data.knock={rounds:[knockoutRound(shuffle(data.teams.map(t=>t.id)))],waiting:[]};persist();view('playoffs');
}
function addKnockTeam(id){
 const k=data.knock;if(!k)return;
 const r=k.rounds.at(-1);
 if(!r.games.some(played)){k.rounds[k.rounds.length-1]=knockoutRound([...r.games.flatMap(g=>[g.home,g.away]),...r.byes,...k.waiting,id]);k.waiting=[];}else k.waiting.push(id);
}
function knockGames(){return data.knock?.rounds.flatMap(r=>r.games)||[];}
function nextKnock(){
 const k=data.knock,r=k?.rounds.at(-1);if(!r||r.games.some(g=>!played(g))||r.kind==='final')return;
 const ids=[...r.games.map(playoffWinner),...r.byes,...k.waiting];k.waiting=[];
 const next=knockoutRound(ids);
 if(r.kind==='semi'){next.games.push({id:uid(),home:playoffLoser(r.games[0]),away:playoffLoser(r.games[1]),...blankPlayoffScore(),round:'Terceiro lugar',date:'',created:Date.now()+1});}
 k.rounds.push(next);persist();
}
function renderKnock(){
 const k=data.knock,r=k?.rounds.at(-1);
 $('playoff-overview').innerHTML='<div class="start-panel"><div><h2>Chave eliminatória</h2><p>Confira os confrontos e registre os resultados.</p></div><button class="button primary" data-view="playoffs">Ver mata-mata</button></div>';
 $('playoff-actions').innerHTML=!k?'<button class="button primary" data-action="start-playoffs">Iniciar mata-mata</button>':r.kind!=='final'&&r.games.every(played)?'<button class="button primary" data-action="next-knock">Avançar fase</button>':'';
 $('playoff-status').innerHTML=k?.waiting.length?'<div class="playoff-info">Novos times aguardam a próxima fase: '+k.waiting.map(id=>esc(team(id).name)).join(', ')+'</div>':'';
 $('playoff-bracket').innerHTML=!k?'<article class="panel">'+empty('🏆','Mata-mata direto','Cadastre os times e clique em Iniciar mata-mata. Com quatro ou mais times, haverá disputa de terceiro lugar.','new-team','Cadastrar time')+'</article>':k.rounds.map((round,i)=>'<div class="section-head"><h2>'+ (round.kind==='pre'?'Eliminatória '+(i+1):round.kind==='semi'?'Semifinais':'Decisão')+'</h2></div><div class="playoff-side-games">'+round.games.map(g=>'<article class="panel playoff-card"><div class="playoff-card-head"><h2>'+esc(g.round)+'</h2><span class="tag">'+(played(g)?'Finalizada':'Pendente')+'</span></div>'+duel(g)+(played(g)?'<div class="playoff-result">'+(g.homeScore===g.awayScore?'Pênaltis: '+g.homePens+' × '+g.awayPens+' · ':'')+(g.round==='Final'?'🏆 Campeão: ':g.round==='Terceiro lugar'?'🥉 3º lugar: ':'Classificado: ')+esc(team(playoffWinner(g)).name)+'</div>':'')+(i===k.rounds.length-1?'<div class="playoff-card-actions"><button class="button primary" data-action="knock-score" data-id="'+esc(g.id)+'">'+(played(g)?'Editar placar':'Lançar placar')+'</button></div>':'')+'</article>').join('')+'</div>'+(round.byes.length?'<div class="table-notes">Classificados sem jogo nesta fase: '+round.byes.map(id=>esc(team(id).name)).join(', ')+'</div>':'')).join('');
}
function knockModal(id){
 const g=data.knock?.rounds.at(-1)?.games.find(x=>x.id===id);if(!g)return;
 const field=(id,label,val)=>'<div class="form-field"><label for="'+id+'">'+esc(label)+'</label><input id="'+id+'" type="number" min="0" max="999" step="1" value="'+(val??'')+'"></div>';
 openModal(g.round,team(g.home).name+' × '+team(g.away).name,'<form id="knock-form"><div class="form-grid">'+field('kh',team(g.home).name,g.homeScore)+field('ka',team(g.away).name,g.awayScore)+field('kp','Pênaltis mandante',g.homePens)+field('kq','Pênaltis visitante',g.awayPens)+'</div><p class="field-hint">Informe os pênaltis apenas em caso de empate.</p><p id="form-error" class="form-error" hidden></p>'+actions('Salvar placar')+'</form>');
 $('knock-form').addEventListener('submit',e=>{e.preventDefault();const val=id=>$(id).value===''?null:Number($(id).value);const next={homeScore:val('kh'),awayScore:val('ka'),homePens:val('kp'),awayPens:val('kq')};if(!validPlayoffScore(next)||!played(next))return formError('Preencha ambos os placares e, em caso de empate, os pênaltis com vencedor.');Object.assign(g,next);persist();closeModal();notice('Placar salvo.');});
}


function shuffle(items){const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function startSetup(){if(data.started)return;if(data.teams.length<2)return notice('Cadastre pelo menos dois times.',true);data.started=true;if(data.mode==='groups'){data.teams.forEach(t=>t.group=null);assignGroups(shuffle(data.teams));}persist();notice('Campeonato iniciado. Agora gere a tabela de jogos.');}
function scheduleModal(){if(!data.started)return notice('Inicie o campeonato primeiro.',true);if(data.playoffs||data.knock)return notice('A fase eliminatória já está definida.',true);const n=data.teams.length,a=data.teams.filter(t=>t.group==='A').length,b=data.teams.filter(t=>t.group==='B').length,group=data.mode==='groups',max=group?Math.max(a,b):n-1;
 openModal('Gerar tabela de jogos','Sorteio único e sequência equilibrada. Resultados existentes serão preservados.', '<form id="schedule-form">'+(data.mode==='knockout'?'': '<div class="form-field"><label>Partidas por equipe (vazio = todos os adversários)</label><input id="schedule-limit" type="number" min="1" max="'+max+'" value="'+(data.limit??'')+'"></div>'+(group?'<p class="field-hint">Grupo A: '+a+' times · Grupo B: '+b+' times. A quantidade informada é uma meta. Se os grupos forem desiguais, o sorteio equilibra os jogos sem excluir ninguém e sem repetir adversários.</p>':''))+'<div class="form-field"><label>Duração média por partida (minutos, opcional)</label><input id="schedule-minutes" type="number" min="1" max="600" value="'+(data.minutes||'')+'"></div><p id="form-error" class="form-error" hidden></p>'+actions('Gerar tabela')+'</form>');
 $('schedule-form').addEventListener('submit',e=>{e.preventDefault();const limit=$('schedule-limit')?.value?Number($('schedule-limit').value):null,minutes=Number($('schedule-minutes').value)||0;if(group&&(!a||!b))return formError('É necessário ter times nos dois grupos.');if(limit!==null){if(!Number.isInteger(limit)||limit<1||limit>max)return formError('Informe uma quantidade entre 1 e '+max+'.');if(!group&&n*limit%2)return formError('Quantidade impossível: número de times × partidas deve ser par.');}
 const old={limit:data.limit,minutes:data.minutes,generated:data.generated};Object.assign(data,{limit,minutes,generated:true});if(data.mode==='knockout'){closeModal();startKnock();return;}if(!rebuildSchedule()){Object.assign(data,old);return formError('Não foi possível completar essa configuração sem alterar resultados. Escolha outro limite.');}persist();closeModal();view('games');notice(group?'Tabela gerada. '+groupScheduleSummary():'Tabela gerada.');});}
function setupUI(){const n=data.teams.length,ko=data.mode==='knockout', total=ko?(n>=4?n:n===2?1:Math.max(0,n-1)):data.games.length+(n>=6?5:0);const fmt=m=>Math.floor(m/60)+'h '+m%60+'min';$('setup-panel').innerHTML='<div class="start-panel"><div><h2>'+(!data.started?'Cadastro de participantes':!data.generated?'Gerar calendário':'Calendário do campeonato')+'</h2><p>'+n+' times cadastrados'+(data.generated?' · '+total+' jogos previstos':'')+(data.minutes&&data.generated?' · '+fmt(total*data.minutes)+' estimados (sem intervalos)':'')+'</p>'+(!ko&&data.generated&&data.minutes?'<p>Classificatória: '+fmt(data.games.length*data.minutes)+' · Fase final: '+fmt((total-data.games.length)*data.minutes)+'</p>':'')+(data.mode==='groups'&&data.generated?'<p>'+esc(groupScheduleSummary())+'</p>':'')+'</div><div class="button-group"><button class="button outline" data-action="new-team">+ Cadastrar time</button>'+(!data.started?'<button class="button primary" data-action="start-setup">Iniciar campeonato</button>':!data.knock&&!data.playoffs?'<button class="button primary" data-action="generate-schedule">'+(data.generated?'Recalcular tabela':'Gerar tabela de jogos')+'</button>':'')+'</div></div>';}

const mobileSettings=document.createElement('button');mobileSettings.className='nav-item mobile-settings';mobileSettings.dataset.view='settings';mobileSettings.innerHTML='<span class="nav-icon" aria-hidden="true">⚙</span> Config.';$('nav').append(mobileSettings);
render();view('overview');chooseMode();if(initialError)notice(initialError,true);
