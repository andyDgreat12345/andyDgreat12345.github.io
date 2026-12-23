(() => {
  const root = document.querySelector('#research');
  if (!root || typeof recording === 'undefined') return;
  const rows = recording;
  const byId = id => root.querySelector('#' + id);
  const canvas = byId('research-map');
  const ctx = canvas.getContext('2d');
  const scrub = byId('research-scrub');
  const play = byId('research-play');
  const peak = rows.reduce((best, row, i) => row[3] > rows[best][3] ? i : best, 0);
  const earlier = rows.findIndex(row => seconds(row[2]) === seconds(rows[peak][2]) - 16);
  const gaps = new Set(rows.flatMap((row, i) => i && seconds(row[2]) - seconds(rows[i - 1][2]) > 4 ? [i] : []));
  const xMax = Math.max(...rows.map(row => row[0]));
  const yMax = Math.max(...rows.map(row => row[1]));
  let current = peak;
  let timer = null;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function seconds(value) { return value.split(':').reduce((sum, n) => sum * 60 + Number(n), 0); }
  function point(row, width, height) {
    const scale = Math.min(width * .82 / xMax, height * .7 / yMax);
    return [width / 2 + (row[0] - xMax / 2) * scale, height / 2 + (row[1] - yMax / 2) * scale];
  }
  function colour(lux) { return lux > 20 ? '#ffcd9e' : lux > 5 ? '#d0ef9d' : '#9fe5d0'; }
  const bandNames = ['415 nm','445 nm','480 nm','515 nm','555 nm','590 nm','630 nm','680 nm','Clear','Near infrared'];
  const bars = bandNames.map(name => {
    const label = document.createElement('dt');
    label.textContent = name;
    const count = document.createElement('dd');
    byId('channels').append(label, count);
    return count;
  });
  function draw() {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.clearRect(0, 0, width, height);
    ctx.strokeStyle = '#1c3037'; ctx.lineWidth = 1;
    for (let x = 15; x < width; x += 28) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke(); }
    for (let y = 14; y < height; y += 28) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke(); }
    ctx.lineJoin = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = '#15363b'; ctx.beginPath();
    rows.forEach((row, i) => { const [x, y] = point(row, width, height); if (i === 0 || gaps.has(i)) ctx.moveTo(x, y); else ctx.lineTo(x, y); }); ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = '#5fbcae'; ctx.beginPath();
    rows.forEach((row, i) => { const [x, y] = point(row, width, height); if (i === 0 || gaps.has(i)) ctx.moveTo(x, y); else ctx.lineTo(x, y); }); ctx.stroke();
    rows.forEach((row, i) => { const [x, y] = point(row, width, height); ctx.fillStyle = colour(row[3]); ctx.beginPath(); ctx.arc(x, y, i === current ? 3.7 : 2.1, 0, Math.PI * 2); ctx.fill(); });
    const [px, py] = point(rows[peak], width, height); ctx.strokeStyle = '#ffcd9e'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px + 7, py); ctx.lineTo(px + 24, py); ctx.stroke(); ctx.fillStyle = '#ffcd9e'; ctx.font = '600 12px ui-monospace,monospace'; ctx.fillText('Peak 175.857 lx', px + 29, py + 4);
    const gap = [...gaps].find(i => seconds(rows[i][2]) - seconds(rows[i-1][2]) > 60);
    if (gap) {
      const [x,y] = point(rows[gap-1],width,height);
      const [,end] = point(rows[gap],width,height);
      ctx.font = '13px "DM Sans", sans-serif';
      ctx.fillStyle = '#c1ced1';
      ctx.fillText('Recording gap', x+14, (y+end)/2+3);
    }
    const [mx, my] = point(rows[current], width, height); ctx.strokeStyle = '#f2fff9'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(mx, my, 14, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = '#f2fff9'; ctx.beginPath(); ctx.arc(mx, my, 5, 0, Math.PI * 2); ctx.fill();
  }
  function select(index) {
    current = Math.max(0, Math.min(rows.length - 1, index)); const row = rows[current]; const value = row[3].toFixed(3);
    byId('channel-time').textContent = row[2];
    const max = Math.max(1, ...row[4]);
    bars.forEach((bar,i) => {
      bar.textContent = row[4][i];
      bar.style.setProperty('--level', (row[4][i] / max * 100)+'%');
    });
    byId('research-index').textContent = `Reading ${current + 1} of ${rows.length}`; byId('research-time').textContent = row[2]; byId('research-time').dateTime = `2026-08-15T${row[2]}`;
    byId('research-lux').textContent = value; byId('research-temp').textContent = `${row[5].toFixed(2)} °C`; byId('research-humidity').textContent = `${row[6].toFixed(2)}% RH`;
    byId('research-note').textContent = current === peak ? 'Peak reading. Check the stretch again before drawing a conclusion about its source.' : current === earlier ? 'Sixteen seconds before the peak, the meter recorded 1.892 lx.' : 'Each point pairs a meter reading with its recorded GPS position.';
    scrub.value = current; scrub.setAttribute('aria-valuetext', `Reading ${current + 1} of ${rows.length}, ${row[2]}, ${value} lux`); draw();
  }
  function pause() { clearInterval(timer); timer = null; play.textContent = current === rows.length - 1 ? 'Replay route' : 'Play route'; }
  play.addEventListener('click', () => { if (timer) return pause(); if (current === rows.length - 1) select(0); play.textContent = 'Pause route'; timer = setInterval(() => { select(current + 1); if (current === rows.length - 1) pause(); }, 140); });
  scrub.addEventListener('input', () => { select(Number(scrub.value)); pause(); });
  root.querySelectorAll('.research-marker').forEach(button => button.addEventListener('click', () => { pause(); select(Number(button.dataset.index)); }));
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) pause(); }).observe(root);
  select(peak); new ResizeObserver(draw).observe(canvas); window.addEventListener('resize', draw); reduced.addEventListener('change', () => { if (reduced.matches) pause(); });
})();
