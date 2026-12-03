(() => {
  const grid = document.getElementById('card-grid');
  const group = document.getElementById('card-group');
  const keyword = document.getElementById('card-keyword');
  const status = document.getElementById('card-summary');
  const base = 'https://raw.githubusercontent.com/koenheltzel/bga-sevenwondersduel/f023693fa764eedbfea5f858749a09253e6064f3/img/';
  const sheets = {
    building: [base+'buildings_v3%402X.jpg',12,8,332,512],
    wonder: [base+'wonders_v3%402X.jpg',5,4,738,480],
    god: [base+'pantheon_divinities%402X.jpg',6,4,452,830],
    conspiracy: [base+'agora_conspiracies%402X.jpg',6,3,480,738],
    progress: [base+'progress_tokens_v3%402X.jpg',4,4,400,400],
    'leader-base': ['leaders-base.webp',6,8,144,201],
    'leader-pantheon': ['leaders-pantheon.webp',6,3,144,201],
    'leader-agora': ['leaders-agora.webp',6,6,144,201],
    'solo-leaders': ['official-solo-leaders.webp',5,1,180,277],
    'solo-decisions': ['official-solo-decisions.webp',4,2,180,117],
    extra: ['../7-wonders-duel/leaders/',1,1,1180,768]
  };
  const groups = ['時代 I','時代 II','時代 III','公會｜時代 III','本體奇蹟','本體發展標記',
    '神祇與門｜時代 II 起','大神廟｜時代 III','萬神殿奇蹟','萬神殿發展標記',
    '市政廣場元老｜時代 I–III','市政廣場陰謀','市政廣場奇蹟','市政廣場發展標記',
    '玩家領袖 Leaders','玩家領袖奇蹟','領袖 × 萬神殿','領袖 × 市政廣場','官方單人｜對手牌','官方單人｜決策牌'];
  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function renderImage(type, index, name) {
    const [url,cols,rows,w,h]=sheets[type];
    const art=el('div','','guide-card-art');
    art.style.aspectRatio=w+'/'+h;
    art.setAttribute('role','img');art.setAttribute('aria-label',name);
    art.style.backgroundImage='url('+ (type==='extra' ? url+(index===1?'rome':'abu_simbel')+'.webp' : url)+')';
    art.style.backgroundSize=cols*100+'% '+rows*100+'%';
    art.style.backgroundPosition=(cols>1 ? (index-1)%cols/(cols-1)*100 : 0)+'% '+(rows>1 ? Math.floor((index-1)/cols)/(rows-1)*100 : 0)+'%';
    if (type==='progress') art.classList.add('guide-token-art');
    return art;
  }
  function renderRecord(card) {
    const panel=el('article','','panel guide-card');
    const art=renderImage(...card.art,card.zh);
    const description=el('div');
    description.append(el('h3',card.zh));
    if(card.zh!==card.name) description.append(el('p',card.name,'muted'));
    if(card.cost) description.append(el('p','成本｜'+card.cost,'guide-card-cost'));
    if(card.copies>1) description.append(el('p','盒內同圖樣 '+card.copies+' 張','muted'));
    description.append(el('p',card.info));
    if(card.source){
      const link=el('a','規則來源');link.href=card.source;link.target='_blank';link.rel='noopener noreferrer';
      description.append(link);
    }
    panel.append(art,description);
    return panel;
  }
  let saved;
  async function init() {
    if(saved) return;
    try {
      const res=await fetch('card-data.json');
      if(!res.ok) throw Error();
      const cards=await res.json();
      for(const name of groups) group.add(new Option(name,name));
      group.add(new Option('全部牌組',''));
      function render() {
        const q=keyword.value.trim().toLowerCase();
        const result=cards.filter(card=> (!group.value || card.group===group.value) &&
          (!q || [card.name,card.zh,card.info].some(v=>v.toLowerCase().includes(q))));
        status.textContent=result.length+' 個圖樣'+(result.length ? '' : '，請更換關鍵字或牌組。');
        grid.replaceChildren(...result.map(renderRecord));
      }
      group.addEventListener('change',render);
      keyword.addEventListener('input',()=>{
        if(keyword.value.trim()) group.value='';
        render();
      });
      render();
    } catch { status.textContent='卡圖資料暫時無法載入，請重新整理頁面。'; }
  }
  function loadOnView(){ if(location.hash==='#cards' && !saved) saved=init(); }
  window.addEventListener('hashchange',loadOnView);
  loadOnView();
})();
