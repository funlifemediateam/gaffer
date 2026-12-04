// Fetches public FPL data and writes data.json. Run by .github/workflows/update.yml.
// Edit TEAM_IDS / LEAGUE_ID to change which teams the app covers.
import { writeFileSync } from 'node:fs';
const TEAM_IDS = [10066176];   // teams listed first (your own team first)
const LEAGUE_ID = 84145;       // classic league: every team in it is included

async function buildSnapshot(getJSON, opts, onStep){
  const B='https://fantasy.premierleague.com/api/';
  const step=m=>{try{onStep&&onStep(m)}catch(e){}};
  step('players');const bs=await getJSON(B+'bootstrap-static/');
  step('fixtures');const fx=await getJSON(B+'fixtures/');
  const ev=bs.events;
  const played=ev.filter(e=>e.finished||e.is_current||e.data_checked).map(e=>e.id);
  const lastIds=played.slice(-4);
  const live={};
  for(const g of lastIds){step('minutes GW'+g);const L=await getJSON(B+'event/'+g+'/live/');live[g]=new Map(L.elements.map(x=>[x.id,x.stats]));}
  const cols=['id','web','team','pos','cost','status','chance','news','min','starts','tp','form','ppg','sel','xg90','xa90','sv90','dc90','bonus','yc','pen','ccs','gs','as','cs','tin','rm','ep','rp','tout','cce','cor','dfk','nm'];
  const n=v=>{const x=+v;return isFinite(x)?x:0};
  const players=bs.elements.filter(e=>e.status!=='u'||e.minutes>0).map(e=>[
    e.id,e.web_name,e.team,e.element_type,e.now_cost,e.status,e.chance_of_playing_next_round==null?null:e.chance_of_playing_next_round,
    e.news||'',e.minutes,e.starts||0,e.total_points,n(e.form),n(e.points_per_game),n(e.selected_by_percent),
    n(e.expected_goals_per_90),n(e.expected_assists_per_90),n(e.saves_per_90),n(e.defensive_contribution_per_90),
    e.bonus,e.yellow_cards,e.penalties_order||0,e.cost_change_start,e.goals_scored,e.assists,e.clean_sheets,e.transfers_in_event,
    lastIds.map(g=>{const s=live[g].get(e.id);return s?s.minutes:0}),n(e.ep_next),
    lastIds.map(g=>{const s=live[g].get(e.id);return s?s.total_points:0}),e.transfers_out_event||0,e.cost_change_event||0,
    e.corners_and_indirect_freekicks_order||0,e.direct_freekicks_order||0,
    ((e.first_name||'')+' '+(e.second_name||'')).trim()]);
  let teamIds=((opts&&opts.teamIds)||[]).map(Number);let league=null;
  if(opts&&opts.leagueId){
    step('league table');const L=await getJSON(B+'leagues-classic/'+opts.leagueId+'/standings/');
    league={id:L.league.id,name:L.league.name,rows:L.standings.results.map(r=>[r.entry,r.entry_name,r.player_name,r.rank,r.total])};
    for(const r of league.rows)if(!teamIds.includes(r[0]))teamIds.push(r[0]);
  }
  teamIds=teamIds.slice(0,40);
  const squads={};let k=0;
  for(const teamId of teamIds){
    step('team '+(++k)+' of '+teamIds.length);
    const entry=await getJSON(B+'entry/'+teamId+'/');
    const hist=await getJSON(B+'entry/'+teamId+'/history/');
    const trans=await getJSON(B+'entry/'+teamId+'/transfers/');
    const picks=entry.current_event?await getJSON(B+'entry/'+teamId+'/event/'+entry.current_event+'/picks/'):null;
    squads[teamId]={
      entry:{id:entry.id,name:entry.name,manager:((entry.player_first_name||'')+' '+(entry.player_last_name||'')).trim(),rank:entry.summary_overall_rank,pts:entry.summary_overall_points,gwPts:entry.summary_event_points,bank:entry.last_deadline_bank,value:entry.last_deadline_value,cur:entry.current_event},
      picks:picks&&{event:picks.entry_history.event,chip:picks.active_chip,bank:picks.entry_history.bank,value:picks.entry_history.value,list:picks.picks.map(p=>[p.element,p.position,p.multiplier,p.is_captain?1:0,p.is_vice_captain?1:0])},
      history:{cur:hist.current.map(h=>[h.event,h.points,h.total_points,h.overall_rank,h.event_transfers,h.event_transfers_cost,h.points_on_bench,h.bank,h.value]),chips:hist.chips.map(c=>[c.name,c.event])},
      transfers:trans.map(t=>[t.element_in,t.element_in_cost,t.element_out,t.element_out_cost,t.event])};
  }
  return {v:2,at:new Date().toISOString(),teamIds,squads,leagueId:league?league.id:null,league,
    events:ev.map(e=>[e.id,e.deadline_time,e.finished?1:0,e.is_current?1:0,e.is_next?1:0,e.average_entry_score||0,e.highest_score||0]),
    teams:bs.teams.map(t=>[t.id,t.name,t.short_name,t.code]),
    chips:(bs.chips||[]).map(c=>[c.name,c.number,c.start_event,c.stop_event]),
    cols,players,
    fixtures:fx.map(f=>[f.id,f.event||0,f.team_h,f.team_a,f.team_h_score,f.team_a_score,(f.finished||f.finished_provisional)?1:0,f.kickoff_time]),
    recentGws:lastIds};
}

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
async function getJSON(url){
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept': 'application/json' } });
      if (r.ok) return await r.json();
      if (r.status === 404) throw new Error('404 ' + url);
      console.warn('HTTP', r.status, url);
    } catch (e) { if (String(e.message).startsWith('404')) throw e; console.warn(e.message); }
    await new Promise(s => setTimeout(s, 3000 * (i + 1)));
  }
  throw new Error('Gave up on ' + url);
}
const snap = await buildSnapshot(getJSON, { teamIds: TEAM_IDS, leagueId: LEAGUE_ID }, m => console.log('fetching', m));
if (!snap.players || snap.players.length < 300) throw new Error('Suspiciously small player list');
writeFileSync('data.json', JSON.stringify(snap));
console.log('Wrote data.json with', snap.players.length, 'players and', Object.keys(snap.squads).length, 'teams');
