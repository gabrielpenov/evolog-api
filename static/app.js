// ---------- Dados fixos ----------
const STATS = ['forca', 'destreza', 'vitalidade', 'sabedoria', 'foco', 'garra'];
const STATS_HABITO = ['forca', 'destreza', 'vitalidade', 'sabedoria', 'foco'];
const NOME = { forca: 'Força', destreza: 'Destreza', vitalidade: 'Vitalidade', sabedoria: 'Sabedoria', foco: 'Foco', garra: 'Garra' };
const SOBE_COM = {
  forca: 'Treino de força: musculação, calistenia, pilates.',
  destreza: 'Movimento: corrida, bike, escalada, esportes.',
  vitalidade: 'Cuidar do corpo: dormir bem, comer direito, beber água.',
  sabedoria: 'Aprender: ler, estudar, fazer um curso.',
  foco: 'Concentração: meditar, trabalhar sem distração, largar o celular.',
  garra: 'Não tem hábito próprio. Sobe todo dia em que você marca qualquer hábito.',
};
const PERGUNTAS = {
  forca: 'Quantas vezes por semana você faz treino de força?',
  destreza: 'Quantas vezes por semana você corre, pedala ou pratica algum esporte?',
  vitalidade: 'Em quantos dias da semana você dorme bem e come direito?',
  sabedoria: 'Quantas vezes por semana você lê ou estuda algo?',
  foco: 'Quantas vezes por semana você medita ou trabalha sem distração?',
  garra: 'Em quantos dias da semana você cumpre o que planejou?',
};
const OPCOES = [['Nunca', 5], ['1 a 2 vezes', 15], ['3 a 4 vezes', 25], ['Quase todo dia', 35]];
const IDEIAS = [['Treino do Saitama', 'forca'], ['Corrida', 'destreza'], ['Dormir 8h', 'vitalidade'], ['Leitura', 'sabedoria'], ['Meditar', 'foco']];
const FASES = ['Começo', 'Em movimento', 'Disciplinado', 'Forte', 'Lendário'];
const MINIMO_FASE = [0, 40, 100, 200, 350];
const DIF = ['', 'Leve', 'Tranquilo', 'Médio', 'Puxado', 'Brutal'];
const DIAS_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const LEMBRETES = ['08:00', '12:00', '19:00', '21:00'];

// ---------- Estado da interface ----------
const estado = {
  painel: null,
  tela: 'carregando',
  passo: 0,
  revendo: false,
  aba: 'hoje',
  q: 0,
  respostas: {},
  escolhida: null,
  folha: null,
  estouro: null,
  animar: true,
};

let ocupado = false;
const $tela = document.getElementById('tela');
const $abas = document.getElementById('abas');
const $folha = document.getElementById('folha');
const aberturaHTML = document.getElementById('abertura').outerHTML;

// ---------- Datas (com "pular pra amanhã" das ferramentas de teste) ----------
// O servidor diz se o modo de teste está ligado. Fora dele, o app sempre usa o dia de hoje.
let modoTeste = null;
const offset = () => (modoTeste ? Number(localStorage.getItem('evolog-offset') || 0) : 0);
function hojeISO() {
  const d = new Date();
  d.setDate(d.getDate() + offset());
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const paraData = (iso) => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d); };

// ---------- Conversa com a API ----------
async function api(metodo, caminho, corpo) {
  const separador = caminho.includes('?') ? '&' : '?';
  const resposta = await fetch(`${caminho}${separador}data=${hojeISO()}`, {
    method: metodo,
    headers: corpo ? { 'Content-Type': 'application/json' } : {},
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  if (!resposta.ok) throw new Error(`${metodo} ${caminho}: ${resposta.status}`);
  return resposta.status === 204 ? null : resposta.json();
}
async function carregar() {
  if (modoTeste === null) {
    const status = await (await fetch('/api/status')).json();
    modoTeste = status.modo_teste === true;
  }
  estado.painel = await api('GET', '/api/painel');
}

// ---------- Ajudantes ----------
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const icone = (d) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const IC = {
  voltar: '<path d="M15 5l-7 7 7 7"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  mais3: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  queda: '<path d="M3 7l6 6 4-4 8 8"/><path d="M21 11v6h-6"/>',
  chama: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 1.7 1.2 2.7 2.5 3 0-3-1-5.5 0-8z" fill="#FF5A1F" stroke="#FF5A1F"/>',
};

function radar(valores, inicio, max, legendaClara) {
  const cx = 170, cy = 150, r = 100, lr = 122;
  const ang = (i) => ((-90 + 60 * i) * Math.PI) / 180;
  const pontos = (v) => STATS.map((s, i) => {
    const k = Math.max(0.04, Math.min(1, v[s] / max));
    return `${(cx + r * k * Math.cos(ang(i))).toFixed(1)},${(cy + r * k * Math.sin(ang(i))).toFixed(1)}`;
  }).join(' ');
  const anel = (k) => STATS.map((s, i) => `${(cx + r * k * Math.cos(ang(i))).toFixed(1)},${(cy + r * k * Math.sin(ang(i))).toFixed(1)}`).join(' ');
  const eixos = STATS.map((s, i) => `M${cx} ${cy} L${(cx + r * Math.cos(ang(i))).toFixed(1)} ${(cy + r * Math.sin(ang(i))).toFixed(1)}`).join(' ');
  const rotulos = STATS.map((s, i) => {
    const x = (cx + lr * Math.cos(ang(i))).toFixed(1), y = cy + lr * Math.sin(ang(i)) - 4;
    const cor = s === 'garra' ? '#FF5A1F' : (legendaClara ? '#FFFFFF' : '#000000');
    return `<text x="${x}" y="${y.toFixed(1)}" text-anchor="middle" font-size="12" fill="#BDBAB2" font-family="Barlow, Arial, sans-serif">${NOME[s]}</text>
      <text x="${x}" y="${(y + 16).toFixed(1)}" text-anchor="middle" font-size="17" font-weight="800" fill="${cor}" font-family="Barlow Condensed, Arial Narrow, sans-serif">${valores[s]}</text>`;
  }).join('');
  const aria = STATS.map((s) => `${NOME[s]} ${valores[s]}`).join(', ');
  return `<svg class="radar" viewBox="0 0 340 300" role="img" aria-label="Gráfico radar: ${aria}">
    ${[1, .75, .5, .25].map((k, j) => `<polygon points="${anel(k)}" fill="none" stroke="${j ? '#262626' : '#333'}" stroke-width="1"/>`).join('')}
    <path d="${eixos}" stroke="#262626" stroke-width="1"/>
    ${inicio ? `<polygon points="${pontos(inicio)}" fill="none" stroke="#8A877F" stroke-width="1.5" stroke-dasharray="4 4" stroke-linejoin="round"/>` : ''}
    <polygon class="radar-forma" points="${pontos(valores)}" fill="rgba(255,90,31,.32)" stroke="#FF5A1F" stroke-width="2.5" stroke-linejoin="round"/>
    ${rotulos}
  </svg>`;
}
const escala = (...grupos) => Math.max(50, Math.ceil(Math.max(...grupos.flatMap((g) => STATS.map((s) => g[s]))) * 1.15 / 10) * 10);

// ---------- Apresentação: 4 passos com mini-demos ----------
const PASSOS = [
  ['Marque o que você fez', 'Treinou, leu, dormiu bem? Um toque e o hábito vira ponto no stat dele.'],
  ['Seus stats sobem', 'Cada stat cresce com os hábitos dele, então cada pessoa tem um formato. O gráfico mostra no que você está ficando bom.'],
  ['Qualquer hábito salva o dia', 'Fez pelo menos um? Dia salvo. Sumiu? Os stats caem devagar, e o app te avisa antes.'],
];

function demo(passo) {
  if (passo === 0) {
    return `<div style="width:290px;display:flex;flex-direction:column;gap:40px">
      <div class="d-card">
        <div class="d-check"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><div class="d-dedo"></div></div>
        <div><div style="font-size:17px;font-weight:600">Corrida</div><div style="font-size:13px;font-weight:600;color:var(--cinza-texto);margin-top:4px">Destreza</div></div>
        <div class="d-chip">+3 Destreza</div>
      </div>
      <div class="pilha" style="gap:8px"><div style="font-size:15px;font-weight:700">Destreza</div><div class="d-barra"><i></i></div></div>
    </div>`;
  }
  if (passo === 1) {
    // O radar se transforma entre perfis diferentes: cada pessoa tem um formato.
    const cx = 170, cy = 150, r = 100;
    const perfis = [
      ['Quem está começando', [0.45, 0.4, 0.5, 0.4, 0.45, 0.5]],
      ['Quem corre muito', [0.45, 0.95, 0.7, 0.35, 0.4, 0.75]],
      ['Quem estuda muito', [0.3, 0.35, 0.55, 0.95, 0.85, 0.7]],
      ['Quem treina força', [0.95, 0.6, 0.75, 0.4, 0.5, 0.8]],
      ['Quem faz de tudo', [0.85, 0.8, 0.85, 0.8, 0.85, 0.95]],
    ];
    const ang = (i) => ((-90 + 60 * i) * Math.PI) / 180;
    const anel = (k, f) => STATS.map((s, i) => `${(cx + r * k * (f ? f[i] : 1) * Math.cos(ang(i))).toFixed(1)},${(cy + r * k * (f ? f[i] : 1) * Math.sin(ang(i))).toFixed(1)}`).join(' ');
    const formas = perfis.map(([, f]) => anel(1, f));
    const valores = formas.flatMap((f) => [f, f]).concat(formas[0]);
    const tempos = '0;.12;.2;.32;.4;.52;.6;.72;.8;.92;1';
    const curvas = Array.from({ length: 10 }, (_, i) => (i % 2 ? '.65 0 .35 1' : '0 0 1 1')).join(';');
    const legendas = perfis.map(([nome], k) => {
      const vis = k === 0 ? ['1;0;1', '0;.16;.96'] : ['0;1;0', `0;${(k * 0.2 - 0.04).toFixed(2)};${(k * 0.2 + 0.16).toFixed(2)}`];
      return `<text x="170" y="324" text-anchor="middle" font-size="17" font-weight="700" fill="#000" font-family="Barlow, Arial, sans-serif" opacity="${k === 0 ? 1 : 0}">${nome}<animate attributeName="opacity" dur="10s" repeatCount="indefinite" calcMode="discrete" values="${vis[0]}" keyTimes="${vis[1]}"/></text>`;
    }).join('');
    const rotulos = STATS.map((s, i) => `<text x="${(cx + 124 * Math.cos(ang(i))).toFixed(1)}" y="${(cy + 124 * Math.sin(ang(i)) + 4).toFixed(1)}" text-anchor="middle" font-size="13" font-weight="600" fill="#5F5C55" font-family="Barlow, Arial, sans-serif">${NOME[s]}</text>`).join('');
    return `<svg viewBox="0 0 340 336" style="width:100%;max-width:310px" role="img" aria-label="Gráfico de stats mudando de formato conforme o perfil de cada pessoa">
      <polygon points="${anel(1)}" fill="none" stroke="#CFCCC3" stroke-width="1.5"/><polygon points="${anel(.66)}" fill="none" stroke="#DDDAD2"/><polygon points="${anel(.33)}" fill="none" stroke="#DDDAD2"/>
      <polygon points="${formas[0]}" fill="rgba(255,90,31,.35)" stroke="#FF5A1F" stroke-width="3" stroke-linejoin="round">
        <animate attributeName="points" dur="10s" repeatCount="indefinite" values="${valores.join(';')}" keyTimes="${tempos}" calcMode="spline" keySplines="${curvas}"/>
      </polygon>${rotulos}${legendas}</svg>`;
  }
  if (passo === 2) {
    return `<div class="pilha" style="align-items:center;gap:26px">
      <div class="d-dias">${'DSTQQSS'.split('').map((l, i) => `<div>${l}<b style="animation-delay:${(i * 0.22).toFixed(2)}s">${i + 1}</b></div>`).join('')}</div>
      <span class="chip preto" style="font-size:15px;padding:10px 16px"><svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">${IC.chama}</svg>1 hábito por dia mantém a sequência</span>
    </div>`;
  }
  return '';
}

function telaApresentacao() {
  const [titulo, texto] = PASSOS[estado.passo];
  return `<div class="apres">
    <div class="apres-topo"><button data-acao="pular">${estado.revendo ? 'Fechar' : 'Pular'}</button></div>
    <div class="apres entra" style="gap:22px">
      <div class="demo" role="img" aria-label="Demonstração: ${titulo}">${demo(estado.passo)}</div>
      <div class="pilha" style="gap:10px"><h1 class="titulo" style="font-size:42px">${titulo}</h1><p class="texto">${texto}</p></div>
    </div>
    <div class="pilha" style="gap:16px">
      <div class="pontos">${PASSOS.map((p, i) => `<button data-acao="passo" data-i="${i}" aria-label="Passo ${i + 1} de ${PASSOS.length}" aria-current="${estado.passo === i ? 'step' : 'false'}"><span></span></button>`).join('')}</div>
      <button class="btn" data-acao="proximo-passo">${estado.passo < PASSOS.length - 1 ? 'Próximo' : (estado.revendo ? 'Entendi' : 'Começar')}</button>
    </div>
  </div>`;
}

// ---------- Telas do primeiro uso ----------
function telaIntro() {
  return `<div class="pilha entra" style="flex:1;min-height:0">
    <button class="btn-voltar" data-acao="voltar-apresentacao" aria-label="Voltar">${icone(IC.voltar)}</button>
    <h1 class="titulo">O que sobe cada stat</h1>
    <div class="pilha" style="gap:8px;overflow-y:auto;flex:1;min-height:0;padding-bottom:8px">
      ${STATS.map((s) => `<div class="stat-intro ${s === 'garra' ? 'garra' : ''}"><b>${NOME[s]}</b><span>${SOBE_COM[s]}</span></div>`).join('')}
    </div>
    <button class="btn" data-acao="comecar-quiz">Medir meu ponto de partida</button>
  </div>`;
}

function telaQuiz() {
  const stat = STATS[estado.q];
  return `<div class="pilha" style="flex:1;gap:24px">
    <div style="display:flex;align-items:center;gap:14px">
      <button class="btn-voltar" data-acao="voltar-quiz" aria-label="Voltar">${icone(IC.voltar)}</button>
      <div class="progresso-quiz" aria-label="Pergunta ${estado.q + 1} de 6">${STATS.map((s, i) => `<i class="${i <= estado.q ? 'on' : ''}"></i>`).join('')}</div>
    </div>
    <div class="pilha entra" style="margin-top:24px" key="${estado.q}">
      <div class="sub" style="font-weight:700">${estado.q + 1} de 6 · ${NOME[stat]}</div>
      <h2 class="titulo" style="font-size:36px;line-height:1.02;font-weight:700">${PERGUNTAS[stat]}</h2>
    </div>
    <div class="pilha" style="margin-top:auto;gap:10px">
      ${OPCOES.map(([rotulo, valor], i) => `<button class="opcao ${estado.escolhida === i ? 'escolhida' : ''}" data-acao="opcao" data-i="${i}" data-valor="${valor}">${rotulo}</button>`).join('')}
    </div>
  </div>`;
}

function telaResultado() {
  const r = estado.respostas;
  return `<div class="pilha entra" style="flex:1;gap:18px">
    <h1 class="titulo">Seu ponto de partida</h1>
    <p class="texto">Isso é você hoje. Daqui pra frente, quem mexe nesse gráfico são os seus hábitos.</p>
    <div class="card-preto radar-card">${radar(r, null, escala(r), true)}</div>
    <button class="btn" style="margin-top:auto" data-acao="montar">Montar meus hábitos</button>
  </div>`;
}

// ---------- Abas do app ----------
function abaHoje() {
  const p = estado.painel;
  const d = paraData(p.data);
  const feitos = p.habitos.filter((h) => h.feito).length;
  const total = p.habitos.length;
  const missaoHabito = p.missao && p.habitos.find((h) => h.stat === p.missao);
  return `<div class="pilha ${estado.animar ? 'fade' : ''}" style="gap:16px">
    <div class="cabeca-linha" style="margin-bottom:6px">
      <div class="cabeca" style="margin:0"><div class="sub">${DIAS_SEMANA[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}</div><h1 class="titulo">Hoje</h1></div>
      <button class="btn-icone" data-acao="novo" aria-label="Novo hábito">${icone(IC.mais)}</button>
    </div>
    ${total ? `<div class="card progresso-dia">
      <div class="pilha" style="flex:1;gap:8px;min-width:0">
        <div style="font-size:14px"><b>${p.dia_salvo ? 'Dia salvo' : 'Marque 1 hábito pra salvar o dia'}</b> <span style="color:var(--cinza-texto)">${feitos} de ${total} feitos</span></div>
        <div class="barra" id="barra-dia"><i style="width:${total ? Math.round((feitos / total) * 100) : 0}%"></i></div>
      </div>
      <span class="chip preto"><svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">${IC.chama}</svg>${p.sequencia} ${p.sequencia === 1 ? 'dia' : 'dias'}</span>
    </div>` : ''}
    ${missaoHabito ? `<div class="missao">
      <div class="selo">2x</div>
      <div><div style="font-size:13px;font-weight:700">Missão do dia</div>
      <div class="titulo-card">${NOME[p.missao]} vale o dobro</div>
      <div style="font-size:13px">${esc(missaoHabito.nome)} dá +${missaoHabito.dificuldade * 2} em vez de +${missaoHabito.dificuldade} hoje.</div></div>
    </div>` : ''}
    ${p.avisos.map((a) => `<div class="aviso">
      <div class="selo">${icone(IC.queda)}</div>
      <div><div class="titulo-card">${a.titulo}</div><p>${esc(a.texto)}</p></div>
    </div>`).join('')}
    ${total ? '' : `<div class="vazio">
      <div class="pilha" style="gap:8px"><h2 class="titulo" style="font-size:30px;font-weight:700">Comece pelo primeiro hábito</h2>
      <p class="texto" style="font-size:15px">Escolha algo que você já quer fazer toda semana e diga qual stat ele treina. Toda vez que marcar, esse stat sobe.</p></div>
      <button class="btn" style="height:52px" data-acao="novo">Criar hábito</button>
      <div class="pilha" style="gap:10px"><div class="nota" style="font-weight:600">Ou comece por uma ideia</div>
      <div class="ideias">${IDEIAS.map(([n, s]) => `<button class="ideia" data-acao="ideia" data-nome="${n}" data-stat="${s}">${n}</button>`).join('')}</div></div>
    </div>`}
    <div class="pilha" style="gap:10px">
      ${p.habitos.map((h) => `<div class="habito ${h.feito ? 'feito' : ''} ${estado.estouro?.id === h.id ? 'agora' : ''}">
        <button class="marcar" data-acao="marcar" data-id="${h.id}" aria-pressed="${h.feito}" aria-label="${esc(h.nome)}, ${NOME[h.stat]}, dificuldade ${h.dificuldade}. ${h.feito ? 'Feito hoje' : 'Não feito hoje'}">
          <span class="check"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>
          <span style="min-width:0"><div class="nome">${esc(h.nome)}</div>
          <div class="meta">${NOME[h.stat]} <span class="pips">${[1, 2, 3, 4, 5].map((n) => `<i class="${n <= h.dificuldade ? 'on' : ''}"></i>`).join('')}</span></div></span>
        </button>
        <button class="editar" data-acao="editar" data-id="${h.id}" aria-label="Editar ${esc(h.nome)}">${icone(IC.mais3)}</button>
        ${estado.estouro?.id === h.id ? `<div class="estouro" aria-hidden="true">${estado.estouro.texto}</div>` : ''}
      </div>`).join('')}
    </div>
    ${total ? '<p class="nota">Toque no hábito pra marcar ou desmarcar. Os três pontinhos editam.</p>' : ''}
  </div>`;
}

function abaSkills() {
  const p = estado.painel;
  const max = escala(p.stats, p.ponto_de_partida);
  const declinio = Object.fromEntries(p.avisos.filter((a) => a.titulo.includes('declínio')).map((a) => [a.stat, a.texto.split('.')[0]]));
  return `<div class="pilha ${estado.animar ? 'fade' : ''}" style="gap:18px">
    <div class="cabeca" style="margin:0"><div class="sub">Seus stats agora</div><h1 class="titulo">Skills</h1></div>
    <div class="card-preto radar-card">${radar(p.stats, p.ponto_de_partida, max, true)}
      <div class="legenda"><span><i style="width:14px;height:3px;background:#FF5A1F;border-radius:2px"></i>Agora</span><span><i style="width:14px;border-top:2px dashed #8A877F"></i>Ponto de partida</span></div>
    </div>
    <div class="card" style="padding:4px 16px">
      ${STATS.map((s, i) => {
        const nomes = p.habitos.filter((h) => h.stat === s).map((h) => esc(h.nome));
        const sub = s === 'garra' ? 'Sobe com a constância, não com um hábito'
          : declinio[s] ? `Em declínio: ${declinio[s]}`
          : p.missao === s ? 'Vale o dobro hoje'
          : nomes.length ? nomes.join(', ') : 'Nenhum hábito ainda';
        const pct = Math.max(3, Math.min(100, Math.round((p.stats[s] / max) * 100)));
        return `<div class="stat-linha">
          <div class="stat-topo">
            <div style="min-width:0"><div style="font-size:16px;font-weight:700">${NOME[s]}</div><div class="nota" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${sub}</div></div>
            <div style="display:flex;align-items:center;gap:8px;flex:none">${p.ganho_hoje[s] ? `<span class="ganho">+${p.ganho_hoje[s]}</span>` : ''}<span class="placar" style="font-size:32px">${p.stats[s]}</span></div>
          </div>
          <div class="barra" style="height:6px"><i style="width:${pct}%;animation-delay:${i * 60}ms;background:${s === 'garra' ? '#000' : '#FF5A1F'}"></i></div>
        </div>`;
      }).join('')}
    </div>
    <p class="nota">Um stat cai devagar depois de 3 dias sem o hábito dele. Garra cai mais rápido. Nenhum fica abaixo do seu ponto de partida.</p>
  </div>`;
}

function abaCalendario() {
  const p = estado.painel;
  const hoje = paraData(p.data);
  const ativos = new Set(p.dias_ativos);
  const ano = hoje.getFullYear(), mes = hoje.getMonth();
  const vazios = new Date(ano, mes, 1).getDay();
  const total = new Date(ano, mes + 1, 0).getDate();
  let noMes = 0;
  const celulas = [];
  for (let i = 0; i < vazios; i++) celulas.push('<div class="dia vazio-mes"></div>');
  for (let dia = 1; dia <= total; dia++) {
    const iso = `${ano}-${String(mes + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
    const ativo = ativos.has(iso);
    if (ativo) noMes++;
    const classes = [ativo && 'ativo', iso === p.data && 'hoje', dia > hoje.getDate() && 'futuro'].filter(Boolean).join(' ');
    celulas.push(`<div class="dia ${classes}">${dia}</div>`);
  }
  return `<div class="pilha ${estado.animar ? 'fade' : ''}" style="gap:18px">
    <div class="cabeca" style="margin:0"><div class="sub">Dias em que você apareceu</div><h1 class="titulo">Calendário</h1></div>
    <div class="card-preto placar-3">
      <div><span class="placar" style="font-size:38px;color:#FF5A1F">${p.sequencia}</span><small>Sequência</small></div>
      <div><span class="placar" style="font-size:38px">${p.recorde}</span><small>Recorde</small></div>
      <div><span class="placar" style="font-size:38px">${noMes}</span><small>Dias no mês</small></div>
    </div>
    <div class="card pilha" style="gap:14px">
      <div class="placar" style="font-size:24px;font-weight:700">${MESES[mes][0].toUpperCase() + MESES[mes].slice(1)} ${ano}</div>
      <div class="semana"><div>D</div><div>S</div><div>T</div><div>Q</div><div>Q</div><div>S</div><div>S</div></div>
      <div class="mes">${celulas.join('')}</div>
      ${noMes ? '' : '<p class="nota">Marque um hábito hoje pra acender o primeiro dia.</p>'}
    </div>
  </div>`;
}

function abaPerfil() {
  const p = estado.painel;
  const pers = p.personagem;
  const d = paraData(p.data);
  return `<div class="pilha ${estado.animar ? 'fade' : ''}" style="gap:18px">
    <div class="cabeca" style="margin:0"><div class="sub">Sua evolução</div><h1 class="titulo">Perfil</h1></div>
    <div class="card-preto pilha" style="gap:12px;padding:20px">
      <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px">
        <div><div style="font-size:14px;font-weight:600;color:#BDBAB2">Fase ${pers.fase} de 5</div><div class="placar" style="font-size:34px">${pers.nome_fase}</div></div>
        <div style="text-align:right"><div class="placar" style="font-size:44px;color:#FF5A1F">${pers.poder}</div><div style="font-size:12px;color:#BDBAB2">poder (máx. 1000)</div></div>
      </div>
      <div class="barra" style="background:#2A2A2A"><i style="width:${pers.progresso}%"></i></div>
      <div style="font-size:14px;color:#D6D3CB">${pers.proxima_fase ? `Faltam ${pers.falta} de poder pra Fase ${pers.fase + 1}: ${pers.proxima_fase}` : 'Fase máxima. Agora é manter.'}</div>
    </div>
    <p class="nota">O poder é a média dos seus 6 stats.</p>
    ${secaoConquistas(p.conquistas || [])}
    <div class="em-breve">
      <span class="chip preto">Em breve</span>
      <div class="titulo-card">Seu personagem</div>
      <p class="nota" style="font-size:14px">Um personagem que fica mais forte junto com os seus stats. Ele chega numa próxima atualização.</p>
    </div>
    <button class="btn contorno" data-acao="ver-guia">Ver como funciona</button>
    <div class="card pilha" style="gap:10px">
      <div><div style="font-size:15px;font-weight:700">Lembrete diário</div><div class="nota">Horário em que o app vai te lembrar (a notificação de verdade vem quando ele estiver na internet).</div></div>
      <div class="grade-4">${LEMBRETES.map((h) => `<button class="escolha placar" style="font-size:16px" data-acao="lembrete" data-h="${h}" aria-pressed="${p.lembrete === h}">${h}</button>`).join('')}</div>
    </div>
    <button class="btn contorno" style="font-size:14px;border-color:var(--cinza-borda)" data-acao="abertura">Ver abertura de novo</button>
    ${p.modo_teste ? `<div class="teste">
      <div><div style="font-size:15px;font-weight:700">Ferramentas de teste</div>
      <div class="nota">Dia no app: ${DIAS_SEMANA[d.getDay()].toLowerCase()}, ${d.getDate()} de ${MESES[d.getMonth()]}${offset() ? ` (+${offset()} ${offset() === 1 ? 'dia' : 'dias'})` : ''}.</div></div>
      <div class="grade-2">
        <button class="btn" style="height:48px;font-size:14px" data-acao="amanha">Pular pra amanhã</button>
        <button class="btn contorno" style="font-size:14px" data-acao="voltar-hoje"${offset() ? '' : ' disabled'}>Voltar pra hoje</button>
      </div>
      <button class="btn fraco" data-acao="apagar">Apagar tudo e recomeçar</button>
    </div>` : ''}
  </div>`;
}

// ---------- Conquistas ----------
const GLIFO = {
  'Constância': '<path d="M20 12c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 1.7 1.2 2.7 2.5 3 0-3-1-5.5 0-8z"/>',
  'Stats': '<path d="M20 13l6 3.5v7L20 27l-6-3.5v-7z"/>',
  'Estilo': '<path d="M20 12.5l2.3 4.8 5.2.7-3.8 3.6.9 5.2-4.6-2.5-4.6 2.5.9-5.2-3.8-3.6 5.2-.7z"/>',
};
const selo = (grupo, feita) => `<svg class="selo-conq ${feita ? 'feita' : ''}" viewBox="0 0 40 40" aria-hidden="true">
  <polygon points="20,2 36,11 36,29 20,38 4,29 4,11"/><g>${GLIFO[grupo]}</g></svg>`;
const dataCurta = (iso) => { const d = paraData(iso); return `${d.getDate()} de ${MESES[d.getMonth()]}`; };

function secaoConquistas(lista) {
  const feitas = lista.filter((c) => c.feita).length;
  const grupos = [...new Set(lista.map((c) => c.grupo))];
  return `<section id="conquistas" class="pilha" style="gap:14px">
    <div style="display:flex;justify-content:space-between;align-items:baseline">
      <div class="titulo-card" style="font-size:26px">Conquistas</div>
      <div class="placar" style="font-size:22px">${feitas}<span style="color:var(--cinza-texto)">/${lista.length}</span></div>
    </div>
    ${grupos.map((g) => `<div class="pilha" style="gap:8px">
      <div class="rotulo" style="color:var(--cinza-texto)">${g}</div>
      <div class="conquistas">${lista.filter((c) => c.grupo === g).map((c) => `
        <div class="conq ${c.feita ? 'feita' : ''}">
          ${selo(c.grupo, c.feita)}
          <div class="conq-nome">${esc(c.nome)}</div>
          <div class="nota" style="font-size:12px">${esc(c.descricao)}</div>
          ${c.feita
            ? `<div class="conq-rodape">Desde ${dataCurta(c.data)}</div>`
            : c.meta === 1 ? '<div class="conq-rodape">Ainda não</div>'
            : `<div class="conq-rodape"><div class="barra fina"><i style="width:${Math.round((c.atual / c.meta) * 100)}%"></i></div><span>${c.atual}/${c.meta}</span></div>`}
        </div>`).join('')}
      </div></div>`).join('')}
  </section>`;
}

let avisoTimer;
function avisarConquistas(novas) {
  if (!novas?.length) return;
  document.querySelector('.aviso-conq')?.remove();
  const el = document.createElement('button');
  el.className = 'aviso-conq';
  el.dataset.acao = 'ver-conquistas';
  el.setAttribute('aria-live', 'polite');
  const resto = novas.length > 1 ? ` <span class="mais-conq">+${novas.length - 1}</span>` : '';
  el.innerHTML = `${selo(novas[0].grupo || 'Estilo', true)}<span style="text-align:left;min-width:0">
    <span class="aviso-conq-sub">Conquista desbloqueada</span>
    <span class="aviso-conq-nome">${esc(novas[0].nome)}${resto}</span></span>`;
  document.querySelector('.phone').appendChild(el);
  clearTimeout(avisoTimer);
  avisoTimer = setTimeout(() => { el.classList.add('saindo'); setTimeout(() => el.remove(), 220); }, 3400);
}

// ---------- Folha de criar / editar hábito ----------
function renderFolha() {
  const f = estado.folha;
  if (!f) { $folha.innerHTML = ''; return; }
  $folha.innerHTML = `<div class="fundo-folha" data-acao="fechar-fundo">
    <div class="folha" role="dialog" aria-label="${f.id ? 'Editar hábito' : 'Novo hábito'}">
      <div class="puxador"></div>
      <div class="folha-topo">
        <button class="cancelar" data-acao="fechar-folha">Cancelar</button>
        <h2 style="font-size:17px">${f.id ? 'Editar hábito' : 'Novo hábito'}</h2>
        <button class="salvar" data-acao="salvar" ${f.nome.trim() ? '' : 'disabled'}>Salvar</button>
      </div>
      <div class="pilha" style="gap:8px"><label for="nome-habito">Nome do hábito</label>
        <input id="nome-habito" class="campo" type="text" maxlength="60" autocomplete="off" placeholder="Ex.: Pilates" value="${esc(f.nome)}"></div>
      <div class="pilha" style="gap:10px"><div class="rotulo">Qual stat ele treina?</div>
        <div class="stats-escolha">${STATS_HABITO.map((s) => `<button class="escolha" data-acao="folha-stat" data-stat="${s}" aria-pressed="${f.stat === s}">${NOME[s]}</button>`).join('')}</div>
        <div class="nota" id="dica-stat">${NOME[f.stat]}: ${SOBE_COM[f.stat]}</div></div>
      <div class="pilha" style="gap:10px">
        <div style="display:flex;justify-content:space-between;align-items:baseline"><div class="rotulo">Dificuldade</div><div class="nota" id="dica-dif">${f.dificuldade} ponto${f.dificuldade > 1 ? 's' : ''} por dia · ${DIF[f.dificuldade]}</div></div>
        <div class="grade-4" style="grid-template-columns:repeat(5,1fr)">${[1, 2, 3, 4, 5].map((n) => `<button class="escolha dif" data-acao="folha-dif" data-n="${n}" aria-pressed="${f.dificuldade === n}" aria-label="Dificuldade ${n}, ${DIF[n]}">${n}</button>`).join('')}</div>
      </div>
      ${f.id ? `<p class="nota" style="font-size:14px">Mudanças valem daqui pra frente. Os dias que você já marcou continuam contando como antes.</p>
        <button class="arquivar" data-acao="arquivar">Arquivar hábito</button>` : ''}
    </div>
  </div>`;
}

// ---------- Desenho geral ----------
// A tela é redesenhada inteira, então a barra do dia nasceria já no tamanho final.
// Aqui ela nasce no tamanho de antes e anda até o novo.
function larguraBarraDia() {
  const i = document.querySelector('#barra-dia > i');
  return i ? i.style.width : null;
}
function animarBarraDia(antes) {
  const barra = document.getElementById('barra-dia');
  const i = barra?.firstElementChild;
  if (!i || antes === null || antes === i.style.width) return;
  const depois = i.style.width;
  i.style.transition = 'none';
  i.style.width = antes;
  i.getBoundingClientRect(); // força o navegador a desenhar o "antes"
  i.style.transition = '';
  i.style.width = depois;
  if (depois === '100%') barra.classList.add('completa');
}

function render() {
  const barraAntes = larguraBarraDia();
  const noApp = estado.tela === 'app';
  $tela.classList.toggle('cheia', !noApp);
  $abas.hidden = !noApp;
  if (estado.tela === 'apresentacao') $tela.innerHTML = telaApresentacao();
  else if (estado.tela === 'intro') $tela.innerHTML = telaIntro();
  else if (estado.tela === 'quiz') $tela.innerHTML = telaQuiz();
  else if (estado.tela === 'resultado') $tela.innerHTML = telaResultado();
  else if (noApp) {
    $tela.innerHTML = { hoje: abaHoje, skills: abaSkills, calendario: abaCalendario, perfil: abaPerfil }[estado.aba]();
    $abas.querySelectorAll('button').forEach((b) => b.setAttribute('aria-current', b.dataset.aba === estado.aba ? 'page' : 'false'));
  }
  if (!estado.folha) $folha.innerHTML = '';
  if (noApp && estado.aba === 'hoje') animarBarraDia(barraAntes);
  estado.animar = false;
}

function irPara(tela, extra = {}) {
  Object.assign(estado, { tela, animar: true }, extra);
  render();
  $tela.scrollTop = 0;
}

function tocarAbertura() {
  document.getElementById('abertura')?.remove();
  document.querySelector('.phone').insertAdjacentHTML('beforeend', aberturaHTML);
  setTimeout(() => document.getElementById('abertura')?.remove(), 1900);
}

function tocarWipe(noMeio) {
  const antigo = document.getElementById('wipe');
  const novo = antigo.cloneNode();
  novo.hidden = false;
  antigo.replaceWith(novo);
  setTimeout(noMeio, 350);
  setTimeout(() => { novo.hidden = true; }, 800);
}

// ---------- Ações ----------
const acoes = {
  aba(el) { estado.aba = el.dataset.aba; estado.animar = true; render(); $tela.scrollTop = 0; },
  pular() { estado.revendo ? irPara('app', { revendo: false, aba: 'perfil' }) : irPara('intro'); },
  passo(el) { irPara('apresentacao', { passo: Number(el.dataset.i) }); },
  'proximo-passo'() {
    if (estado.passo < PASSOS.length - 1) irPara('apresentacao', { passo: estado.passo + 1 });
    else estado.revendo ? irPara('app', { revendo: false, aba: 'hoje' }) : irPara('intro');
  },
  'ver-guia'() { irPara('apresentacao', { passo: 0, revendo: true }); },
  'voltar-apresentacao'() { irPara('apresentacao', { passo: PASSOS.length - 1 }); },
  'comecar-quiz'() { irPara('quiz', { q: 0, respostas: {} }); },
  'voltar-quiz'() { if (estado.escolhida !== null) return; estado.q > 0 ? irPara('quiz', { q: estado.q - 1 }) : irPara('intro'); },
  opcao(el) {
    if (estado.escolhida !== null) return;
    estado.escolhida = Number(el.dataset.i);
    el.classList.add('escolhida');
    setTimeout(() => {
      estado.respostas[STATS[estado.q]] = Number(el.dataset.valor);
      estado.escolhida = null;
      estado.q < 5 ? irPara('quiz', { q: estado.q + 1 }) : irPara('resultado');
    }, 260);
  },
  async montar(el) {
    el.disabled = true;
    await api('POST', '/api/ponto-de-partida', estado.respostas);
    await carregar();
    tocarWipe(() => irPara('app', { aba: 'hoje' }));
  },
  async marcar(el) {
    let novas = [];
    const h = estado.painel.habitos.find((x) => x.id === Number(el.dataset.id));
    if (h.feito) {
      await api('DELETE', `/api/habitos/${h.id}/marcar`);
      estado.estouro = null;
    } else {
      const agora = new Date();
      const hora = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`;
      const r = await api('POST', `/api/habitos/${h.id}/marcar`, { hora });
      novas = r.conquistas_novas;
      estado.estouro = { id: h.id, texto: `+${r.pontos} ${NOME[r.stat]}${r.dobro ? ' (2x)' : ''}` };
      clearTimeout(acoes._t);
      acoes._t = setTimeout(() => { estado.estouro = null; }, 1150);
    }
    await carregar();
    render();
    // Espera o "+3 Força" subir antes de comemorar, pra não brigar por atenção.
    if (novas?.length) setTimeout(() => avisarConquistas(novas), 650);
  },
  'ver-conquistas'(el) {
    el.remove();
    estado.aba = 'perfil'; estado.animar = false; render();
    document.getElementById('conquistas')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  },
  novo() { estado.folha = { id: null, nome: '', stat: 'forca', dificuldade: 3 }; renderFolha(); },
  ideia(el) { estado.folha = { id: null, nome: el.dataset.nome, stat: el.dataset.stat, dificuldade: 3 }; renderFolha(); },
  editar(el) { const h = estado.painel.habitos.find((x) => x.id === Number(el.dataset.id)); estado.folha = { ...h }; renderFolha(); },
  'fechar-folha'() { estado.folha = null; renderFolha(); },
  'fechar-fundo'(el, evento) { if (evento.target === el) acoes['fechar-folha'](); },
  'folha-stat'(el) {
    estado.folha.stat = el.dataset.stat;
    document.querySelectorAll('[data-acao="folha-stat"]').forEach((b) => b.setAttribute('aria-pressed', b === el));
    document.getElementById('dica-stat').textContent = `${NOME[el.dataset.stat]}: ${SOBE_COM[el.dataset.stat]}`;
  },
  'folha-dif'(el) {
    const n = Number(el.dataset.n);
    estado.folha.dificuldade = n;
    document.querySelectorAll('[data-acao="folha-dif"]').forEach((b) => b.setAttribute('aria-pressed', b === el));
    document.getElementById('dica-dif').textContent = `${n} ponto${n > 1 ? 's' : ''} por dia · ${DIF[n]}`;
  },
  async salvar() {
    const f = estado.folha;
    if (!f.nome.trim()) return;
    const corpo = { nome: f.nome.trim(), stat: f.stat, dificuldade: f.dificuldade };
    await (f.id ? api('PUT', `/api/habitos/${f.id}`, corpo) : api('POST', '/api/habitos', corpo));
    estado.folha = null;
    await carregar();
    render();
  },
  async arquivar() {
    if (!confirm('Arquivar este hábito? Os dias já marcados continuam contando nos seus stats.')) return;
    await api('DELETE', `/api/habitos/${estado.folha.id}`);
    estado.folha = null;
    await carregar();
    render();
  },
  async lembrete(el) { await api('PUT', '/api/lembrete', { horario: el.dataset.h }); await carregar(); render(); },
  async amanha() { localStorage.setItem('evolog-offset', offset() + 1); await carregar(); render(); },
  async 'voltar-hoje'() { localStorage.removeItem('evolog-offset'); await carregar(); render(); },
  abertura() { tocarAbertura(); },
  async apagar() {
    if (!confirm('Apagar todos os hábitos, registros e o ponto de partida?')) return;
    await api('DELETE', '/api/tudo');
    localStorage.removeItem('evolog-offset');
    await carregar();
    irPara('apresentacao', { passo: 0, aba: 'hoje' });
  },
};

document.addEventListener('click', (evento) => {
  const el = evento.target.closest('[data-acao]');
  if (!el || el.disabled) return;
  const acao = acoes[el.dataset.acao];
  if (!acao || ocupado) return;
  ocupado = true;
  Promise.resolve(acao(el, evento))
    .catch((erro) => { console.error(erro); alert('Algo deu errado falando com a API. Ela está rodando?'); })
    .finally(() => { ocupado = false; });
});

document.addEventListener('keydown', (evento) => {
  if (evento.key === 'Enter' && evento.target.id === 'nome-habito') document.querySelector('.folha-topo .salvar')?.click();
  if (evento.key === 'Escape' && estado.folha) acoes['fechar-folha']();
});

document.addEventListener('input', (evento) => {
  if (evento.target.id !== 'nome-habito') return;
  estado.folha.nome = evento.target.value;
  document.querySelector('.folha-topo .salvar').disabled = !estado.folha.nome.trim();
});

// ---------- Início ----------
(async function iniciar() {
  setTimeout(() => document.getElementById('abertura')?.remove(), 1900);
  try {
    await carregar();
  } catch (erro) {
    $tela.innerHTML = '<p class="texto">Não consegui falar com a API. Confere se o <b>fastapi dev main.py</b> está rodando.</p>';
    return;
  }
  setTimeout(() => irPara(estado.painel.configurado ? 'app' : 'apresentacao', { passo: 0 }), 1300);
})();
