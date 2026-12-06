(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FinalNotifyApp = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const EMAIL_REGEX = /^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
  const COOLDOWN_MS = 30_000;
  const COOLDOWN_STORAGE_KEY = 'finalnotify_last_sent_at';

  function validateInput(to, content) {
    const email = typeof to === 'string' ? to.trim() : '';
    const body = typeof content === 'string' ? content.trim() : '';

    if (!email) {
      return 'El correo electrónico del destinatario es obligatorio';
    }
    if (!EMAIL_REGEX.test(email)) {
      return 'Formato de correo incorrecto';
    }
    if (!body) {
      return 'El contenido del mensaje es obligatorio';
    }
    return null;
  }

  function summarizeContent(content, maxLength = 140) {
    if (typeof content !== 'string') return '';
    const normalized = content.replace(/\s+/g, ' ').trim();
    if (normalized.length <= maxLength) return normalized;
    return normalized.slice(0, maxLength - 1) + '…';
  }

  function getRemainingCooldownSeconds(lastSentAt, now = Date.now()) {
    if (!lastSentAt || Number.isNaN(Number(lastSentAt))) return 0;
    const elapsed = now - Number(lastSentAt);
    if (elapsed >= COOLDOWN_MS) return 0;
    return Math.ceil((COOLDOWN_MS - elapsed) / 1000);
  }

  function filterNotifications(items, filter = 'ALL') {
    if (!Array.isArray(items)) return [];
    if (filter === 'SENT' || filter === 'FAILED') {
      return items.filter((item) => item && item.status === filter);
    }
    return items;
  }

  function formatDate(isoDate) {
    if (!isoDate) return '';
    const date = new Date(isoDate);
    if (Number.isNaN(date.getTime())) return String(isoDate);
    return date.toLocaleString('es-ES', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }

  function getBackendBaseUrl() {
    const configured =
      typeof window !== 'undefined' &&
      window.FINALNOTIFY_CONFIG &&
      window.FINALNOTIFY_CONFIG.BACKEND_URL;
    let url = (configured || 'http://localhost:8080').trim();
    if (!/^https?:\/\//i.test(url)) {
      url = `https://${url}`;
    }
    return url.replace(/\/+$/, '');
  }

  function initBrowserApp() {
    if (typeof document === 'undefined') return;

    const form = document.getElementById('notifyForm');
    const emailInput = document.getElementById('recipientEmail');
    const contentInput = document.getElementById('content');
    const submitBtn = document.getElementById('submitBtn');
    const cooldownHint = document.getElementById('cooldownHint');
    const feedback = document.getElementById('feedback');
    const refreshBtn = document.getElementById('refreshBtn');
    const clearHistoryBtn = document.getElementById('clearHistoryBtn');
    const filterButtons = Array.from(document.querySelectorAll('.btn-filter'));
    const listState = document.getElementById('listState');
    const notificationsList = document.getElementById('notificationsList');

    let isSubmitting = false;
    let cooldownTimer = null;
    let cachedItems = [];
    let activeFilter = 'ALL';

    function showFeedback(type, title, detail) {
      feedback.className = `feedback ${type}`;
      feedback.innerHTML = '';

      const strong = document.createElement('strong');
      strong.textContent = title;
      feedback.appendChild(strong);

      if (detail) {
        const span = document.createElement('span');
        span.textContent = detail;
        feedback.appendChild(span);
      }
    }

    function updateCooldownUI() {
      const lastSent = sessionStorage.getItem(COOLDOWN_STORAGE_KEY);
      const remaining = getRemainingCooldownSeconds(lastSent);

      if (remaining > 0) {
        submitBtn.disabled = true;
        cooldownHint.textContent = `Espera ${remaining}s antes de volver a enviar.`;
      } else {
        submitBtn.disabled = isSubmitting;
        cooldownHint.textContent = '';
        if (cooldownTimer) {
          clearInterval(cooldownTimer);
          cooldownTimer = null;
        }
      }
    }

    function startCooldown() {
      sessionStorage.setItem(COOLDOWN_STORAGE_KEY, String(Date.now()));
      updateCooldownUI();
      if (cooldownTimer) clearInterval(cooldownTimer);
      cooldownTimer = setInterval(updateCooldownUI, 1000);
    }

    function updateFilterButtons() {
      const sentCount = filterNotifications(cachedItems, 'SENT').length;
      const failedCount = filterNotifications(cachedItems, 'FAILED').length;
      const labels = {
        ALL: `Todos (${cachedItems.length})`,
        SENT: `Enviados exitosos (${sentCount})`,
        FAILED: `Correos fallidos (${failedCount})`,
      };

      for (const btn of filterButtons) {
        const filter = btn.dataset.filter || 'ALL';
        btn.textContent = labels[filter] || filter;
        btn.classList.toggle('active', filter === activeFilter);
      }
    }

    function renderNotifications(items) {
      notificationsList.innerHTML = '';
      updateFilterButtons();

      const filtered = filterNotifications(items, activeFilter);
      if (filtered.length === 0) {
        if (activeFilter === 'SENT') {
          listState.textContent = 'No hay correos enviados exitosos.';
        } else if (activeFilter === 'FAILED') {
          listState.textContent = 'No hay correos fallidos.';
        } else {
          listState.textContent = 'Aún no hay notificaciones registradas.';
        }
        return;
      }

      listState.textContent = '';
      for (const item of filtered) {
        const li = document.createElement('li');
        li.className = 'notification-item';

        const top = document.createElement('div');
        top.className = 'notification-top';

        const emailSpan = document.createElement('span');
        emailSpan.className = 'notification-email';
        emailSpan.textContent = item.recipientEmail || item.to || '';

        const statusBadge = document.createElement('span');
        const statusValue = item.status || 'PENDING';
        statusBadge.className = `status-badge status-${statusValue}`;
        statusBadge.textContent = statusValue;

        top.appendChild(emailSpan);
        top.appendChild(statusBadge);
        li.appendChild(top);

        const contentP = document.createElement('p');
        contentP.className = 'notification-content';
        contentP.textContent = summarizeContent(item.content || '');
        if (item.content && item.content.length > 140) {
          contentP.title = item.content;
        }
        li.appendChild(contentP);

        if (statusValue === 'FAILED' && item.errorMessage) {
          const errorP = document.createElement('p');
          errorP.className = 'notification-error';
          errorP.textContent = `Motivo: ${item.errorMessage}`;
          li.appendChild(errorP);
        }

        const meta = document.createElement('div');
        meta.className = 'notification-meta';
        const dateSpan = document.createElement('span');
        dateSpan.textContent = formatDate(item.createdAt);
        meta.appendChild(dateSpan);
        li.appendChild(meta);

        notificationsList.appendChild(li);
      }
    }

    async function loadNotifications() {
      listState.textContent = 'Cargando notificaciones...';
      try {
        const response = await fetch(`${getBackendBaseUrl()}/api/notifications`);
        if (response.status === 503) {
          listState.textContent = 'Servicio temporalmente no disponible';
          return;
        }
        if (!response.ok) {
          listState.textContent = 'No se pudo cargar el historial de notificaciones.';
          return;
        }
        const items = await response.json();
        cachedItems = Array.isArray(items) ? items : [];
        renderNotifications(cachedItems);
      } catch {
        listState.textContent = 'Servicio temporalmente no disponible';
      }
    }

    async function clearHistory() {
      if (
        typeof window !== 'undefined' &&
        typeof window.confirm === 'function' &&
        !window.confirm('¿Seguro que deseas borrar todo el historial de notificaciones?')
      ) {
        return;
      }

      clearHistoryBtn.disabled = true;
      try {
        const response = await fetch(`${getBackendBaseUrl()}/api/notifications`, {
          method: 'DELETE',
        });

        if (response.status === 503) {
          showFeedback('error', 'Error al borrar historial', 'Servicio temporalmente no disponible');
          return;
        }
        if (!response.ok) {
          showFeedback('error', 'Error al borrar historial', 'No se pudo borrar el historial');
          return;
        }

        cachedItems = [];
        renderNotifications(cachedItems);
        showFeedback('success', 'Historial borrado', 'Se eliminaron todas las notificaciones registradas.');
      } catch {
        showFeedback('error', 'Error al borrar historial', 'Servicio temporalmente no disponible');
      } finally {
        clearHistoryBtn.disabled = false;
      }
    }

    form.addEventListener('submit', async (event) => {
      event.preventDefault();

      const remaining = getRemainingCooldownSeconds(
        sessionStorage.getItem(COOLDOWN_STORAGE_KEY),
      );
      if (remaining > 0) {
        updateCooldownUI();
        return;
      }

      const to = emailInput.value;
      const content = contentInput.value;
      const validationError = validateInput(to, content);
      if (validationError) {
        showFeedback('error', 'Error al enviar', validationError);
        return;
      }

      isSubmitting = true;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Enviando...';

      try {
        const response = await fetch(`${getBackendBaseUrl()}/api/notifications`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ to: to.trim(), content: content.trim() }),
        });

        if (response.status === 503) {
          showFeedback('error', 'Error al enviar', 'Servicio temporalmente no disponible');
          return;
        }

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          showFeedback(
            'error',
            'Error al enviar',
            data.error || data.message || 'No se pudo procesar la solicitud',
          );
          return;
        }

        startCooldown();

        if (data.status === 'SENT') {
          showFeedback(
            'success',
            'Notificación enviada',
            `Estado: SENT · Destinatario: ${data.recipientEmail || to.trim()}`,
          );
          contentInput.value = '';
        } else {
          showFeedback(
            'error',
            'Error al enviar',
            data.errorMessage || 'El servicio de correo no está disponible temporalmente',
          );
        }

        await loadNotifications();
      } catch {
        showFeedback('error', 'Error al enviar', 'Servicio temporalmente no disponible');
      } finally {
        isSubmitting = false;
        submitBtn.textContent = 'Enviar notificación';
        updateCooldownUI();
      }
    });

    refreshBtn.addEventListener('click', loadNotifications);
    clearHistoryBtn.addEventListener('click', clearHistory);

    for (const btn of filterButtons) {
      btn.addEventListener('click', () => {
        activeFilter = btn.dataset.filter || 'ALL';
        renderNotifications(cachedItems);
      });
    }

    if (getRemainingCooldownSeconds(sessionStorage.getItem(COOLDOWN_STORAGE_KEY)) > 0) {
      updateCooldownUI();
      cooldownTimer = setInterval(updateCooldownUI, 1000);
    }

    loadNotifications();
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', initBrowserApp);
  }

  return {
    validateInput,
    summarizeContent,
    getRemainingCooldownSeconds,
    filterNotifications,
    formatDate,
  };
});
