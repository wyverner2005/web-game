(() => {
  'use strict';
  document.documentElement.classList.add('sp-reading');
  const scanned = new WeakSet();
  let viewer, stage, viewport, preview, trigger, naturalWidth, scale;
  const stops = [.5, .75, 1, 1.5, 2, 3, 4];

  function renderScale(next) {
    scale = Math.max(0, Math.min(stops.length - 1, next));
    preview.style.setProperty('width', `${naturalWidth * stops[scale]}px`, 'important');
    viewer.querySelector('output').textContent = `${Math.round(stops[scale] * 100)}%`;
    viewer.querySelector('[data-sp-zoom="out"]').disabled = scale === 0;
    viewer.querySelector('[data-sp-zoom="in"]').disabled = scale === stops.length - 1;
  }

  function openGraphic(graphic, button) {
    if (!viewer) {
      viewer = document.createElement('dialog');
      viewer.className = 'sp-media-viewer';
      viewer.setAttribute('aria-label', '圖片與圖表放大閱讀');
      viewer.innerHTML = '<div class="sp-media-toolbar"><button type="button" data-sp-zoom="out" aria-label="縮小圖表">−</button><button type="button" data-sp-zoom="in" aria-label="放大圖表">＋</button><button type="button" data-sp-zoom="fit">適合畫面</button><output aria-live="polite"></output><button type="button" data-sp-zoom="close" autofocus>關閉</button></div><div class="sp-media-scroll" tabindex="0" role="region" aria-label="左右與上下滑動閱讀圖表"><div class="sp-media-stage"></div></div>';
      document.body.append(viewer);
      stage = viewer.querySelector('.sp-media-stage');
      viewport = viewer.querySelector('.sp-media-scroll');
      viewer.querySelector('[data-sp-zoom="close"]').addEventListener('click', () => viewer.close());
      viewer.querySelector('[data-sp-zoom="in"]').addEventListener('click', () => renderScale(scale + 1));
      viewer.querySelector('[data-sp-zoom="out"]').addEventListener('click', () => renderScale(scale - 1));
      viewer.querySelector('[data-sp-zoom="fit"]').addEventListener('click', () => {
        preview.style.setProperty('width', `${Math.max(100, viewport.clientWidth - 24)}px`, 'important');
        viewer.querySelector('output').textContent = '適合畫面';
        scale = Math.max(0, stops.findIndex(n => n >= viewport.clientWidth / naturalWidth));
        viewer.querySelector('[data-sp-zoom="out"]').disabled = false;
        viewer.querySelector('[data-sp-zoom="in"]').disabled = false;
        viewport.scrollTo(0, 0);
      });
      viewer.addEventListener('close', () => {
        stage.replaceChildren();
        trigger?.focus({preventScroll:true});
      });
    }
    trigger = button;
    preview = graphic.cloneNode(true);
    preview.classList.remove('sp-graphic');
    preview.classList.add('sp-media-preview');
    // Retain theme-dependent diagram text when the clone leaves its article.
    const sourceText = graphic.querySelectorAll('text,tspan');
    preview.querySelectorAll('text,tspan').forEach((node, i) => {
      const style = getComputedStyle(sourceText[i]);
      for (const property of ['fill','color','font-family','font-size','font-weight','letter-spacing']) {
        node.style.setProperty(property, style.getPropertyValue(property));
      }
    });
    // Avoid duplicate DOM IDs, including SVG gradients, clips and their references.
    const idMap = new Map();
    for (const node of [preview, ...preview.querySelectorAll('[id]')]) {
      if (node.id) { idMap.set(node.id, `sp-preview-${node.id}`); node.id = idMap.get(node.id); }
    }
    for (const node of [preview, ...preview.querySelectorAll('*')]) {
      for (const attr of [...node.attributes]) {
        let value = attr.value;
        for (const [oldId, newId] of idMap) {
          value = value.split(`url(#${oldId})`).join(`url(#${newId})`);
          if (value === `#${oldId}`) value = `#${newId}`;
        }
        if (value !== attr.value) node.setAttribute(attr.name, value);
      }
    }
    if (preview.tagName.toLowerCase() === 'img') preview.loading = 'eager';
    naturalWidth = graphic.viewBox?.baseVal.width || graphic.naturalWidth || graphic.clientWidth || 800;
    naturalWidth = Math.max(320, naturalWidth);
    let background = graphic;
    let color = 'transparent';
    while (background && (color === 'transparent' || color === 'rgba(0, 0, 0, 0)')) {
      color = getComputedStyle(background).backgroundColor;
      background = background.parentElement;
    }
    viewport.style.backgroundColor = color && color !== 'transparent' ? color : '#18272f';
    stage.replaceChildren(preview);
    viewer.showModal();
    renderScale(2);
    viewport.scrollTo(0, 0);
  }

  function enhance(root = document) {
    for (const table of root.querySelectorAll('table')) {
      if (scanned.has(table) || table.closest('.sp-media-viewer')) continue;
      scanned.add(table);
      // Preserve existing mobile cards and their column labels.
      if (getComputedStyle(table).display === 'block' && table.querySelector('.table-field,[data-label]')) continue;
      const holder = document.createElement('div');
      holder.className = 'sp-table-scroll';
      holder.tabIndex = 0;
      holder.setAttribute('role', 'region');
      holder.setAttribute('aria-label', '表格，可左右滑動查看完整欄位');
      table.before(holder);
      holder.append(table);
      const columns = Math.max(0, ...[...table.rows].map(row => [...row.cells].reduce((sum, cell) => sum + cell.colSpan, 0)));
      if (columns >= 4) table.classList.add('sp-wide-table');
      const hint = document.createElement('small');
      hint.className = 'sp-table-hint';
      hint.textContent = '表格可左右滑動';
      holder.before(hint);
    }
    for (const graphic of root.querySelectorAll('svg[viewBox],img')) {
      if (scanned.has(graphic) || graphic.closest('a,button,dialog,[aria-hidden="true"],.sp-media-viewer')) continue;
      const vector = graphic.tagName.toLowerCase() === 'svg';
      const width = vector ? graphic.viewBox.baseVal.width : graphic.naturalWidth;
      const readingFigure = vector ? width >= 300 && graphic.querySelectorAll('text').length >= 2 :
        width >= 480 && !!graphic.closest('figure,article,.rule-photo-grid,.gallery-grid,.svg-box,.hero-art-wrap,.chapter-figure');
      if (!readingFigure) continue;
      scanned.add(graphic);
      graphic.classList.add('sp-graphic');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'sp-media-open';
      button.textContent = vector ? '放大圖表' : '放大圖片';
      const title = graphic.getAttribute('alt') || graphic.getAttribute('aria-label') || graphic.querySelector('title')?.textContent || '完整圖文';
      button.setAttribute('aria-label', `${button.textContent}：${title}`);
      button.setAttribute('aria-haspopup', 'dialog');
      button.addEventListener('click', () => openGraphic(graphic, button));
      graphic.after(button);
    }
    // Tailwind utility text on imported guides can otherwise remain 12–14px.
    for (const text of root.querySelectorAll('main p,main li,main td,main th,main label')) text.classList.add('sp-mobile-copy');
  }

  function start() {
    enhance();
    document.addEventListener('load', e => { if (e.target.tagName === 'IMG') enhance(); }, true);
    let scheduled = false;
    new MutationObserver(records => {
      if (scheduled || !records.some(r => [...r.addedNodes].some(n => n.nodeType === 1 && !n.closest?.('.sp-media-viewer,.sp-table-scroll') && !n.classList?.contains('sp-media-open') && !n.classList?.contains('sp-table-hint')))) return;
      scheduled = true;
      requestAnimationFrame(() => { scheduled = false; enhance(); });
    }).observe(document.body, {childList:true,subtree:true});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
