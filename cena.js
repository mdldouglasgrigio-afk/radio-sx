'use strict';
/* Abertura em movimento: anima as luzes que já existem na foto do estúdio.
   As coordenadas são da foto original, 1792 x 1008. */
window.Cena = (() => {
  const W = 1792, H = 1008;
  // [x, y, raio] das luzes desfocadas ao fundo
  const CIDADE = [[1100, 95, 62], [795, 228, 40], [1042, 334, 40], [1275, 274, 40], [912, 216, 44], [930, 314, 42], [780, 364, 36], [1115, 257, 38], [1209, 208, 42], [938, 384, 36], [883, 311, 32], [812, 310, 34], [1092, 473, 36], [1120, 522, 70], [1000, 648, 40], [1136, 675, 34], [1755, 250, 75]];
  // fileira grande de botões, da esquerda para a direita
  const FILA = [[1025, 750], [1070, 745], [1104, 767], [1138, 777], [1170, 787], [1206, 795], [1243, 806], [1278, 815], [1316, 825], [1353, 835], [1388, 847], [1419, 852], [1465, 866], [1495, 872], [1536, 884], [1583, 897], [1612, 905], [1654, 918], [1705, 933], [1757, 948]];
  const FILA2 = [[1202, 708], [1267, 718], [1305, 725], [1340, 732], [1373, 739], [1405, 744], [1490, 757], [1532, 769], [1568, 777], [1600, 785], [1730, 808], [1756, 815], [1776, 818]];
  const AVULSOS = [[1650, 820], [1694, 828], [1730, 838], [1764, 845], [1562, 870], [1602, 880], [1640, 890], [1682, 902], [1730, 916], [985, 803], [1477, 954], [1332, 908], [1580, 987], [1608, 973]];
  const COLUNAS = [1235, 1268, 1298, 1340, 1362, 1393, 1468, 1510, 1545, 1576, 1616, 1645, 1683, 1718, 1748, 1782];

  const TAU = Math.PI * 2;
  const tela = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const limita = v => Math.max(0, Math.min(1, v));
  // número "sorteado", mas sempre igual para a mesma luz
  const sorte = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

  function bola(cor, cheio) {
    const c = tela(128, 128), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, `rgba(${cor},1)`); g.addColorStop(cheio ? .62 : .5, `rgba(${cor},${cheio ? .96 : .45})`); g.addColorStop(1, `rgba(${cor},0)`);
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    return c;
  }
  // recorta a própria luz da foto, com a borda suave
  function recorte(foto, [x, y, r]) {
    const c = tela(r * 2, r * 2), k = c.getContext('2d'), g = k.createRadialGradient(r, r, 0, r, r, r);
    k.drawImage(foto, x - r, y - r, r * 2, r * 2, 0, 0, r * 2, r * 2);
    g.addColorStop(0, '#000'); g.addColorStop(.6, '#000'); g.addColorStop(1, '#0000');
    k.globalCompositeOperation = 'destination-in'; k.fillStyle = g; k.fillRect(0, 0, r * 2, r * 2);
    return { x: x - r, y: y - r, d: r * 2, c };
  }

  // cor do ambiente em volta da luz: é o que aparece quando ela apaga
  function corEmVolta(dados, [x, y, r]) {
    const cores = [];
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * TAU, px = Math.round(x + Math.cos(a) * r), py = Math.round(y + Math.sin(a) * r);
      if (px < 0 || py < 0 || px >= W || py >= H) continue;
      const k = (py * W + px) * 4;
      cores.push([dados[k], dados[k + 1], dados[k + 2]]);
    }
    cores.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]);
    const m = cores.slice(4, 14);
    return [0, 1, 2].map(c => Math.round(m.reduce((t, q) => t + q[c], 0) / m.length)).join();
  }

  let ligada = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let quadro = 0, olho;

  function inicia() {
    cancelAnimationFrame(quadro);
    olho?.disconnect();
    const caixa = document.querySelector('.hero-cena');
    if (!caixa) return;
    const foto = caixa.querySelector('img'), cv = caixa.querySelector('canvas'), botao = document.querySelector('.anima');
    const x = cv.getContext('2d', { alpha: false });
    let pronta = false, visivel = true, t = 0, antes = 0, energia = .35;
    let cidade, fila, fila2, avulsos;
    const preto = bola('4,0,12'), sombra = bola('14,3,24', true), ambar = bola('255,168,40'), rosa = bola('255,47,154'), laranja = bola('255,110,50'), roxo = bola('120,40,255');
    const poeira = Array.from({ length: 26 }, (_, i) => ({ x: 620 + sorte(i) * 1170, y: sorte(i + 40) * H, r: 3 + sorte(i + 80) * 9, v: 8 + sorte(i + 120) * 16, f: sorte(i + 160) * TAU }));

    const brilho = (s, x0, y0, rx, ry, a) => { if (a > .01) { x.globalAlpha = limita(a); x.drawImage(s, x0 - rx, y0 - ry, rx * 2, ry * 2); } };
    // nivel 0 = apagada, .5 = como na foto, 1 = bem acesa
    const luz = (l, nivel, forca = 1) => {
      if (nivel < .5) { x.globalCompositeOperation = 'source-over'; brilho(l.sombra || sombra, l.x + l.d / 2, l.y + l.d / 2, l.d * .56, l.d * .56, (.5 - nivel) * 1.7 * forca); }
      else { x.globalCompositeOperation = 'lighter'; x.globalAlpha = limita((nivel - .5) * 1.8 * forca); x.drawImage(l.c, l.x, l.y); }
    };

    function desenha() {
      x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
      x.drawImage(foto, 0, 0, W, H);

      // luz da sala, lenta
      x.globalCompositeOperation = 'lighter';
      brilho(rosa, 1560 + Math.sin(t * .3) * 90, 150, 420, 330, .13 + .11 * Math.sin(t * .8));
      brilho(roxo, 960 + Math.sin(t * .22 + 2) * 160, 260, 460, 340, .15 + .12 * Math.sin(t * .55 + 1));
      brilho(laranja, 1240 + Math.sin(t * .27) * 200, 900, 620, 170, .09 + .08 * Math.sin(t * .9 + 2));

      // cidade: respira e, de vez em quando, uma luz apaga e volta
      cidade.forEach((l, i) => {
        const p = sorte(i + 7), ciclo = (t * (.10 + p * .08) + p * 5) % 1;
        const apaga = ciclo > .86 ? Math.sin((ciclo - .86) / .14 * Math.PI) : 0;
        luz(l, .56 + .32 * Math.sin(t * (.7 + p * 1.1) + p * TAU) - apaga * .75);
      });

      // mesa: uma onda corre pela fileira grande; as outras piscam em tempos diferentes
      const onda = (t * (5 + energia * 5)) % (fila.length + 7);
      fila.forEach((l, i) => { const d = Math.abs(i - onda); luz(l, .3 + .7 * Math.exp(-d * d / 5)); });
      fila2.forEach((l, i) => luz(l, .5 + .48 * Math.sin(t * 2.6 - i * .75)));
      avulsos.forEach((l, i) => { const p = sorte(i + 30); luz(l, limita(.5 + 1.1 * Math.sin(t * (1.6 + p * 2.2) + p * TAU))); });

      // medidores de som
      COLUNAS.forEach((cx, i) => {
        const topo = 614 + (cx - 1235) * .13, base = 684 + (cx - 1235) * .165, p = sorte(i + 60);
        const nivel = limita(.16 + energia * (.5 + .28 * Math.sin(t * (3.1 + p * 2.4) + p * 9) + .24 * Math.sin(t * (5.3 + p * 1.9) + i)));
        const n = 9, acesos = nivel * n;
        for (let k = 0; k < n; k++) {
          const y = base - (base - topo) * (k + .5) / n, a = limita(acesos - k);
          if (a < 1) { x.globalCompositeOperation = 'source-over'; brilho(preto, cx, y, 15, 8, (1 - a) * .55); }
          if (a > 0) { x.globalCompositeOperation = 'lighter'; brilho(k > 6 ? rosa : ambar, cx, y, 13, 6.5, a * .8); }
        }
      });

      // partículas no ar
      x.globalCompositeOperation = 'lighter';
      poeira.forEach((q, i) => {
        const y = ((q.y - t * q.v) % H + H) % H, borda = Math.min(1, y / 160, (H - y) / 160);
        brilho(i % 3 ? laranja : rosa, q.x + Math.sin(t * .4 + q.f) * 34, y, q.r, q.r, borda * (.3 + .22 * Math.sin(t * 1.3 + q.f)));
      });
      x.globalAlpha = 1;
    }

    function passo(agora) {
      if (!cv.isConnected) return;
      quadro = requestAnimationFrame(passo);
      if (agora - antes < 30) return; // cerca de 30 quadros por segundo
      const dt = Math.min(.1, (agora - antes) / 1000); antes = agora;
      const alvo = document.body.classList.contains('tocando') ? .3 + Som.nivel : .45;
      energia += (alvo - energia) * Math.min(1, dt * 8);
      t += dt;
      desenha();
    }
    function atualiza() {
      cancelAnimationFrame(quadro);
      caixa.classList.toggle('parada', !ligada);
      botao.textContent = ligada ? 'Pausar animação' : 'Animar fundo';
      if (pronta && ligada && visivel) { cv.classList.add('viva'); quadro = requestAnimationFrame(passo); }
    }
    botao.hidden = false;
    botao.addEventListener('click', () => { ligada = !ligada; atualiza(); });
    olho = new IntersectionObserver(([e]) => { visivel = e.isIntersecting; atualiza(); });
    olho.observe(caixa);
    atualiza();
    foto.decode().then(() => {
      const corta = r => l => recorte(foto, [l[0], l[1], l[2] || r]);
      const copia = tela(W, H).getContext('2d', { willReadFrequently: true });
      copia.drawImage(foto, 0, 0, W, H);
      const dados = copia.getImageData(0, 0, W, H).data;
      cidade = CIDADE.map(l => ({ ...recorte(foto, l), sombra: bola(corEmVolta(dados, l), true) })); fila = FILA.map(corta(25)); fila2 = FILA2.map(corta(22)); avulsos = AVULSOS.map(corta(22));
      pronta = true; atualiza();
    }).catch(() => { botao.hidden = true; }); // sem a imagem, não há o que animar
  }
  return { inicia };
})();
