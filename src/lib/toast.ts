let toastTimer: ReturnType<typeof setTimeout> | null = null;

export function showToast(message: string, duration = 2500) {
  // Remove any existing toast
  dismissToast();

  const el = document.createElement('div');
  el.className = 'toast-notification';
  el.textContent = message;
  el.style.cssText = `
    position: fixed; top: 16px; left: 50%; transform: translateX(-50%);
    z-index: 99999; padding: 10px 24px; border-radius: 12px;
    background: #6366f1; color: white; font-size: 14px; font-weight: 500;
    font-family: -apple-system, 'Microsoft YaHei', sans-serif;
    box-shadow: 0 8px 32px rgba(99,102,241,0.4);
    pointer-events: none; opacity: 0;
    transition: opacity 0.2s ease;
  `;
  document.body.appendChild(el);

  // Fade in
  requestAnimationFrame(() => {
    el.style.opacity = '1';
  });

  // Auto dismiss
  const remove = () => {
    el.style.opacity = '0';
    setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 200);
    toastTimer = null;
  };

  toastTimer = setTimeout(remove, duration);

  // Click or keypress dismiss
  const dismiss = () => { clearTimeout(toastTimer!); remove(); };
  const onDismiss = () => { dismiss(); window.removeEventListener('click', onDismiss); window.removeEventListener('keydown', onDismiss); };
  setTimeout(() => {
    window.addEventListener('click', onDismiss, { once: false });
    window.addEventListener('keydown', onDismiss, { once: false });
  }, 100);

  return { dismiss };
}

export function dismissToast() {
  if (toastTimer) {
    clearTimeout(toastTimer);
    toastTimer = null;
  }
  const el = document.querySelector('.toast-notification');
  if (el) el.remove();
}
