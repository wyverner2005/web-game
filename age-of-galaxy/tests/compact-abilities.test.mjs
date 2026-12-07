import test from 'node:test';
import assert from 'node:assert/strict';
import { FACTIONS, TECHS, PLANET_TYPES, ICON_PATHS, renderOfficialFactionCardHtml } from '../js/data.js';
import { COMPACT_ABILITIES, renderCompactFactionSummaryHtml } from '../js/compact-abilities.js';

test('all 45 factions have two concise summaries with valid official icons',()=>{
  assert.equal(FACTIONS.length,45);
  for(const f of FACTIONS){
    const summaries=COMPACT_ABILITIES[f.id];
    assert.equal(summaries?.length,2,f.id);
    for(const text of summaries)for(const [,key] of text.matchAll(/\{([a-z_]+)\}/g))assert(PLANET_TYPES[key]||ICON_PATHS[key],`${f.id}: ${key}`);
    const html=renderCompactFactionSummaryHtml(f,{techs:[],alliance:[f.id]});
    assert.equal([...html.matchAll(/data-compact-ability=/g)].length,2);
    assert(html.includes('登場獎勵')&&html.includes('一次性支援'));
    assert(!html.includes('意識形態計分'));
    for(const t of TECHS.filter(t=>t.factionId===f.id)){
      assert(html.includes('未研發'));
      assert(renderCompactFactionSummaryHtml(f,{techs:[t.id],alliance:[f.id]}).includes('已研發'));
    }
  }
});

test('Legarchaea uses production, ocean, credits, unique technology and power symbols; full card stays available',()=>{
  const f=FACTIONS.find(f=>f.id==='legarchaea');
  const html=renderCompactFactionSummaryHtml(f);
  for(const term of ['水生作物','水穹護盾','生產階段結束時','planets/oceanic.png','icons/credits.png','icons/power.png','icons/adv_tech.png','icons/research.png'])assert(html.includes(term),term);
  assert(!html.includes('每輪生產階段結束時，你每有'));
  assert(renderOfficialFactionCardHtml(f).includes('每輪生產階段結束時'));
});
