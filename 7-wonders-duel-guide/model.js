"use strict";

const categories = [
  ["blue","市政建築","藍牌上的勝利分","▤"],
  ["green","科技建築","綠牌上的勝利分","✧"],
  ["yellow","商業建築","黃牌上的勝利分","◇"],
  ["purple","公會","紫牌依各自條件結算的分數","♜"],
  ["wonders","奇蹟","已建成的奇蹟分數，不含下方單獨登記的羅馬與阿布辛貝","⌂"],
  ["progress","進步指示物","指示物提供的分數，含數學等效果","✿"],
  ["coins","國庫金幣","填剩餘金幣枚數，每 3 金換 1 分","◉"]
];
const colors = {brown:"棕牌", grey:"灰牌", blue:"藍牌", yellow:"黃牌", green:"綠牌", red:"紅牌", purple:"紫牌"};
const types = {civil:"文明勝利", military:"軍事霸權", science:"科技霸權", political:"政治霸權"}
const senateValues = [1,2,3,3,2,1];;
const bounds = {conquest:2, wonders:4, progress:15, chains:30};
const fields = {
  conquest:["對手已移除的征服標記"],
  wonders:["已建成的奇蹟"], progress:["持有的進步指示物"],
  purple:["紫牌"], green:["綠牌"], blue:["藍牌"], red:["紅牌"],
  brown:["棕牌"], grey:["灰牌"], yellow:["黃牌"],
  sets3:["藍牌","綠牌","紅牌"], sets7:Object.values(colors),
  chains:["有效的連結配對"]
};
const emptyPlayer = () => ({name:"", scores:{}, counts:{}, selected:[], rome:false, burial:false, buried:"", cost:0});
const newDraft = (modes = {leaders:true, pantheon:false, agora:false}, names = ["",""]) => ({
  players:names.map(name => ({...emptyPlayer(), name})), modes:{...modes}, result:"civil", winner:0, military:0, chambers:senateValues.map(() => null), note:""
});

function number(value, max = 999) {
  return Math.min(max, Math.max(0, Math.trunc(Number(value) || 0)));
}

function leaderScore(leader, player) {
  const rule = leader.rule;
  const counts = player.counts[leader.id] || [];
  const count = index => number(counts[index], bounds[rule] ?? 99);
  if (typeof rule === "number") return rule;
  switch (rule) {
    case "conquest": return [0,2,5][count(0)];
    case "sets3": return 3 * Math.min(...fields.sets3.map((_, i) => count(i)));
    case "sets7": return 7 * Math.min(...fields.sets7.map((_, i) => count(i)));
    case "coins": return Math.floor(number(player.scores.coins) / 3);
    case "progress": return 3 * count(0);
    case "wonders": case "purple": case "grey": case "chains": return 2 * count(0);
    case "green": case "blue": case "red": case "brown": case "yellow": return count(0);
    default: return 0;
  }
}

function senateScore(game, side) {
  return senateValues.reduce((sum, points, index) => sum + (game.chambers?.[index] === side ? points : 0), 0);
}

function senateWinner(game) {
  const side = game.chambers?.[0];
  return game.modes.agora && (side === 0 || side === 1) &&
    senateValues.every((_,index) => game.chambers[index] === side) ? side : null;
}

function totals(game, side) {
  const player = game.players[side];
  const military = (side === 0 ? game.military > 0 : game.military < 0) ? Math.abs(game.military) : 0;
  const points = Object.fromEntries(categories.map(([key]) => [key, number(player.scores[key])]));
  points.coins = Math.floor(points.coins / 3);
  if (game.modes.leaders) {
    points.wonders += (player.rome ? 2 : 0) + (player.burial ? 2 * number(player.cost, 99) : 0);
    points.leaders = leaders.filter(leader => player.selected.includes(leader.id) &&
      (!player.burial || leader.id !== player.buried)).reduce((sum, leader) => sum + leaderScore(leader, player), 0);
  }
  if (game.modes.pantheon) {
    points.divinities = number(player.scores.divinities);
    points.temples = [0,5,12,21][number(player.scores.temples, 3)];
  }
  if (game.modes.agora) points.senate = senateScore(game, side);
  points.military = military;
  return {points, total:Object.values(points).reduce((sum, point) => sum + point, 0)};
}

function outcome(game) {
  const scored = [totals(game, 0), totals(game, 1)];
  if (game.result !== "civil") return {winner:game.winner, scores:null, tiebreak:false};
  const difference = scored[0].total - scored[1].total;
  const blueDifference = scored[0].points.blue - scored[1].points.blue;
  const lead = difference || blueDifference;
  return {winner:lead === 0 ? null : Number(lead < 0), scores:scored, tiebreak:!difference && !!blueDifference};
}
