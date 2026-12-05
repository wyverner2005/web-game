// Warm normal browser image cache without waiting before rendering or starting a match.
export function createArtWarmer(ImageType, concurrency = 3) {
  const seen = new Set(), pending = [], active = new Set();
  function pump() {
    while (active.size < concurrency && pending.length) {
      const { url, priority } = pending.shift();
      const image = new ImageType();
      active.add(image);
      image.decoding = 'async';
      image.fetchPriority = priority ? 'high' : 'low';
      const finish = failed => {
        if (!active.delete(image)) return;
        image.onload = image.onerror = null;
        if (failed) seen.delete(url);
        pump();
      };
      image.onload = () => finish(false);
      image.onerror = () => finish(true);
      image.src = url;
    }
  }
  return (urls, priority = false) => {
    const added = urls.filter(url => {
      if (typeof url !== 'string' || !url || seen.has(url)) return false;
      seen.add(url); return true;
    }).map(url => ({ url, priority }));
    if (priority) {
      const wanted = new Set(urls);
      for (const item of pending) if (wanted.has(item.url)) item.priority = true;
      for (const image of active) if (wanted.has(image.src)) image.fetchPriority = 'high';
      pending.sort((a, b) => Number(b.priority) - Number(a.priority));
      pending.unshift(...added);
    }
    else pending.push(...added);
    pump();
  };
}
