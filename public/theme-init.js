/* Runs before first paint so the page never flashes the wrong theme. Keep in step with src/components/theme.ts. */
(function(){try{var t=localStorage.getItem('sqlmentor-theme');var d=t==='dark'||(t!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d)}catch{}})()
