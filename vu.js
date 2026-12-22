'use strict';
/* Medidores de ponteiro: leem o volume real da rádio, canal esquerdo e direito.
   No iPhone e iPad o movimento é simulado: ler o som lá faria a rádio parar com a tela bloqueada. */
window.Som = (() => {
  const iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const calma = matchMedia('(prefers-reduced-motion: reduce)');
  const REPOUSO = -44;
  // mesma curva usada para desenhar a escala (build.mjs)
  const angulo = db => -42 + 84 * Math.min(1.03, (10 ** (db / 20) / 10 ** (5 / 20)) ** .75);

  let ctx, fonte, fonteFixa, canais = [], buf, tocando = false, quadro = 0, antes = 0, t = 0;
  let ref = -20, angs = [REPOUSO, REPOUSO], nivel = 0;
  const lados = [0, 1].map(i => ({
    ponteiros: document.querySelectorAll(`[data-vu="${i}"] .ponteiro`),
    leds: document.querySelectorAll(`[data-vu="${i}"] .led`),
  }));

  function prepara() { // precisa acontecer dentro do clique
    if (iOS) return;
    try { ctx ??= new AudioContext(); ctx.resume(); } catch { ctx = null; }
  }
  function liga(audio) {
    tocando = true;
    if (ctx) {
      try {
        if (audio.captureStream) { // só escuta: o som segue pelo caminho normal
          fonte?.disconnect();
          fonte = ctx.createMediaStreamSource(audio.captureStream());
        } else if (!fonteFixa) {
          fonte = fonteFixa = ctx.createMediaElementSource(audio);
          fonte.connect(ctx.destination);
        }
        const divide = ctx.createChannelSplitter(2);
        fonte.connect(divide);
        canais = [0, 1].map(i => { const a = ctx.createAnalyser(); a.fftSize = 2048; divide.connect(a, i); return a; });
        buf = new Float32Array(2048);
      } catch { canais = []; }
    }
    antes = performance.now();
    cancelAnimationFrame(quadro);
    if (!calma.matches) quadro = requestAnimationFrame(passo);
  }
  function desliga() { tocando = false; if (!fonteFixa) canais = []; }

  function mede(a) {
    a.getFloatTimeDomainData(buf);
    let s = 0;
    for (const v of buf) s += v * v;
    return 10 * Math.log10(s / buf.length + 1e-12);
  }
  function passo(agora) {
    const dt = Math.min(.1, (agora - antes) / 1000); antes = agora; t += dt;
    let vu = [-60, -60];
    if (tocando && canais.length) {
      const db = canais.map(mede), alto = Math.max(...db);
      // referência automática: acompanha o volume da rádio para o ponteiro usar a escala toda
      ref = alto > ref ? ref + (alto - ref) * Math.min(1, dt * 6) : Math.max(-45, ref - dt * .6);
      vu = db.map(d => d - ref + 1.5);
    } else if (tocando) {
      vu = [0, 1].map(i => -5 + 4 * Math.sin(t * 7.1 + i * .6) + 3 * Math.sin(t * 3.3 + i) + 1.5 * Math.sin(t * 12.7 + i * 2));
    }
    let mexeu = tocando;
    vu.forEach((v, i) => {
      const alvo = v < -40 ? REPOUSO : angulo(v);
      angs[i] += (alvo - angs[i]) * (1 - Math.exp(-dt / (alvo > angs[i] ? .07 : .16)));
      if (Math.abs(angs[i] - REPOUSO) > .2) mexeu = true;
      lados[i].ponteiros.forEach(p => p.setAttribute('transform', `rotate(${angs[i].toFixed(2)} 110 190)`));
      lados[i].leds.forEach(l => l.classList.toggle('acesa', angs[i] > angulo(0)));
    });
    nivel = Math.max(0, Math.min(1, ((angs[0] + angs[1]) / 2 + 42) / 70));
    if (mexeu) quadro = requestAnimationFrame(passo);
  }

  // os pequenos, no player, somem quando os grandes do rodapé estão na tela
  const grandes = document.querySelector('.pe .vus');
  new IntersectionObserver(([e]) => document.querySelector('.player').classList.toggle('sem-vu', e.isIntersecting), { rootMargin: '0px 0px -76px', threshold: .4 }).observe(grandes);

  return { prepara, liga, desliga, get nivel() { return nivel; }, get real() { return canais.length > 0; } };
})();
