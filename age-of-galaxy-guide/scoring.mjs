export const ideologies = {
  sci: {name:'科學', en:'Scientific', emblem:'⬡', rule:'每項已研發的高階科技 +1'},
  dip: {name:'外交', en:'Diplomatic', emblem:'✣', rule:'每 4 聲望 +1'},
  ind: {name:'工業', en:'Industrial', emblem:'▦', rule:'每顆已發展星球 +1'},
  mil: {name:'軍事', en:'Militaristic', emblem:'⌖', rule:'每顆已佔領星球 +1，每 2 軍力再 +1'},
  cul: {name:'文化', en:'Cultural', emblem:'❋', rule:'每 2 文物 +1'}
};
const formulas = {
  sci: p => p.tech,
  dip: p => Math.floor(p.prestige / 4),
  ind: p => p.developed,
  mil: p => p.conquered + Math.floor(p.strength / 2),
  cul: p => Math.floor(p.relics / 2)
};
export const scoreFields = {
  prestige: {name:'聲望', max:999},
  colonized: {name:'僅殖民星球', max:40},
  developed: {name:'已發展星球', max:40},
  relics: {name:'文物', max:999},
  tech: {name:'高階科技', max:16, ideology:'sci'},
  conquered: {name:'已佔領星球', max:9, ideology:'mil'},
  strength: {name:'軍力', max:12, ideology:'mil'},
  bonus: {name:'派系額外分', max:999}
};

export function total(p) {
  const galaxy = p.colonized + 2 * p.developed;
  const ideology = formulas[p.ideology]?.(p) ?? 0;
  return {galaxy, ideologyPoints:ideology, points:p.prestige + galaxy + p.relics + ideology + p.bonus};
}

export function rank(players) {
  const ordered = players.map((player, seat) => ({...player, ...total(player), seat}));
  ordered.sort((a,b) => b.points - a.points || b.prestige - a.prestige || a.stack - b.stack);
  return ordered.map((player,index) => {
    const first = ordered.findIndex(p => p.points === player.points && p.prestige === player.prestige && p.stack === player.stack);
    return {...player, rank:first + 1, tied: first !== index || ordered.some((p,i) => i !== index && p.points === player.points && p.prestige === player.prestige && p.stack === player.stack)};
  });
}

export function validMatch(match) {
  if (!match || typeof match.id !== 'string' || !/^[\w-]{8,80}$/.test(match.id) ||
      typeof match.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(match.date) ||
      Number.isNaN(Date.parse(match.date)) || new Date(match.date).toISOString().slice(0,10) !== match.date ||
      typeof match.note !== 'string' || match.note.length > 160 ||
      !Array.isArray(match.players) || match.players.length < 1 || match.players.length > 4) return false;
  return match.players.every(p => p && typeof p.name === 'string' && p.name.trim().length > 0 && p.name.length <= 36 &&
    (p.ideology === 'none' || Object.hasOwn(ideologies, p.ideology)) &&
    Number.isInteger(p.stack) && p.stack >= 1 && p.stack <= match.players.length &&
    Object.entries(scoreFields).every(([key,field]) => Number.isInteger(p[key]) && p[key] >= 0 && p[key] <= field.max));
}
