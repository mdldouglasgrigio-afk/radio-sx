'use strict';
const D = JSON.parse(document.getElementById('dados').textContent);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, classe, texto) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texto != null) e.textContent = texto; return e; };

/* ---------- grade: sempre no horário de Brasília ---------- */
const relogio = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const minutos = h => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
const agoraMin = () => minutos(relogio.format(new Date()));
function indiceEm(m) {
  return D.grade.findIndex(p => {
    const i = minutos(p.inicio), f = minutos(p.fim) || 1440;
    return i < f ? m >= i && m < f : m >= i || m < f;
  });
}
function andamento(p, m) {
  const i = minutos(p.inicio), dur = (minutos(p.fim) - i + 1440) % 1440 || 1440;
  return ((m - i + 1440) % 1440) / dur;
}

function pintaGrade() {
  const m = agoraMin(), i = indiceEm(m), p = D.grade[i];
  if (!p) return;
  $$('[data-nome]').forEach(e => { e.textContent = p.nome; });
  $$('[data-agora]').forEach(e => { e.textContent = `No ar: ${p.nome}, até ${p.fim}`; });
  $$('[data-prog]').forEach(li => {
    const on = +li.dataset.prog === i;
    li.classList.toggle('no-ar', on);
    $('.tag', li).hidden = !on;
  });
  const caixa = $('[data-proximos]');
  if (caixa) {
    const atual = el('div', 'atual'), anda = el('div', 'anda'), barra = el('i');
    barra.style.width = `${(andamento(p, m) * 100).toFixed(1)}%`;
    anda.append(barra);
    atual.append(el('p', 'quando', `Agora, até ${p.fim}`), el('h3', '', p.nome), el('p', 'estilo', p.estilo), el('p', '', p.texto), anda);
    const fila = el('ol', 'fila');
    for (let k = 1; k <= 3; k++) {
      const q = D.grade[(i + k) % D.grade.length], li = el('li'), info = el('div');
      if (k === 1) info.append(el('p', 'quando', 'A seguir'));
      info.append(el('h3', '', q.nome), el('p', '', q.estilo));
      li.append(el('time', '', q.inicio), info);
      fila.append(li);
    }
    caixa.replaceChildren(atual, fila);
  }
  midia(p);
}

/* ---------- player ---------- */
const audio = $('audio');
const ICONE = { play: 'M8 5l11 7-11 7z', pausa: 'M6 5h4v14H6zM14 5h4v14h-4z' };
let estado = 'parado';

function midia(p) {
  if (!('mediaSession' in navigator) || !window.MediaMetadata) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: p.nome, artist: 'Rádio SX', album: 'Ao vivo',
    artwork: [{ src: new URL('icone.png', location.href).href, sizes: '512x512', type: 'image/png' }],
  });
}

function muda(novo) {
  estado = novo;
  if (novo === 'tocando') Som.liga(audio); else Som.desliga();
  pintaPlayer();
}
function pintaPlayer() {
  const ativo = estado === 'tocando' || estado === 'conectando';
  document.body.classList.toggle('tocando', estado === 'tocando');
  document.body.classList.toggle('conectando', estado === 'conectando');
  document.body.classList.toggle('com-erro', estado === 'erro');
  $$('[data-ico]').forEach(e => e.setAttribute('d', ativo ? ICONE.pausa : ICONE.play));
  const acao = ativo ? 'Pausar' : estado === 'erro' ? 'Tentar de novo' : 'Ouvir ao vivo';
  $$('[data-rotulo]').forEach(e => { e.textContent = estado === 'conectando' ? 'Conectando...' : acao; });
  $('.player [data-play]').setAttribute('aria-label', acao);
  $('[data-estado]').textContent = { parado: 'Ao vivo, 24h', conectando: 'Conectando...', tocando: 'Tocando ao vivo', erro: 'Não foi possível conectar. Tentar de novo' }[estado];
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = estado === 'tocando' ? 'playing' : estado === 'parado' ? 'none' : 'paused';
}
function solta() { audio.pause(); audio.removeAttribute('src'); audio.load(); }
function falhou() { if (estado === 'parado' || estado === 'erro') return; muda('erro'); solta(); }
let semLeitura = false, tentativas = 0, abriu = false, ultimo = 0, andou = 0;
function toca() { tentativas = 0; Som.prepara(); conecta(); }
function conecta() {
  muda('conectando');
  abriu = false; ultimo = 0; andou = performance.now();
  // permite ler o som para os medidores; se o servidor recusar, toca sem a leitura
  if (semLeitura) audio.removeAttribute('crossorigin'); else audio.crossOrigin = 'anonymous';
  audio.src = D.streaming; // recarrega para voltar sempre ao vivo, sem atraso
  audio.play().catch(e => { if (e.name === 'NotAllowedError') falhou(); }); // os outros erros chegam no evento 'error'
}
// Às vezes o servidor abre a conexão e o som não anda. Só vale "tocando" se o tempo avança; se travar, reconecta.
function vigia() {
  if (estado !== 'conectando' && estado !== 'tocando') return;
  const agora = performance.now();
  if (audio.currentTime > ultimo + .05) {
    ultimo = audio.currentTime; andou = agora;
    if (ultimo > 20) tentativas = 0;
    if (estado === 'conectando') muda('tocando');
  } else if (agora - andou > (estado === 'tocando' ? 8000 : abriu ? 3500 : 12000)) {
    if (++tentativas > 3) falhou(); else conecta();
  }
}
setInterval(vigia, 250);
function para() { muda('parado'); solta(); }

audio.volume = 0.9;
audio.addEventListener('playing', () => { if (!abriu) { abriu = true; andou = performance.now(); } });
audio.addEventListener('waiting', () => { if (estado === 'tocando') muda('conectando'); });
audio.addEventListener('error', () => {
  if (estado === 'conectando' && !semLeitura) { semLeitura = true; conecta(); } else falhou();
});
audio.addEventListener('ended', falhou);
audio.addEventListener('pause', () => { if (estado === 'tocando') para(); }); // pausa vinda do sistema
$('.volume input').addEventListener('input', e => { audio.volume = +e.target.value; });
if ('mediaSession' in navigator) {
  navigator.mediaSession.setActionHandler('play', toca);
  navigator.mediaSession.setActionHandler('pause', para);
}

/* ---------- formulário ---------- */
const EXEMPLO = {
  pedido: 'Qual música você quer ouvir? Para quem é?',
  recado: 'Para quem é o recado? O que a gente fala no ar?',
  anuncio: 'Conte sobre a sua marca e o que você quer divulgar.',
  evento: 'Qual é a data, a cidade e o tipo de evento?',
};
function preparaForm() {
  const f = $('#contato');
  if (!f) return;
  const pedido = new URLSearchParams(location.search).get('assunto');
  if (Object.hasOwn(EXEMPLO, pedido || '')) f.assunto.value = pedido;
  const ajusta = () => {
    const anuncio = f.assunto.value === 'anuncio';
    f.email.required = anuncio;
    $('#l-email').textContent = anuncio ? 'E-mail' : 'E-mail (opcional)';
    f.mensagem.placeholder = EXEMPLO[f.assunto.value];
    if (!anuncio && !f.email.value) erro(f.email, '');
  };
  f.assunto.addEventListener('change', ajusta);
  f.addEventListener('input', e => { if (e.target.getAttribute('aria-invalid')) valida(e.target); });
  f.addEventListener('submit', envia);
  ajusta();
}
function erro(campo, texto) {
  const alvo = $(`#e-${campo.name}`);
  if (!alvo) return;
  alvo.textContent = texto;
  if (texto) campo.setAttribute('aria-invalid', 'true'); else campo.removeAttribute('aria-invalid');
}
function valida(c) {
  const v = c.value.trim();
  let t = '';
  if (c.required && !v) t = { nome: 'Escreva o seu nome.', email: 'Escreva o seu e-mail para a rádio responder.', mensagem: 'Escreva a sua mensagem.' }[c.name];
  else if (c.name === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) t = 'Confira o e-mail. Exemplo: nome@email.com';
  erro(c, t);
  return !t;
}
async function envia(e) {
  e.preventDefault();
  const f = e.target, botao = $('[type=submit]', f), aviso = $('#aviso');
  const diz = (t, c = '') => { aviso.textContent = t; aviso.className = `aviso ${c}`; };
  const ruins = [f.nome, f.email, f.mensagem].filter(c => !valida(c));
  if (ruins.length) { diz(''); ruins[0].focus(); return; }
  if (f.site.value) return;
  const assunto = f.assunto.selectedOptions[0].text;
  const dados = { assunto, nome: f.nome.value.trim(), telefone: f.telefone.value.trim(), email: f.email.value.trim(), mensagem: f.mensagem.value.trim() };

  if (D.formulario) {
    botao.disabled = true; botao.textContent = 'Enviando...'; diz('');
    try {
      const r = await fetch(D.formulario, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(dados) });
      if (!r.ok) throw new Error(r.status);
      const a = f.assunto.value; f.reset(); f.assunto.value = a;
      diz('Mensagem enviada. Valeu por falar com a SX!', 'bom');
    } catch { diz('A mensagem não foi enviada. Confira a sua internet e tente de novo. O que você escreveu continua aqui.', 'ruim'); }
    botao.disabled = false; botao.textContent = 'Enviar mensagem';
  } else if (D.whatsapp) {
    const t = [`${assunto} pelo site`, `Nome: ${dados.nome}`, dados.telefone && `Telefone: ${dados.telefone}`, dados.email && `E-mail: ${dados.email}`, `Mensagem: ${dados.mensagem}`].filter(Boolean).join('\n');
    window.open(`https://wa.me/${D.whatsapp}?text=${encodeURIComponent(t)}`, '_blank', 'noopener');
    diz('Abrimos o WhatsApp com a sua mensagem. Confirme o envio por lá.', 'bom');
  } else {
    diz('O envio ainda não está ligado neste site, então a mensagem não foi enviada. O que você escreveu continua aqui.', 'ruim');
  }
}

/* ---------- menu ---------- */
const menu = $('#menu'), abre = $('.abre');
function alterna(on) { menu.classList.toggle('aberto', on); abre.setAttribute('aria-expanded', on); abre.textContent = on ? 'Fechar' : 'Menu'; }
abre.addEventListener('click', () => alterna(!menu.classList.contains('aberto')));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('aberto')) { alterna(false); abre.focus(); } });

/* ---------- troca de página sem parar o som ---------- */
let vez = 0, aqui = location.pathname + location.search;
async function vai(destino, voltar) {
  const n = ++vez;
  try {
    const r = await fetch(destino);
    if (!r.ok) throw new Error(r.status);
    const nova = new DOMParser().parseFromString(await r.text(), 'text/html');
    if (n !== vez) return;
    if (!voltar) history.pushState(null, '', destino);
    aqui = location.pathname + location.search;
    $('main').replaceWith(document.adoptNode($('main', nova)));
    document.title = nova.title;
    for (const s of ['meta[name=description]', 'meta[property="og:title"]', 'meta[property="og:description"]', 'meta[property="og:url"]']) {
      const a = $(s), b = $(s, nova); if (a && b) a.content = b.content;
    }
    const c = $('link[rel=canonical]'), c2 = $('link[rel=canonical]', nova);
    if (c && c2) c.href = c2.href;
    const atuais = $$('#menu a', nova);
    $$('#menu a').forEach((a, i) => { if (atuais[i].hasAttribute('aria-current')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    alterna(false);
    inicia();
    if (!voltar) scrollTo(0, 0);
    $('main h1')?.focus({ preventScroll: true });
  } catch { location.href = destino; }
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-play]')) { estado === 'tocando' || estado === 'conectando' ? para() : toca(); return; }
  const a = e.target.closest('a[href]');
  if (a?.matches('[data-live]') && (estado === 'tocando' || estado === 'conectando')) para(); // não mistura a rádio com o som da live
  if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.origin !== location.origin) return;
  if (a.getAttribute('href').startsWith('#')) return;
  e.preventDefault();
  vai(a.href);
});
addEventListener('popstate', () => { if (location.pathname + location.search !== aqui) vai(location.href, true); });

function inicia() { pintaGrade(); pintaPlayer(); preparaForm(); Cena.inicia(); }
inicia();
setInterval(pintaGrade, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) pintaGrade(); });
