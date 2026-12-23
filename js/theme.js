try { const t = localStorage.getItem('rev-theme'); if (t) document.documentElement.dataset.theme = t; } catch { }
