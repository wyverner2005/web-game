import {setupVisual, productionVisual, cardVisual, actionVisual, techVisual, warVisual, tradeVisual, setupPhoto, actionPointsPhoto, planetPhotos, researchPhoto} from './rule-visuals.mjs';

const phases = [
  ['01','生產階段','每人拿 3 個行動點，再依橘色生產標記增加金錢。橘色標記往左移 1 格後，結算生產階段結束時觸發的派系能力。'],
  ['02','行動階段','依順位輪流做 1 項主要行動。自己的回合還可打 1 張派系卡、執行任意次符合條件的自由行動。開始回合時若無行動點，就必須跳過。全員跳過後進入下一階段。'],
  ['03','戰爭階段','首輪跳過。比較個人供應區的戰艦與軍力，領排名獎勵，再由唯一霸主決定是否佔領。結束時依軍力保留戰艦。'],
  ['04','星際階段','末輪跳過。星際艦隊右移、揭露前方星系，處理貿易卡與黃金時代，並依聲望重排順位。']
];

const actions = [
  ['✧','探索','Explore','1 艘戰艦','軍力須至少為 1。將行動點放上探索格，支付 1 艘戰艦。翻開 1 枚可達探索標記，拿取獎勵並移除標記。星際階段，探索格行動點回公共供應。'],
  ['⇄','貿易','Trade','依貿易卡','選一張仍有空格的貿易卡放行動點，支付圖示資源，完成一次交換。翻面後的無限格可堆疊行動點。資源不夠時不能佔位。'],
  ['⬡','研發','Research','基礎科技花 3 金錢或 1 發現','高階科技花 3 金錢加 1 發現，或 2 發現。把行動點留在符合前置條件的科技格，並結算即時效果。派系專屬科技屬高階科技。'],
  ['▲','製造','Manufacture','每艘 2 金錢','放置 1 個行動點可製造多艘。個人供應區最多 5 艘，已佔領星球上的戰艦不佔這 5 艘，但仍是有限配件。'],
  ['◆','考古','Retrieve','每件 3 金錢及 1 發現','每支付一次，就把 1 發現翻到文物面。同一次考古可結算多件。每件文物終局值 1 分，文化理念再依文物總數加分。'],
  ['◎','拾荒','Scavenge','無資源成本','放置 1 個行動點，拿 1 金錢。探索、製造、考古與拾荒格的無限符號允許堆放行動點。'],
  ['◉','殖民','Colonize','每顆已有的僅殖民星球，需 1 金錢','找可達、空置、具備適應性的星球。付費後放置 1 個行動點並拿印在星球上的獎勵。荒蕪星球須先解鎖行星改造。'],
  ['▤','發展','Develop','7 金錢','在自己僅殖民的星球再疊 1 個行動點，取得 1 聲望，另選 1 影響力或「1 金錢＋1 生產力」。已發展星球值 2 分，並可解鎖提名。'],
  ['♙','提名','Nominate','3 影響力','須至少有 1 顆已發展星球。將行動點放到空格，領取格下聲望。行動點留到終局。']
];

const resources = [
  ['◉','金錢','用黃色金錢標記記錄，繁中原版圖板上寫「資金」。可支付行動成本，上限 12。'],
  ['⚙','生產力','用橘色生產標記記錄，決定生產階段可領多少金錢。上限 12。可花 2 生產力換 1 金錢。'],
  ['⛨','軍力','戰爭同艦數時比較，也決定戰後留艦數。上限 12。'],
  ['▲','戰艦','探索、戰爭排名與佔領用。手邊最多 5 艘。'],
  ['⬡','發現','支付研發與考古。可花 1 發現換 1 金錢。'],
  ['✣','影響力','支付提名與貿易。可花 1 影響力換 1 金錢。'],
  ['✦','聲望','終局每點 1 分，也是順位與終局平手依據。'],
  ['◆','文物','終局每件 1 分。'],
  ['●','行動點','用自己的顏色表示，繁中原版是行動方塊。行動點可放到行動格、科技或星球上，留在場上的無法再次使用。']
];

const techs = [
  ['基礎','行星改造','Terraforming','無','+1 生產力，可殖民荒蕪星球。'],
  ['基礎','高階工程學','Advanced Engineering','行星改造','+1 生產力，發展總成本少 2 金錢。'],
  ['高階','行星護盾','Planetary Shields','高階工程學或超空間掃描器','+1 聲望，自己的已發展星球受到保護。'],
  ['基礎','曲速引擎','Warp Drive','無','可抵達艦隊前方 1 張星系卡上的星球與探索標記。'],
  ['基礎','超空間掃描器','Hyperspace Scanner','曲速引擎','+1 發現，往後每次探索再拿 1 發現。'],
  ['高階','異星學','Xenology','高階工程學、超空間掃描器或電漿武器，擇一','+1 聲望，另選 2 影響力或 1 文物。'],
  ['基礎','雷射武器','Laser Weapon','無','+1 軍力。'],
  ['基礎','電漿武器','Plasma Weapon','雷射武器','+1 生產力、+1 軍力。'],
  ['高階','反物質導彈','Antimatter Missile','超空間掃描器或電漿武器','+2 軍力。']
];

const route = (mid = 0) => `<figure class="diagram"><div class="star-route">${['I','II','III','IV','V'].map((roman, i) => {
  const status = i < mid ? '可達' : i === mid ? '星際艦隊' : i === mid + 1 ? '曲速可達' : '未揭露';
  return `<div class="system ${i === mid ? 'active' : i > mid + 1 ? 'future' : ''}"><span aria-hidden="true">${i === mid ? '✦' : i > mid + 1 ? '◌' : '◉'}</span><strong>星系 ${roman}</strong><small>${status}</small></div>`;
}).join('')}</div><figcaption class="figure-note">${mid === 0 ? '開局示意。左兩張正面朝上，後三張蓋住。' : '第 2 回合示意。星系 I、II 通常可達，星系 III 需曲速引擎。'}</figcaption></figure>`;

export const rules = `
<article id="setup" class="chapter">
  <p class="overline">01 / SETUP</p><h2>開局配置</h2>
  ${setupVisual}
  <ol>
    <li><strong>公共區。</strong>放公共圖板，隨機抽 3 張貿易卡以有容量限制的一面朝上。初玩隨機選首位，之後可由上場冠軍先手，再順時針拿順位標記。依人數圖示，用非玩家顏色行動點封住公共圖板與貿易卡指定格。標準單人用雙人配置。</li>
    <li><strong>星系航路。</strong>從 8 張星系卡抽 5 張排開，左兩張翻開，星際艦隊標記放最左側。依人數圖示在已翻開的牌放正面朝上的隨機星球標記及背面朝上的探索標記。</li>
    <li><strong>玩家區。</strong>各取個人圖板、提示卡。將聲望標記放在 0，依順位疊放，首位在最上。黃色金錢標記放在 0、橘色生產標記放在 3，軍力從 0 開始。玩家色的行動點和戰艦集中作公共供應。</li>
    <li><strong>挑選首位盟友。</strong>每人抽 7 張派系卡，可棄最多 3 張再補滿。依順位各選一張加入聯盟，結算登場獎勵與即時效果。此後一般流程不再補牌。</li>
  </ol>
  ${setupPhoto}
  <h3>桌上資源與標記</h3>
  <dl class="resource-grid">${resources.map(([icon,name,desc]) => `<div><dt>${icon} ${name}</dt><dd>${desc}</dd></div>`).join('')}</dl>
  <p class="muted">換金錢屬自己的回合內自由行動，可重複。文物、發現、影響力可用替代標記，行動點與戰艦受配件數量限制。</p>
</article>
<article id="round" class="chapter">
  <p class="overline">02 / ROUND SEQUENCE</p><h2>一輪怎麼走</h2>
  <div class="phase-grid">${phases.map(([n,title,desc])=>`<div class="phase"><b>${n} →</b><h3>${title}</h3><p>${desc}</p></div>`).join('')}</div>
  <h3>生產階段怎麼移標記？</h3>
  ${productionVisual}
  <h3>先看懂派系卡</h3>
  ${cardVisual}
  <h3>一張派系卡有四種用法</h3>
  <div class="phase-grid">
    <div class="phase"><b>01</b><h3>加入聯盟</h3><p>含開局牌上限 3 張。拿登場獎勵，依牌面結算即時能力，之後保有該派系的能力與星球適應。已加入的牌固定留下。</p></div>
    <div class="phase"><b>02</b><h3>指定計分理念</h3><p>每位玩家一局可指定一次。從手牌打出 1 張派系卡，滑入個人圖板旁，只露出意識形態圖示。終局採用這張牌的理念加分，其餘牌面效果略過。</p></div>
    <div class="phase"><b>03</b><h3>一次性支援</h3><p>領取牌上標記的一次性支援，隨即棄牌。此效果與登場獎勵是不同欄位。</p></div>
    <div class="phase"><b>04</b><h3>一次性適應</h3><p>殖民當下打出對應星球類型的派系卡，取得這次適應，然後棄牌。</p></div>
  </div>
  <h3>你的聯盟用哪個理念加分？</h3>
  <p><strong>預設看聯盟多數，每局可指定一次。</strong> 聯盟內張數最多的意識形態，就是你的「聯盟計分理念」（繁中提示卡稱「主流意識形態」）。若兩種以上意識形態並列最多，且你未指定理念，這項加分是 0。若已指定計分理念（True Major Ideology），終局優先採用你指定的理念。</p>
  <div class="callout"><strong>桌邊例子</strong>　聯盟有兩張工業、一張科學，預設採工業加分。若另外從手牌打出一張科學牌來指定計分理念，終局就按科學加分。</div>
</article>
<article id="actions" class="chapter">
  <p class="overline">03 / ACTIONS</p><h2>九種主要行動</h2>
  <p class="muted">每項都要放置 1 個行動點。研發留在科技格，殖民與發展留在星球，貿易與提名則要確認有空間。</p>
  ${actionPointsPhoto}
  <div class="rule-grid">${actions.map(([icon,title,en,cost,desc]) => `<div class="rule-item"><b aria-hidden="true">${icon}</b><h3>${title} <small class="muted">${en}</small></h3><b>${cost}</b><p>${desc}</p></div>`).join('')}</div>
  ${actionVisual}
  <h3>殖民前，逐一確認三件事</h3>
  ${route(1)}
  ${planetPhotos}
  <ol>
    <li><strong>到得了嗎？</strong>星際艦隊所在牌及其左側可達；曲速引擎可把範圍向右延伸一張。探索同樣用這個範圍。</li>
    <li><strong>空著嗎？</strong>目標沒有行動點或佔領用戰艦。</li>
    <li><strong>住得下嗎？</strong>類型須由聯盟派系、當回合打出的一次性適應，或特殊科技／能力匹配。常見類型有極地、沙漠、海洋、火山、溫暖和荒蕪。</li>
  </ol>
  <div class="callout"><strong>桌邊例子</strong>　若你已有 2 顆僅殖民星球（無論另有幾顆已發展星球），要殖民空的海洋星球，先確認可達並有海洋適應，再支付 2 金錢，放行動點後領星球上的即時獎勵。</div>
</article>
<article id="tech" class="chapter">
  <p class="overline">04 / TECH TREE</p><h2>科技樹</h2>
  <p>先研發第一層的行星改造、曲速引擎或雷射武器。要研發頂層科技，只需完成一個相連的前置科技。以下用曲速引擎到行星護盾為例，跨路線的前置條件也列在各格。</p>
  ${techVisual}
  ${researchPhoto}
  <div class="tech-grid">${techs.map(([tier,name,en,pre,effect])=>`<div><small class="muted">${tier}科技 · ${en}</small><br><strong>${name}</strong><p>前置　${pre}</p><p>${effect}</p></div>`).join('')}</div>
  <div class="callout">「高階工程學」「超空間掃描器」「電漿武器」雖然在中層，牌面屬基礎科技。科學理念只算高階科技。</div>
</article>
<article id="war" class="chapter">
  <p class="overline">05 / CONFLICT & COMMERCE</p><h2>戰爭與黃金時代</h2>
  <h3>先比艦數，再比軍力</h3>
  <p>個人供應區戰艦最多者排名第一。艦數相同就比較軍力，仍平手者同領該名次獎勵。只有霸主唯一時，才可選擇佔領 1 顆可達而未受保護的星球。</p>
  ${warVisual}
  <div class="table-wrap"><table><thead><tr><th>人數</th><th>霸主</th><th>第二</th><th>第三</th><th>第四</th></tr></thead><tbody>
    <tr><td>2 人</td><td>1 金錢、1 聲望</td><td>—</td><td>—</td><td>—</td></tr>
    <tr><td>3 人</td><td>2 金錢、1 聲望</td><td>1 聲望</td><td>—</td><td>—</td></tr>
    <tr><td>4 人</td><td>3 金錢、1 聲望</td><td>1 金錢、1 聲望</td><td>1 聲望</td><td>—</td></tr>
  </tbody></table></div>
  <ol>
    <li>已有戰艦佔領的星球受保護。若手邊戰艦至少等於你殖民及發展的星球總數，那些星球也全受保護。科技或派系可能額外保護指定星球。</li>
    <li>佔領時把目標原有行動點退回公共供應，以自己手邊的 1 艘戰艦替代。拿不到星球的殖民獎勵。原玩家失去控制。</li>
    <li>結束時各玩家把手邊超出軍力的戰艦退回公共供應。若本來較少就全留。</li>
  </ol>
  <h3>星際階段與黃金時代</h3>
  ${tradeVisual}
  <ol>
    <li>星際艦隊標記右移一格，若還有未揭露的下一張星系卡便翻開，並補上符合人數的標記。</li>
    <li>將製造、考古、拾荒的行動點轉移到各自對應的貿易卡；超出容量仍要移過去。探索行動點退回公共供應。</li>
    <li>依聲望由高到低重排玩家順位。同分時，聲望軌上疊得較高者先行。</li>
    <li>有容量限制的貿易卡填滿即進入黃金時代，將其上的玩家行動點還給原主。每人合計最多留 3 個供下輪使用，其餘回公共供應。填滿的卡翻面，以後可無限放置，也不再觸發黃金時代。</li>
  </ol>
</article>
<article id="end" class="chapter">
  <p class="overline">06 / ENDGAME & VARIANTS</p><h2>終局、計分與變體</h2>
  <p>第 5 輪戰爭結束就計分。聲望、文物各 1 分，僅殖民的星球每顆 1 分，已發展每顆 2 分。已佔領星球只在聯盟計分理念為軍事時加分。再加聯盟計分理念及派系的額外終局分。</p>
  <div class="table-wrap"><table><thead><tr><th>聯盟計分理念</th><th>終局加分</th></tr></thead><tbody>
    <tr><td>科學</td><td>每項已完成的高階科技 +1</td></tr><tr><td>外交</td><td>每 4 聲望 +1，無條件捨去</td></tr><tr><td>工業</td><td>每顆已發展星球 +1</td></tr><tr><td>軍事</td><td>每顆已佔領星球 +1，每 2 軍力再 +1，無條件捨去</td></tr><tr><td>文化</td><td>每 2 文物 +1，無條件捨去</td></tr>
  </tbody></table></div>
  <p class="callout">例如你有 14 聲望、僅殖民 2 顆、已發展 3 顆、文物 5 件，文化理念再加 2 分。若另有派系額外 1 分，總分為 30。同分先比聲望，再比較聲望軌的疊放位置。</p>
  <figure class="diagram"><div class="phase-grid planet-grid">
<div class="phase"><div class="planet-fig"><i></i></div><h3>空星球</h3><p>無行動點、無戰艦</p></div>
<div class="phase"><div class="planet-fig"><i></i><b></b></div><h3>僅殖民</h3><p>1 個行動點 · 1 分</p></div>
<div class="phase"><div class="planet-fig"><i></i><b></b><b></b></div><h3>已發展</h3><p>2 個行動點 · 2 分</p></div>
<div class="phase"><div class="planet-fig"><i></i><span aria-hidden="true">▲</span></div><h3>已佔領</h3><p>1 艘戰艦 · 基本分 0</p></div>
</div><figcaption class="figure-note">用星球上的配件辨認計分狀態。工業與軍事理念的額外分另計。</figcaption></figure>
<p><a class="text-link" href="#score">用計分器結算 →</a></p>
  <h3>派系輪抽／已探索銀河</h3>
  <p>輪抽是每人拿 7 張，每次暗選一張後將餘牌向左傳，直到各選滿 7 張。已探索銀河模式則讓 5 張星系卡開局全揭露，星際階段依然移動艦隊。</p>
  <h3>標準單人模式</h3>
  <p>以雙人局配置。虛擬對手有自己顏色的行動點與 2 艘戰艦，餘下派系卡疊成牌庫。你完成整個行動階段後，對手連續翻 2 張，每張先嘗試殖民最左邊符合適應性的星球，再結算意識形態效果。</p>
  <div class="table-wrap"><table><thead><tr><th>翻到的意識形態</th><th>對手行動</th></tr></thead><tbody>
  <tr><td>科學</td><td>對手多 1 艘戰艦，上限 5。</td></tr><tr><td>外交</td><td>對手拿 2 影響力。若有至少 3，支付 3 並提名。</td></tr><tr><td>工業</td><td>對手用行動點取得最左邊的荒蕪星球，並拿 1 影響力。</td></tr><tr><td>軍事</td><td>若你的手邊戰艦數高於你的軍力，損失 1 艘。</td></tr><tr><td>文化</td><td>移除最左邊的探索標記。</td></tr>
  </tbody></table></div>
  <p>戰爭照常，對手視為擁有 9 項科技與軍力 4。若對手可佔領，由你從自己的未受保護星球選一顆給它。對手只依變體指定效果取得資源，終局只結算你的分數。進階單人模式的設置、規則變更與勝利條件請依各劇本紙。</p>
</article>`;
