const diagram = (content, caption) => `<figure class="diagram table-diagram">${content}<figcaption class="figure-note">${caption}</figcaption></figure>`;
const photoCredit = '<a class="text-link photo-credit" href="https://punchboardgame.pixnet.net/blog/posts/9577311736" target="_blank" rel="noopener">實拍來源｜龐奇桌遊</a>';
const rulePhoto = (name, alt, caption, height = 720) => `<figure class="diagram rule-photo">
  <img src="img/rules/${name}.webp" width="960" height="${height}" loading="lazy" alt="${alt}">
  <figcaption class="figure-note">${caption} ${photoCredit}</figcaption>
</figure>`;

const token = (kind, count) => `<span class="rule-token token-${kind}" aria-hidden="true">${count}</span>`;

export const setupVisual = diagram(`
  <div class="table-map" aria-label="三張貿易卡在最上方，公共圖板在中間，五張星系卡在下方">
    <div class="table-map-trades"><span>貿易 I</span><span>貿易 II</span><span>貿易 III</span></div>
    <div class="table-map-board"><b>公共圖板</b><span>探索　研發　製造　考古　拾荒　提名</span></div>
    <div class="table-map-systems">
      <span class="fleet-system"><i></i><b>艦隊 · I</b></span><span class="open-system"><i></i><b>II</b></span><span>III</span><span>IV</span><span>V</span>
    </div>
  </div>`,
  '桌面配置示意。先放貿易卡與公共圖板，再排 5 張星系卡。第 I、II 張翻開，星際艦隊從第 I 張出發。');

export const setupPhoto = rulePhoto(
  'systems-setup',
  '左側兩張星系卡正面朝上，右側可見一張背面朝上的星系卡，三角形的星際艦隊標記位在第一張卡上。',
  '開局實拍。最左側兩張星系卡翻開，三角形的星際艦隊標記放在第一張。'
);

export const actionPointsPhoto = rulePhoto(
  'action-points',
  '桌面上並排三個紅色透明行動方塊。',
  '繁中原版用行動方塊表示行動點。圖中的三個紅色方塊就是紅色玩家每輪領取的 3 個行動點。',
  600
);

export const planetPhotos = `<div class="rule-photo-grid planet-photos">
  ${rulePhoto('colonized-planet', '一個紅色行動方塊放在極地星球上，左側是有極地適應的澤弗翁。', '殖民。星球上有 1 個行動點。澤弗翁卡片左下角的雪花代表極地適應。')}
  ${rulePhoto('developed-planet', '同一顆極地星球上疊了兩個紅色行動方塊。', '發展。把第 2 個行動點疊到同一顆已殖民的星球上。')}
</div>`;

export const researchPhoto = rulePhoto(
  'research-slot',
  '個人圖板的雷射武器格放了一個紅色行動方塊。',
  '研發。支付費用後，把行動點留在已完成的科技格。圖中紅色玩家已研發雷射武器。'
);

export const productionVisual = `<div class="rule-photo-grid production-guide">
  <figure class="diagram">
    <img src="img/rules/production-markers.webp" width="1200" height="900" loading="lazy" alt="個人圖板上的橘色生產標記在第 2 格，黃色金錢標記在第 4 格。">
    <figcaption class="figure-note">繁中版個人圖板。橘色生產標記在 2，黃色金錢標記在 4。 ${photoCredit}</figcaption>
  </figure>
  <ol>
    <li>先從公共供應拿 <strong>3 個行動點</strong>。</li>
    <li>看橘色生產標記的位置，增加對應數量的金錢。圖中橘色在 2，因此增加 2 金錢，<strong>黃色從 4 移到 6</strong>。</li>
    <li><strong>橘色從 2 移到 1</strong>。生產標記最低到 0。</li>
    <li>最後一起結算派系卡上在生產階段結束時觸發的能力。</li>
  </ol>
</div>
<p class="callout"><strong>莫羅索爾的「地熱動力」</strong>在第 4 步結算。若你有 2 顆火山星球，橘色生產標記再從 1 移到 3，黃色仍是 6。下輪收取金錢時，再看當時的橘色標記位置。</p>`;

export const cardVisual = `<div class="rule-photo-grid">
  <figure class="diagram">
    <img src="img/rules/traditional-faction-cards.webp" width="1160" height="519" loading="lazy" alt="繁中版的靈能星人、星旅者與澤弗翁。左側有意識形態和登場資源，牌面中段列能力，底部列適應星球和棄牌支援。">
    <figcaption class="figure-note">繁中原版實體牌。左側讀意識形態與登場資源，中間讀能力，底部讀星球適應和棄牌支援。</figcaption>
  </figure>
  <figure class="diagram">
    <img src="img/rules/scythe-card-detail.webp" width="1020" height="780" loading="lazy" alt="鐮刀蟲牌面。上排的拾荒圖示後是 1 金錢，下排用閃電圖示標出自由行動。">
    <figcaption class="figure-note">看觸發圖示。鐮刀蟲執行拾荒時，基本 1 金錢之外再拿 1 金錢。閃電則代表自己的回合可執行的自由行動。</figcaption>
  </figure>
</div>`;

export const actionVisual = diagram(`
  <div class="rule-walkthrough">
    <div><div class="token-strip">${token('disc','1')}</div><strong>放置行動點</strong><small>選「製造」行動格</small></div>
    <div><div class="token-strip">${token('credit','4')}</div><strong>支付 4 金錢</strong><small>每艘 2 金錢</small></div>
    <div><div class="token-strip">${token('ship','▲')}${token('ship','▲')}</div><strong>拿 2 艘戰艦</strong><small>個人供應最多放 5 艘</small></div>
  </div>`,
  '製造範例。只花 1 個行動點，就能一次製造多艘戰艦。');

export const techVisual = diagram(`
  <div class="rule-walkthrough">
    <div><div class="token-strip">${token('tech','I')}</div><strong>曲速引擎</strong><small>開局即可選</small></div>
    <div><div class="token-strip">${token('tech','II')}</div><strong>超空間掃描器</strong><small>先完成曲速引擎</small></div>
    <div><div class="token-strip">${token('tech','III')}</div><strong>行星護盾</strong><small>掃描器或高階工程學擇一</small></div>
  </div>`,
  '沿科技樹上升的一條路線。橫向替代路線請對照下方前置欄。');

export const warVisual = diagram(`
  <div class="war-example">
    <div><strong>藍色玩家</strong><div class="token-strip">${token('ship','▲')}${token('ship','▲')}${token('ship','▲')}</div><small>3 艘戰艦、軍力 1</small></div>
    <div><strong>紅色玩家</strong><div class="token-strip">${token('ship','▲')}${token('ship','▲')}${token('ship','▲')}</div><small>3 艘戰艦、軍力 2</small></div>
    <div class="war-winner"><strong>紅色成為霸主</strong><small>艦數相同，軍力較高者勝。若紅色不佔領，結束時保留 2 艘。</small></div>
  </div>`,
  '比較的是手邊的戰艦。已放到星球上的戰艦不參與排名。');

export const tradeVisual = diagram(`
  <div class="rule-walkthrough">
    <div><div class="token-strip">${token('disc','●')}${token('disc','●')}</div><strong>移動行動點</strong><small>製造、考古、拾荒 → 對應貿易卡</small></div>
    <div><div class="token-strip trade-slot">${token('disc','●')}${token('disc','●')}${token('disc','●')}</div><strong>有容量的貿易卡填滿</strong><small>觸發黃金時代並翻面</small></div>
    <div><div class="token-strip">${token('disc','●')}${token('disc','●')}${token('disc','●')}</div><strong>各自領回行動點</strong><small>每人合計最多留 3 個給下輪</small></div>
  </div>`,
  '黃金時代示意。貿易卡的格數依牌面與人數而異。');
