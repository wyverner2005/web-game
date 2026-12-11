// Game-Authentic Traditional Chinese SVG Diagrams for Six Major Actions
// Pure vector graphics matching in-game hex terrain colors & icons (zero external dependencies)

function hexPoints(cx, cy, r) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i - 30);
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
}

function drawHex(cx, cy, r, fill, stroke, label = '', sub = '', badge = '') {
  return `
    <g>
      <polygon points="${hexPoints(cx, cy, r)}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
      ${label ? `<text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="13" font-weight="800" fill="#ffffff">${label}</text>` : ''}
      ${sub ? `<text x="${cx}" y="${cy + 14}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#f3e6c4">${sub}</text>` : ''}
      ${badge ? `<text x="${cx}" y="${cy - r + 16}" text-anchor="middle" font-size="11" font-weight="900" fill="#fff">${badge}</text>` : ''}
    </g>
  `;
}

export function getActionDiagramSvg(type) {
  switch (type) {
    case 'science':
      return {
        svg: `<svg viewBox="0 0 760 220" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="科技轉盤前進與雙里程碑升級圖解">
          <rect width="760" height="220" rx="10" fill="#101b2a"/>
          <text x="20" y="28" fill="#f2cf7e" font-size="14" font-weight="800">科技轉盤推進範例：轉盤原在 2 格 → 以槽位 4 結算前進 4 格（連跨 3 與 6 雙升級！）</text>
          <!-- Track line -->
          <line x1="48" y1="95" x2="712" y2="95" stroke="#3a5272" stroke-width="6" stroke-linecap="round"/>
          <path d="M 118 95 C 165 44, 240 44, 288 95" fill="none" stroke="#5aa8f5" stroke-width="3.5" stroke-dasharray="6 4"/>
          <polygon points="288,95 278,86 283,99" fill="#5aa8f5"/>
          <!-- Milestones -->
          ${[
            { x: 52, n: '0', t: '起點', c: '#24364f' },
            { x: 118, n: '2', t: '原本位置', c: '#2e6da4' },
            { x: 196, n: '3', t: '★ Lv.II', c: '#2fa85f' },
            { x: 288, n: '6', t: '★ Lv.II', c: '#2fa85f' },
            { x: 386, n: '10', t: '★ Lv.III', c: '#a855f7' },
            { x: 478, n: '14', t: '★ Lv.III', c: '#a855f7' },
            { x: 572, n: '19', t: '★ Lv.IV', c: '#eab308' },
            { x: 678, n: '24', t: '★ Lv.IV→15', c: '#ef6356' },
          ].map(m => `
            <circle cx="${m.x}" cy="95" r="22" fill="${m.c}" stroke="#f2cf7e" stroke-width="2"/>
            <text x="${m.x}" y="100" text-anchor="middle" fill="#fff" font-size="13" font-weight="900">${m.n}</text>
            <text x="${m.x}" y="134" text-anchor="middle" fill="#d9e3f0" font-size="11" font-weight="700">${m.t}</text>
          `).join('')}
          <!-- Loop arrow 24 -> 15 -->
          <path d="M 678 145 C 678 190, 520 190, 520 145" fill="none" stroke="#ef6356" stroke-width="2.2" stroke-dasharray="5 3"/>
          <text x="600" y="198" text-anchor="middle" fill="#f5a59b" font-size="11.5" font-weight="700">超過 24 格自動回到 15 格循環升級 Lv.IV！</text>
          <!-- Trade carryover badge -->
          <rect x="20" y="158" width="440" height="44" rx="8" fill="#182a40" stroke="#5aa8f5" stroke-width="1.2"/>
          <text x="34" y="185" fill="#e8f1fb" font-size="12.5" font-weight="700">✓ 升級替換舊卡時：原槽位「貿易標記」「城邦標記」「政體標記」全數繼承！</text>
        </svg>`,
        caption: '圖解：科技轉盤 0–24 里程碑（3/6/10/14/19/24→15 循環）與跨雙門檻升級、貿易標記繼承機制。',
      };

    case 'culture':
      return {
        svg: `<svg viewBox="0 0 760 230" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="文化控制標記擴張與城市成熟判定圖解">
          <rect width="760" height="230" rx="10" fill="#101b2a"/>
          <text x="20" y="26" fill="#f2cf7e" font-size="14" font-weight="800">文化擴張與成熟城市圖解：包圍所有非水域相鄰格 → 立刻升級為「成熟城市」</text>
          ${drawHex(180, 120, 38, '#9a6d1f', '#f5d37d', '🏛️ 首都', '地形 1')}
          ${drawHex(180, 54, 34, '#6ca149', '#b48cf7', '✓ 標記', '草原(1)')}
          ${drawHex(238, 87, 34, '#245d8f', '#60a5fa', '🌊 水域', '免放標記')}
          ${drawHex(238, 153, 34, '#9f944f', '#b48cf7', '✓ 標記', '丘陵(2)')}
          ${drawHex(180, 186, 34, '#2f6c43', '#b48cf7', '✓ 標記', '森林(3)')}
          ${drawHex(122, 153, 34, '#cf9e52', '#4ec984', '★ 新放', '沙漠(4)')}
          ${drawHex(122, 87, 34, '#6ca149', '#b48cf7', '✓ 標記', '💎 鑽石')}
          <!-- Explanation panel -->
          <rect x="330" y="48" width="405" height="162" rx="10" fill="#17263a" stroke="#b48cf7" stroke-width="1.4"/>
          <text x="348" y="76" fill="#d8b4fe" font-size="13.5" font-weight="800">成熟城市判定步驟（Unified Rules p. 18）</text>
          <text x="348" y="102" fill="#e9eef5" font-size="12.5">1. 右上「水域格」與地圖邊緣不阻擋成熟，省下控制標記！</text>
          <text x="348" y="126" fill="#e9eef5" font-size="12.5">2. 左下「沙漠(4)」補上最後 1 個控制標記（需槽位 ≥ 4）。</text>
          <text x="348" y="150" fill="#4ec984" font-size="12.5" font-weight="700">3. 六個相鄰格全數滿足 → 城市立刻成熟！可出發商隊與軍隊。</text>
          <text x="348" y="176" fill="#f5d37d" font-size="12.5">4. 左上控制標記覆蓋鑽石格 → 立即拿取 1 個鑽石資源標記。</text>
        </svg>`,
        caption: '圖解：文化卡放置控制標記佔領資源、覆蓋最後一格相鄰陸地使城市成熟（水域格與地圖邊緣免放標記）。',
      };

    case 'economy':
      return {
        svg: `<svg viewBox="0 0 760 220" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="經濟商隊移動路線與外交交易圖解">
          <rect width="760" height="220" rx="10" fill="#101b2a"/>
          <text x="20" y="26" fill="#f2cf7e" font-size="14" font-weight="800">商隊移動路線圖解：可穿越敵方軍隊格，不可進入蠻族格，抵城邦領外交卡＋貿易標記</text>
          ${drawHex(86, 118, 36, '#9a6d1f', '#f5d37d', '🏛️ 成熟城', '出發點')}
          ${drawHex(162, 118, 36, '#6ca149', '#eab308', '① 草原', '難度 1')}
          ${drawHex(238, 118, 36, '#9f944f', '#eab308', '② 敵軍格', '✓ 可穿越')}
          ${drawHex(314, 118, 36, '#2f6c43', '#eab308', '③ 森林', '難度 3')}
          ${drawHex(390, 118, 36, '#2563eb', '#f5d37d', '④ 城邦', '🤝 交易')}
          ${drawHex(238, 182, 30, '#7c1d15', '#ef6356', '🪖 蠻族', '✗ 禁入')}
          <path d="M 116 108 L 360 108" stroke="#f5d37d" stroke-width="3" stroke-dasharray="6 4"/>
          <polygon points="364,108 353,102 353,114" fill="#f5d37d"/>
          <rect x="454" y="48" width="286" height="148" rx="10" fill="#17263a" stroke="#eab308" stroke-width="1.4"/>
          <text x="470" y="76" fill="#fde047" font-size="13.5" font-weight="800">交易完成結果</text>
          <text x="470" y="102" fill="#e9eef5" font-size="12.5">• 獲得該城邦「外交卡」（常駐被動）</text>
          <text x="470" y="126" fill="#e9eef5" font-size="12.5">• 依經濟卡等級獲得貿易標記，</text>
          <text x="470" y="146" fill="#e9eef5" font-size="12.5">  可自由放於焦點列任一張卡上</text>
          <text x="470" y="172" fill="#4ec984" font-size="12.5" font-weight="700">• 商隊返回經濟卡待命（下次再出發）</text>
        </svg>`,
        caption: '圖解：商隊從成熟城市出發、穿越敵方軍隊格（TI p. 11）、避開蠻族格，抵達城邦完成外交與貿易結算。',
      };

    case 'industry':
      return {
        svg: `<svg viewBox="0 0 760 235" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="工業建城合法與非法位置地圖示範">
          <rect width="760" height="235" rx="10" fill="#101b2a"/>
          <text x="20" y="26" fill="#f2cf7e" font-size="14" font-weight="800">工業建城地圖示範（假設工業有效槽位＝3，距己方領土合法路徑 2 格內）</text>
          ${drawHex(92, 128, 36, '#9a6d1f', '#f5d37d', '🏛️ 首都', '己方領土')}
          ${drawHex(166, 128, 36, '#6ca149', '#ef6356', '✗ 過近', '緊鄰城市')}
          ${drawHex(240, 128, 36, '#2f6c43', '#4ec984', '✓ 可建城', '森林(3)')}
          ${drawHex(240, 62, 34, '#787d89', '#ef6356', '✗ 難度5', '山脈超標')}
          ${drawHex(314, 128, 36, '#6ca149', '#ef6356', '✗ 鄰堡壘', '距堡壘1格')}
          ${drawHex(388, 128, 36, '#4b5563', '#f5d37d', '🏰 堡壘', '不可鄰建')}
          ${drawHex(166, 192, 32, '#245d8f', '#ef6356', '✗ 水域', '禁建')}
          <rect x="448" y="48" width="292" height="168" rx="10" fill="#17263a" stroke="#f2964b" stroke-width="1.4"/>
          <text x="464" y="74" fill="#fdba74" font-size="13.5" font-weight="800">建城 4 大檢核條件（TI p. 14）</text>
          <text x="464" y="100" fill="#4ec984" font-size="12.5" font-weight="700">✓ 森林(3) 符合槽位難度 3 且距首都 2 格</text>
          <text x="464" y="124" fill="#f06e5e" font-size="12.5">✗ 與既有城市／城邦／堡壘距離須 ≥ 2</text>
          <text x="464" y="148" fill="#f06e5e" font-size="12.5">✗ 山脈(5) 超過目前工業有效槽位 3</text>
          <text x="464" y="172" fill="#f06e5e" font-size="12.5">✗ 不可建於水域、行政區或敵方軍隊格</text>
          <text x="464" y="196" fill="#d9e3f0" font-size="12">提示：可建在「己方控制標記」上並回收標記</text>
        </svg>`,
        caption: '圖解：工業行動在槽位 3 時，何處可合法建城（✓ 森林 3）與四種常見非法原因（✗ 緊鄰城市、✗ 鄰堡壘、✗ 超難度、✗ 水域）。',
      };

    case 'military':
      return {
        svg: `<svg viewBox="0 0 760 230" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="軍事軍隊移動、戰鬥計算與戰後退格圖解">
          <rect width="760" height="230" rx="10" fill="#101b2a"/>
          <text x="20" y="26" fill="#f2cf7e" font-size="14" font-weight="800">軍事作戰圖解（TI p. 11 官方範例）：軍隊進攻含「敵城＋敵軍」格與戰後處理</text>
          ${drawHex(86, 122, 36, '#6ca149', '#ef6356', '⚔️ 己軍', '起點')}
          ${drawHex(164, 122, 36, '#2f6c43', '#f5d37d', '① 森林', '上一步格')}
          ${drawHex(246, 122, 40, '#7c1d15', '#ef6356', '🏛️+⚔️', '敵城＋敵軍')}
          <path d="M 118 112 L 206 112" stroke="#ef6356" stroke-width="3"/>
          <polygon points="210,112 199,106 199,118" fill="#ef6356"/>
          <path d="M 228 158 C 206 184, 180 184, 164 162" fill="none" stroke="#5aa8f5" stroke-width="2.5" stroke-dasharray="5 3"/>
          <text x="196" y="198" text-anchor="middle" fill="#93c5fd" font-size="11.5" font-weight="700">打贏敵軍後退回上格</text>
          <rect x="318" y="46" width="422" height="164" rx="10" fill="#17263a" stroke="#ef6356" stroke-width="1.4"/>
          <text x="334" y="72" fill="#fca5a5" font-size="13.5" font-weight="800">戰力計算範例（軍事槽位 3 攻打同格敵軍）</text>
          <text x="334" y="98" fill="#e9eef5" font-size="12.5">• 攻方：槽位 3 ＋ 1d6 ＋ 貿易標記（+1 或重擲骰）</text>
          <text x="334" y="122" fill="#e9eef5" font-size="12.5">• 守方（敵軍）：地形難度 ＋ 1d6（不享強化標記加成）</text>
          <text x="334" y="146" fill="#fde047" font-size="12.5">• 若攻方改選打敵城：地形×2 ＋ 相鄰強化各+1 ＋ 駐軍+2！</text>
          <text x="334" y="172" fill="#4ec984" font-size="12.5" font-weight="700">• 戰後：敵軍被擊敗退回軍事卡；因該格仍有敵城，</text>
          <text x="334" y="192" fill="#4ec984" font-size="12.5" font-weight="700">  己軍無法與敵城同格，自動退回「上一步森林格」。</text>
        </svg>`,
        caption: '圖解：對應官方 TI Rulebook p. 11 軍隊作戰實例，呈現目標二選一、駐軍 +2 防禦差異與戰後退回機制。',
      };

    case 'growth':
    default:
      return {
        svg: `<svg viewBox="0 0 760 230" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="成長行動建造行政區與收益範圍圖解">
          <rect width="760" height="230" rx="10" fill="#101b2a"/>
          <text x="20" y="26" fill="#f2cf7e" font-size="14" font-weight="800">成長行動與行政區收益圖解：學院（Campus）相鄰己方山脈／自然奇觀 → 事件產出科技標記</text>
          ${drawHex(120, 122, 36, '#9a6d1f', '#f5d37d', '🏛️ 己城', '須相鄰建區')}
          ${drawHex(196, 122, 38, '#1d4ed8', '#4ec984', '🔬 學院', '未強化面')}
          ${drawHex(196, 56, 34, '#787d89', '#4ec984', '🏔 山脈', '✓ 己方+1')}
          ${drawHex(266, 89, 34, '#0f766e', '#4ec984', '✨ 奇觀', '✓ 己方+1')}
          ${drawHex(266, 155, 34, '#787d89', '#ef6356', '🏔 山脈', '✗ 無控制')}
          <rect x="334" y="46" width="406" height="164" rx="10" fill="#17263a" stroke="#4ec984" stroke-width="1.4"/>
          <text x="350" y="72" fill="#86efac" font-size="13.5" font-weight="800">行政區建造與事件結算重點（TI p. 8–9）</text>
          <text x="350" y="98" fill="#e9eef5" font-size="12.5">1. 可覆蓋己方既有控制標記，但新行政區一律「未強化」。</text>
          <text x="350" y="122" fill="#e9eef5" font-size="12.5">2. 建區同時可花費成長卡貿易標記，立刻強化該行政區！</text>
          <text x="350" y="146" fill="#fde047" font-size="12.5">3. 行政區事件結算：本例相鄰有 2 個「己方控制」山脈／</text>
          <text x="350" y="166" fill="#fde047" font-size="12.5">   自然奇觀（無控制者不計）→ 科技卡立刻獲得 +2 貿易標記！</text>
          <text x="350" y="192" fill="#93c5fd" font-size="12">註：軍營／劇院廣場 2 格距離可穿越水域與敵方領土。</text>
        </svg>`,
        caption: '圖解：學院行政區建造位置、控制權要求（須為己方領土才計入收益）與行政區事件實際結算範例。',
      };
  }
}
