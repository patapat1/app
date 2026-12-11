(() => {
  'use strict';

  // --- 1. Registro del Service Worker (PWA) ---
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js').catch((err) => {
        console.warn('No se pudo registrar el Service Worker:', err);
      });
    });
  }

  // --- 2. Navegación accesible entre las 4 pestañas ---
  const tabs = Array.from(document.querySelectorAll('.nav-tab'));
  const panels = Array.from(document.querySelectorAll('.tab-panel'));

  function activateTab(tabButton) {
    const targetId = tabButton.dataset.target;

    tabs.forEach((btn) => {
      const isSelected = btn === tabButton;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-selected', String(isSelected));
    });

    panels.forEach((panel) => {
      const isMatch = panel.id === targetId;
      panel.classList.toggle('is-active', isMatch);
      panel.hidden = !isMatch;
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activateTab(tab));

    // Soporte de teclado con flechas izquierda/derecha
    tab.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') {
        const next = tabs[(index + 1) % tabs.length];
        next.focus();
        activateTab(next);
      } else if (e.key === 'ArrowLeft') {
        const prev = tabs[(index - 1 + tabs.length) % tabs.length];
        prev.focus();
        activateTab(prev);
      }
    });
  });

  // --- 3. Copiar correo electrónico con un toque ---
  const copyBtn = document.getElementById('copy-email-btn');
  const copyLabel = document.getElementById('copy-email-label');
  const copyFeedback = document.getElementById('copy-feedback');

  if (copyBtn && copyLabel) {
    copyBtn.addEventListener('click', async () => {
      const email = copyBtn.dataset.email || 'pat-apat@pat-apat.org';
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(email);
        } else {
          const temp = document.createElement('textarea');
          temp.value = email;
          temp.setAttribute('readonly', '');
          temp.style.position = 'absolute';
          temp.style.left = '-9999px';
          document.body.appendChild(temp);
          temp.select();
          document.execCommand('copy');
          document.body.removeChild(temp);
        }
        copyLabel.textContent = 'Correo copiado: ' + email;
        if (copyFeedback) {
          copyFeedback.textContent = 'Dirección de correo copiada al portapapeles.';
        }
        setTimeout(() => {
          copyLabel.textContent = 'Copiar correo electrónico';
        }, 3200);
      } catch {
        copyLabel.textContent = email;
      }
    });
  }

    // --- 4. Instalación PWA (Android/Chrome + guía iOS Safari) ---
  const installBtn = document.getElementById('install-btn');
  const iosModal = document.getElementById('ios-modal');
  const iosModalClose = document.getElementById('ios-modal-close');
  let deferredInstallPrompt = null;

  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;

  if (!isStandalone && installBtn) {
    installBtn.hidden = false;

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
    });

    installBtn.addEventListener('click', async () => {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const { outcome } = await deferredInstallPrompt.userChoice;
        if (outcome === 'accepted') {
          installBtn.hidden = true;
        }
        deferredInstallPrompt = null;
      } else if (iosModal) {
        iosModal.hidden = false;
      }
    });

    window.addEventListener('appinstalled', () => {
      installBtn.hidden = true;
      deferredInstallPrompt = null;
    });
  }

  if (iosModal && iosModalClose) {
    iosModalClose.addEventListener('click', () => {
      iosModal.hidden = true;
    });
    iosModal.addEventListener('click', (e) => {
      if (e.target === iosModal) iosModal.hidden = true;
    });
  }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      installBtn.hidden = false;
    });

    installBtn.addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      const { outcome } = await deferredInstallPrompt.userChoice;
      if (outcome === 'accepted') {
        installBtn.hidden = true;
      }
      deferredInstallPrompt = null;
    });

    window.addEventListener('appinstalled', () => {
      installBtn.hidden = true;
      deferredInstallPrompt = null;
    });
  }

  if (iosModal && iosModalClose) {
    iosModalClose.addEventListener('click', () => {
      iosModal.hidden = true;
    });
    iosModal.addEventListener('click', (e) => {
      if (e.target === iosModal) iosModal.hidden = true;
    });
  }

  // --- 5. Indicador de conexión / modo offline ---
  const offlineBanner = document.getElementById('offline-banner');
  function syncOnlineStatus() {
    if (offlineBanner) {
      offlineBanner.hidden = navigator.onLine;
    }
  }
  window.addEventListener('online', syncOnlineStatus);
  window.addEventListener('offline', syncOnlineStatus);
  syncOnlineStatus();

  // --- 6. Noticias: lector RSS de WordPress (pat-apat.org) con respaldo ---
  const RSS_URL = 'https://pat-apat.org/feed/';
  // Si el servidor WordPress bloquea CORS desde otro dominio, puedes usar un proxy CORS propio o rss2json:
  const RSS_FALLBACK_PROXY =
    'https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent(RSS_URL);

  const CACHE_KEY = 'pat_news_cache_v1';
  const newsListEl = document.getElementById('news-list');
  const newsStatusEl = document.getElementById('news-status');
  const refreshNewsBtn = document.getElementById('refresh-news-btn');

  const SAMPLE_NEWS = [
    {
      title: 'Vías Restaurativas: diálogo y reparación tras un siniestro vial',
      date: 'Actualidad P(A)T',
      summary:
        'Un acercamiento humano a los encuentros restaurativos entre personas afectadas por siniestros de tráfico y causantes, poniendo el foco en la escucha, la verdad y la prevención.',
      link: 'https://pat-apat.org',
    },
    {
      title: 'Por unas ciudades a 30 km/h más seguras, amables y habitables',
      date: 'Seguridad Vial Urbana',
      summary:
        'La evidencia demuestra que limitar la velocidad a 30 km/h en vías urbanas reduce de manera decisiva la gravedad de los atropellos y protege a peatones, escolares y mayores.',
      link: 'https://pat-apat.org',
    },
    {
      title: 'Derechos de las víctimas y acompañamiento desde el primer momento',
      date: 'Atención a Afectados',
      summary:
        'Recordamos la importancia de contar con orientación psicológica, social y jurídica independiente tras un siniestro de tráfico. Nuestro servicio atiende de forma gratuita.',
      link: 'https://pat-apat.org',
    },
    {
      title: 'Compromiso Visión Cero: ninguna muerte en carretera es asumible',
      date: 'Prevención',
      summary:
        'Reivindicamos infraestructuras que perdonen el error humano, educación vial continua y políticas públicas centradas en la protección integral de la vida.',
      link: 'https://pat-apat.org',
    },
  ];

  function formatSpanishDate(dateStr) {
    const parsed = new Date(dateStr);
    if (Number.isNaN(parsed.getTime())) return dateStr;
    return parsed.toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }

  function stripHtml(html) {
    const doc = new DOMParser().parseFromString(html || '', 'text/html');
    const text = (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
    return text.length > 180 ? text.slice(0, 177) + '...' : text;
  }

  function renderNews(items, statusMessage) {
    if (!newsListEl) return;
    newsListEl.innerHTML = '';

    if (newsStatusEl) {
      newsStatusEl.textContent = statusMessage;
    }

    items.forEach((item) => {
      const card = document.createElement('article');
      card.className = 'card';

      const meta = document.createElement('p');
      meta.className = 'news-meta tabular-nums';
      meta.textContent = formatSpanishDate(item.date);

      const title = document.createElement('h2');
      title.textContent = item.title;

      const summary = document.createElement('p');
      summary.className = 'card-desc';
      summary.textContent = item.summary;

      const link = document.createElement('a');
      link.className = 'news-link';
      link.href = item.link || 'https://pat-apat.org';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Leer en pat-apat.org';

      card.append(meta, title, summary, link);
      newsListEl.appendChild(card);
    });
  }

  async function fetchDirectWordPressXML() {
    const res = await fetch(RSS_URL, { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const xmlText = await res.text();
    const xml = new DOMParser().parseFromString(xmlText, 'application/xml');
    const nodes = Array.from(xml.querySelectorAll('item')).slice(0, 8);
    if (!nodes.length) throw new Error('Feed vacío');

    return nodes.map((node) => ({
      title: node.querySelector('title')?.textContent?.trim() || 'Noticia P(A)T',
      date: node.querySelector('pubDate')?.textContent?.trim() || '',
      summary: stripHtml(node.querySelector('description')?.textContent || ''),
      link: node.querySelector('link')?.textContent?.trim() || 'https://pat-apat.org',
    }));
  }

  async function fetchViaProxyJSON() {
    const res = await fetch(RSS_FALLBACK_PROXY);
    if (!res.ok) throw new Error('Proxy HTTP ' + res.status);
    const data = await res.json();
    if (!data.items || !data.items.length) throw new Error('Sin elementos');

    return data.items.slice(0, 8).map((item) => ({
      title: item.title,
      date: item.pubDate,
      summary: stripHtml(item.description),
      link: item.link,
    }));
  }

  async function loadNews() {
    if (newsStatusEl) {
      newsStatusEl.textContent = 'Cargando noticias de pat-apat.org...';
    }

    try {
      let items;
      try {
        items = await fetchDirectWordPressXML();
      } catch {
        items = await fetchViaProxyJSON();
      }
      localStorage.setItem(CACHE_KEY, JSON.stringify(items));
      renderNews(items, 'Noticias actualizadas desde pat-apat.org.');
    } catch {
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) {
        renderNews(
          JSON.parse(cached),
          'Mostrando noticias guardadas en el dispositivo.'
        );
      } else {
        renderNews(
          SAMPLE_NEWS,
          'Mostrando artículos informativos de referencia sobre seguridad vial y justicia restaurativa.'
        );
      }
    }
  }

  if (refreshNewsBtn) {
    refreshNewsBtn.addEventListener('click', loadNews);
  }

  loadNews();
})();
