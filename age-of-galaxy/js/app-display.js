const fullscreenButton = document.getElementById('btn-fullscreen');
const installButton = document.getElementById('btn-install-app');
const fullscreenRoot = document.documentElement;
const requestFullscreen = fullscreenRoot.requestFullscreen || fullscreenRoot.webkitRequestFullscreen;
const exitFullscreen = document.exitFullscreen || document.webkitExitFullscreen;

function isFullscreen() {
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}

function updateFullscreenButton() {
  const active = isFullscreen();
  fullscreenButton.textContent = active ? '退出全螢幕' : '全螢幕';
  fullscreenButton.setAttribute('aria-pressed', String(active));
}

if (requestFullscreen && exitFullscreen &&
    (document.fullscreenEnabled ?? document.webkitFullscreenEnabled)) {
  fullscreenButton.hidden = false;
  fullscreenButton.addEventListener('click', async () => {
    try {
      if (isFullscreen()) await exitFullscreen.call(document);
      else await requestFullscreen.call(fullscreenRoot);
    } catch (error) {
      const toast = document.createElement('div');
      toast.className = 'toast-item';
      toast.textContent = '瀏覽器目前無法切換全螢幕。';
      document.getElementById('toast-container').append(toast);
      setTimeout(() => toast.remove(), 3000);
      console.warn(error);
    }
  });
  document.addEventListener('fullscreenchange', updateFullscreenButton);
  document.addEventListener('webkitfullscreenchange', updateFullscreenButton);
}

const mobilePointer = matchMedia('(pointer: coarse)');
const standalone = matchMedia('(display-mode: standalone)');
let installPrompt;

function updateInstallButton() {
  installButton.hidden = !installPrompt || !mobilePointer.matches || standalone.matches;
}

window.addEventListener('beforeinstallprompt', (event) => {
  if (!mobilePointer.matches) return;
  event.preventDefault();
  installPrompt = event;
  updateInstallButton();
});

installButton.addEventListener('click', async () => {
  const prompt = installPrompt;
  installPrompt = null;
  updateInstallButton();
  if (!prompt) return;
  try {
    await prompt.prompt();
  } catch (error) {
    console.warn('無法開啟遊戲安裝提示', error);
  }
});

window.addEventListener('appinstalled', () => {
  installPrompt = null;
  updateInstallButton();
});
mobilePointer.addEventListener('change', updateInstallButton);
standalone.addEventListener('change', updateInstallButton);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', { scope: './' }).catch((error) => {
    console.warn('遊戲 Service Worker 註冊失敗', error);
  });
}
