/* Projetos SPNL – gerenciador de projetos do contrato descentralizado.
   Tudo roda no navegador; os dados ficam no localStorage deste aparelho. */
(function () {
  'use strict';

  const CHAVE_DADOS = 'spnl.projetos.v1';
  const CHAVE_CFG = 'spnl.config.v1';

  const CFG_PADRAO = {
    status: [
      'Recebido',
      'Levantamento de campo',
      'Em elaboração',
      'Enviado para análise',
      'Em revisão',
      'Aprovado',
      'Em obra',
      'Concluído',
      'Cancelado'
    ],
    tipos: [
      'Rede de água',
      'Rede de esgoto',
      'Extensão de rede',
      'Remanejamento de rede',
      'Ligação predial',
      'Outro'
    ],
    municipios: [],
    encerrados: ['Concluído', 'Cancelado']
  };

  // Colunas usadas na exportação/importação CSV (rótulo → campo)
  const COLUNAS = [
    ['OS / Nº', 'os'],
    ['Município', 'municipio'],
    ['Localidade', 'localidade'],
    ['Endereço / trecho', 'endereco'],
    ['Tipo de serviço', 'tipo'],
    ['Status', 'status'],
    ['Prioridade', 'prioridade'],
    ['Responsável', 'responsavel'],
    ['Data de recebimento', 'dataRecebimento'],
    ['Prazo de entrega', 'prazo'],
    ['Data de entrega', 'dataEntrega'],
    ['Extensão (m)', 'extensao'],
    ['Valor previsto (R$)', 'valorPrevisto'],
    ['Valor medido (R$)', 'valorMedido'],
    ['Observações', 'observacoes']
  ];
  const CAMPOS_DATA = ['dataRecebimento', 'prazo', 'dataEntrega'];
  const CAMPOS_NUM = ['extensao', 'valorPrevisto', 'valorMedido'];

  // ---------- estado ----------
  let projetos = carregar(CHAVE_DADOS, []);
  let cfg = Object.assign({}, CFG_PADRAO, carregar(CHAVE_CFG, {}));
  let ordem = { campo: 'prazo', dir: 1 };
  let editandoId = null;

  function carregar(chave, padrao) {
    try {
      const v = localStorage.getItem(chave);
      return v ? JSON.parse(v) : padrao;
    } catch (e) {
      return padrao;
    }
  }
  function salvarDados() { localStorage.setItem(CHAVE_DADOS, JSON.stringify(projetos)); }
  function salvarCfg() { localStorage.setItem(CHAVE_CFG, JSON.stringify(cfg)); }

  // ---------- utilidades ----------
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const moeda = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  function hojeISO() {
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }
  function dataBR(iso) {
    if (!iso) return '';
    const [a, m, d] = iso.split('-');
    return `${d}/${m}/${a}`;
  }
  function diasAte(iso) {
    if (!iso) return null;
    const alvo = new Date(iso + 'T00:00:00');
    const hoje = new Date(hojeISO() + 'T00:00:00');
    return Math.round((alvo - hoje) / 86400000);
  }
  const encerrado = (p) => cfg.encerrados.includes(p.status);
  function situacaoPrazo(p) {
    if (encerrado(p) || !p.prazo) return '';
    const d = diasAte(p.prazo);
    if (d < 0) return 'vencido';
    if (d <= 7) return 'proximo';
    return '';
  }

  // ---------- abas ----------
  $$('.aba').forEach((b) =>
    b.addEventListener('click', () => {
      $$('.aba').forEach((x) => x.classList.toggle('ativa', x === b));
      $$('.tela').forEach((t) => t.classList.toggle('ativa', t.id === 'aba-' + b.dataset.aba));
      renderTudo();
    })
  );

  // ---------- listas / selects ----------
  function municipiosConhecidos() {
    const set = new Set(cfg.municipios);
    projetos.forEach((p) => p.municipio && set.add(p.municipio));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }
  function preencherSelect(sel, opcoes, primeira) {
    const atual = sel.value;
    sel.innerHTML = (primeira ? `<option value="">${esc(primeira)}</option>` : '') +
      opcoes.map((o) => `<option>${esc(o)}</option>`).join('');
    if (opcoes.includes(atual) || atual === '') sel.value = atual;
  }
  function atualizarListas() {
    preencherSelect($('#filtroStatus'), cfg.status, 'Todos os status');
    preencherSelect($('#filtroMunicipio'), municipiosConhecidos(), 'Todos os municípios');
    preencherSelect($('#formProjeto').tipo, cfg.tipos);
    preencherSelect($('#formProjeto').status, cfg.status);
    $('#listaMunicipios').innerHTML = municipiosConhecidos().map((m) => `<option value="${esc(m)}">`).join('');
  }

  // ---------- painel ----------
  function renderPainel() {
    const ativos = projetos.filter((p) => !encerrado(p));
    const vencidos = ativos.filter((p) => situacaoPrazo(p) === 'vencido');
    const proximos = ativos.filter((p) => situacaoPrazo(p) === 'proximo');
    const previsto = projetos.filter((p) => p.status !== 'Cancelado').reduce((s, p) => s + (Number(p.valorPrevisto) || 0), 0);
    const medido = projetos.reduce((s, p) => s + (Number(p.valorMedido) || 0), 0);

    $('#kpis').innerHTML = [
      ['Total de projetos', projetos.length, ''],
      ['Em andamento', ativos.length, ''],
      ['Prazos vencidos', vencidos.length, vencidos.length ? 'alerta' : ''],
      ['Vencem em 7 dias', proximos.length, proximos.length ? 'aviso' : ''],
      ['Valor previsto', moeda(previsto), ''],
      ['Valor medido', moeda(medido), '']
    ].map(([r, v, c]) => `<div class="kpi ${c}"><div class="rot">${r}</div><div class="val">${esc(v)}</div></div>`).join('');

    barras('#porStatus', contar((p) => p.status, cfg.status));
    barras('#porMunicipio', contar((p) => p.municipio || '(sem município)').slice(0, 12));

    const lista = vencidos.concat(proximos).sort((a, b) => (a.prazo || '').localeCompare(b.prazo || ''));
    $('#alertas').innerHTML = lista.length
      ? lista.map((p) => {
          const d = diasAte(p.prazo);
          const txt = d < 0 ? `vencido há ${-d} dia(s)` : d === 0 ? 'vence hoje' : `vence em ${d} dia(s)`;
          return `<div class="alerta-item" data-id="${p.id}">
              <span><strong>${esc(p.os)}</strong> · ${esc(p.municipio)} · ${esc(p.status)}</span>
              <span class="${d < 0 ? 'prazo-vencido' : 'prazo-proximo'}">${dataBR(p.prazo)} (${txt})</span>
            </div>`;
        }).join('')
      : '<p class="vazio">Nenhum prazo vencido ou próximo. 👍</p>';
  }
  function contar(fn, ordemFixa) {
    const m = new Map();
    projetos.forEach((p) => { const k = fn(p); m.set(k, (m.get(k) || 0) + 1); });
    let arr = Array.from(m.entries());
    if (ordemFixa) {
      arr.sort((a, b) => {
        const ia = ordemFixa.indexOf(a[0]), ib = ordemFixa.indexOf(b[0]);
        return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
      });
    } else {
      arr.sort((a, b) => b[1] - a[1]);
    }
    return arr;
  }
  function barras(sel, dados) {
    const max = Math.max(1, ...dados.map((d) => d[1]));
    $(sel).innerHTML = dados.length
      ? dados.map(([nome, n]) => `<div class="linha"><span class="nome" title="${esc(nome)}">${esc(nome)}</span>
          <div class="trilho"><div class="preench" style="width:${(n / max) * 100}%"></div></div><span class="n">${n}</span></div>`).join('')
      : '<p class="vazio">Sem projetos cadastrados.</p>';
  }

  // ---------- lista de projetos ----------
  function filtrados() {
    const q = $('#busca').value.trim().toLowerCase();
    const fs = $('#filtroStatus').value;
    const fm = $('#filtroMunicipio').value;
    const fp = $('#filtroPrazo').value;
    return projetos.filter((p) => {
      if (fs && p.status !== fs) return false;
      if (fm && p.municipio !== fm) return false;
      if (fp === 'vencido' && situacaoPrazo(p) !== 'vencido') return false;
      if (fp === '7d' && situacaoPrazo(p) !== 'proximo') return false;
      if (q) {
        const texto = [p.os, p.municipio, p.localidade, p.endereco, p.tipo, p.status, p.responsavel, p.observacoes].join(' ').toLowerCase();
        if (!texto.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => {
      const c = ordem.campo;
      let va = a[c], vb = b[c];
      if (CAMPOS_NUM.includes(c)) return ((Number(va) || 0) - (Number(vb) || 0)) * ordem.dir;
      if (c === 'status') return (cfg.status.indexOf(va) - cfg.status.indexOf(vb)) * ordem.dir;
      va = va || ''; vb = vb || '';
      if (!va && vb) return 1; // vazios no fim
      if (va && !vb) return -1;
      return String(va).localeCompare(String(vb), 'pt-BR', { numeric: true }) * ordem.dir;
    });
  }
  function celPrazo(p) {
    const s = situacaoPrazo(p);
    const cls = s === 'vencido' ? 'prazo-vencido' : s === 'proximo' ? 'prazo-proximo' : '';
    return `<span class="${cls}">${dataBR(p.prazo)}</span>`;
  }
  const selo = (p) => `<span class="selo ${encerrado(p) ? 'fim' : ''}">${esc(p.status)}</span>`;

  function renderLista() {
    const lista = filtrados();
    $('#contagem').textContent = `${lista.length} de ${projetos.length} projeto(s)`;
    $('#tabela tbody').innerHTML = lista.map((p) => `<tr data-id="${p.id}">
        <td><strong>${esc(p.os)}</strong></td><td>${esc(p.municipio)}</td><td>${esc(p.localidade)}</td>
        <td>${esc(p.tipo)}</td><td>${selo(p)}</td><td>${esc(p.responsavel)}</td>
        <td>${celPrazo(p)}</td><td class="num">${p.valorPrevisto ? moeda(p.valorPrevisto) : ''}</td></tr>`).join('') ||
      '<tr><td colspan="8" class="vazio">Nenhum projeto encontrado.</td></tr>';
    $('#listaCartoes').innerHTML = lista.map((p) => `<div class="item" data-id="${p.id}">
        <div class="l1"><span>${esc(p.os)}</span>${selo(p)}</div>
        <div class="l2">${esc(p.municipio)}${p.localidade ? ' · ' + esc(p.localidade) : ''} · ${esc(p.tipo)}</div>
        <div class="l2">${esc(p.responsavel || '—')} · Prazo: ${celPrazo(p) || '—'}</div></div>`).join('') ||
      '<p class="vazio">Nenhum projeto encontrado.</p>';
    $$('#tabela th').forEach((th) => {
      th.classList.toggle('ord-asc', th.dataset.ord === ordem.campo && ordem.dir === 1);
      th.classList.toggle('ord-desc', th.dataset.ord === ordem.campo && ordem.dir === -1);
    });
  }
  ['#busca', '#filtroStatus', '#filtroMunicipio', '#filtroPrazo'].forEach((s) => $(s).addEventListener('input', renderLista));
  $$('#tabela th').forEach((th) => th.addEventListener('click', () => {
    if (ordem.campo === th.dataset.ord) ordem.dir *= -1; else ordem = { campo: th.dataset.ord, dir: 1 };
    renderLista();
  }));
  document.addEventListener('click', (e) => {
    const alvo = e.target.closest('[data-id]');
    if (alvo) abrirForm(alvo.dataset.id);
  });

  // ---------- formulário ----------
  const dlg = $('#dlgProjeto');
  const form = $('#formProjeto');

  function abrirForm(id) {
    editandoId = id || null;
    const p = id ? projetos.find((x) => x.id === id) : null;
    form.reset();
    atualizarListas();
    $('#tituloForm').textContent = p ? `Projeto ${p.os}` : 'Novo projeto';
    $('#btnExcluir').style.display = p ? '' : 'none';
    if (p) {
      Array.from(form.elements).forEach((el) => {
        if (!el.name) return;
        if (el.tagName === 'SELECT' && p[el.name] && !Array.from(el.options).some((o) => o.value === p[el.name])) {
          el.add(new Option(p[el.name], p[el.name])); // valor antigo fora das listas atuais
        }
        el.value = p[el.name] == null ? '' : p[el.name];
      });
    } else {
      form.status.value = cfg.status[0] || '';
      form.dataRecebimento.value = hojeISO();
    }
    $('#historico').innerHTML = p && p.historico && p.historico.length
      ? '<strong>Histórico</strong>' + p.historico.slice().reverse().map((h) => `<div>${esc(h.quando)} · ${esc(h.texto)}</div>`).join('')
      : '';
    dlg.showModal();
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const dados = {};
    Array.from(form.elements).forEach((el) => { if (el.name) dados[el.name] = el.value.trim(); });
    const agora = new Date().toLocaleString('pt-BR');
    const dup = projetos.find((x) => x.os.toLowerCase() === dados.os.toLowerCase() && x.id !== editandoId);
    if (dup && !confirm(`Já existe um projeto com a OS "${dados.os}". Salvar mesmo assim?`)) return;

    if (editandoId) {
      const p = projetos.find((x) => x.id === editandoId);
      p.historico = p.historico || [];
      if (p.status !== dados.status) p.historico.push({ quando: agora, texto: `Status: ${p.status} → ${dados.status}` });
      if (p.prazo !== dados.prazo) p.historico.push({ quando: agora, texto: `Prazo: ${dataBR(p.prazo) || '—'} → ${dataBR(dados.prazo) || '—'}` });
      Object.assign(p, dados, { atualizadoEm: agora });
    } else {
      projetos.push(Object.assign({ id: novoId(), criadoEm: agora, historico: [{ quando: agora, texto: `Cadastrado como ${dados.status}` }] }, dados));
    }
    salvarDados();
    dlg.close();
    renderTudo();
  });
  $('#btnCancelar').addEventListener('click', () => dlg.close());
  $('#btnExcluir').addEventListener('click', () => {
    const p = projetos.find((x) => x.id === editandoId);
    if (p && confirm(`Excluir o projeto ${p.os}? Isso não pode ser desfeito.`)) {
      projetos = projetos.filter((x) => x.id !== editandoId);
      salvarDados();
      dlg.close();
      renderTudo();
    }
  });
  $('#btnNovo').addEventListener('click', () => abrirForm(null));

  // ---------- configurações ----------
  const linhas = (t) => t.split('\n').map((s) => s.trim()).filter(Boolean);
  function renderCfg() {
    $('#cfgStatus').value = cfg.status.join('\n');
    $('#cfgTipos').value = cfg.tipos.join('\n');
    $('#cfgMunicipios').value = cfg.municipios.join('\n');
    $('#cfgEncerrados').value = cfg.encerrados.join('\n');
  }
  $('#btnSalvarCfg').addEventListener('click', () => {
    const st = linhas($('#cfgStatus').value);
    if (!st.length) return alert('Informe pelo menos um status.');
    cfg = {
      status: st,
      tipos: linhas($('#cfgTipos').value),
      municipios: linhas($('#cfgMunicipios').value),
      encerrados: linhas($('#cfgEncerrados').value)
    };
    salvarCfg();
    atualizarListas();
    alert('Listas salvas.');
  });

  // ---------- CSV ----------
  function baixar(nome, conteudo, tipo) {
    const blob = new Blob([conteudo], { type: tipo });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nome;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function csvCampo(v) {
    const s = String(v == null ? '' : v);
    return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  $('#btnExportCsv').addEventListener('click', () => {
    const linhasCsv = [COLUNAS.map((c) => c[0]).join(';')];
    projetos.forEach((p) => linhasCsv.push(COLUNAS.map(([, k]) => {
      let v = p[k];
      if (CAMPOS_DATA.includes(k)) v = dataBR(v);
      else if (CAMPOS_NUM.includes(k) && v !== '' && v != null) v = String(v).replace('.', ',');
      return csvCampo(v);
    }).join(';')));
    baixar(`projetos-spnl-${hojeISO()}.csv`, '\uFEFF' + linhasCsv.join('\r\n'), 'text/csv;charset=utf-8');
  });

  function lerCsv(texto) {
    texto = texto.replace(/^\uFEFF/, '');
    const sep = (texto.split('\n')[0].match(/;/g) || []).length >= (texto.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
    const linhasOut = [];
    let campo = '', linha = [], aspas = false;
    for (let i = 0; i < texto.length; i++) {
      const c = texto[i];
      if (aspas) {
        if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
        else if (c === '"') aspas = false;
        else campo += c;
      } else if (c === '"') aspas = true;
      else if (c === sep) { linha.push(campo); campo = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && texto[i + 1] === '\n') i++;
        linha.push(campo); campo = '';
        if (linha.some((x) => x !== '')) linhasOut.push(linha);
        linha = [];
      } else campo += c;
    }
    linha.push(campo);
    if (linha.some((x) => x !== '')) linhasOut.push(linha);
    return linhasOut;
  }
  function normaliza(t) { return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function paraISO(v) {
    v = (v || '').trim();
    let m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
    if (m) {
      const a = m[3].length === 2 ? '20' + m[3] : m[3];
      return `${a}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    }
    m = v.match(/^\d{4}-\d{2}-\d{2}/);
    return m ? m[0] : '';
  }
  function paraNum(v) {
    v = (v || '').replace(/[R$\s]/g, '');
    if (!v) return '';
    if (v.includes(',')) v = v.replace(/\./g, '').replace(',', '.');
    const n = parseFloat(v);
    return isNaN(n) ? '' : String(n);
  }
  $('#inpCsv').addEventListener('change', async (e) => {
    const arq = e.target.files[0];
    e.target.value = '';
    if (!arq) return;
    const linhasCsv = lerCsv(await arq.text());
    if (linhasCsv.length < 2) return alert('O arquivo não tem linhas de dados.');
    const mapa = {};
    COLUNAS.forEach(([rot, k]) => { mapa[normaliza(rot)] = k; mapa[normaliza(k)] = k; });
    const cab = linhasCsv[0].map((h) => mapa[normaliza(h)] || null);
    if (!cab.includes('os')) return alert('Não encontrei a coluna "OS / Nº" no cabeçalho. Exporte um CSV daqui para ver o modelo.');
    const agora = new Date().toLocaleString('pt-BR');
    let novos = 0, atualizados = 0;
    linhasCsv.slice(1).forEach((l) => {
      const d = {};
      cab.forEach((k, i) => {
        if (!k) return;
        let v = (l[i] || '').trim();
        if (CAMPOS_DATA.includes(k)) v = paraISO(v);
        if (CAMPOS_NUM.includes(k)) v = paraNum(v);
        d[k] = v;
      });
      if (!d.os) return;
      const ex = projetos.find((p) => p.os.toLowerCase() === d.os.toLowerCase());
      if (ex) { Object.assign(ex, d, { atualizadoEm: agora }); atualizados++; }
      else {
        projetos.push(Object.assign({ id: novoId(), criadoEm: agora, status: cfg.status[0], historico: [{ quando: agora, texto: 'Importado de planilha' }] }, d));
        novos++;
      }
    });
    salvarDados();
    renderTudo();
    alert(`Importação concluída: ${novos} novo(s), ${atualizados} atualizado(s).`);
  });

  // ---------- backup ----------
  $('#btnBackup').addEventListener('click', () => {
    baixar(`backup-spnl-${hojeISO()}.json`, JSON.stringify({ versao: 1, cfg, projetos }, null, 2), 'application/json');
  });
  $('#inpJson').addEventListener('change', async (e) => {
    const arq = e.target.files[0];
    e.target.value = '';
    if (!arq) return;
    try {
      const b = JSON.parse(await arq.text());
      if (!Array.isArray(b.projetos)) throw new Error('formato');
      if (!confirm(`Restaurar ${b.projetos.length} projeto(s)? Os dados atuais serão substituídos.`)) return;
      projetos = b.projetos;
      if (b.cfg) cfg = Object.assign({}, CFG_PADRAO, b.cfg);
      salvarDados(); salvarCfg();
      renderTudo();
    } catch (err) {
      alert('Arquivo de backup inválido.');
    }
  });
  $('#btnLimpar').addEventListener('click', () => {
    if (confirm('Apagar TODOS os projetos deste aparelho? Faça um backup antes.') && confirm('Tem certeza?')) {
      projetos = [];
      salvarDados();
      renderTudo();
    }
  });

  // ---------- exemplo ----------
  $('#btnExemplo').addEventListener('click', () => {
    if (projetos.length && !confirm('Adicionar projetos de exemplo junto com os atuais?')) return;
    const base = new Date();
    const dia = (n) => { const d = new Date(base); d.setDate(d.getDate() + n); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
    const agora = new Date().toLocaleString('pt-BR');
    const ex = [
      ['EX-001', 'Município A', 'Centro', 'Rede de água', 'Em elaboração', 'Ana', -20, -3, 18500, 320],
      ['EX-002', 'Município A', 'Vila Nova', 'Rede de esgoto', 'Levantamento de campo', 'Bruno', -10, 5, 42000, 780],
      ['EX-003', 'Município B', 'Jardim', 'Extensão de rede', 'Enviado para análise', 'Ana', -30, 15, 12750, 150],
      ['EX-004', 'Município C', 'Distrito Rural', 'Remanejamento de rede', 'Aprovado', 'Carla', -45, -5, 9800, 90],
      ['EX-005', 'Município B', 'Centro', 'Ligação predial', 'Concluído', 'Bruno', -60, -20, 3200, 12],
      ['EX-006', 'Município C', 'Bela Vista', 'Rede de água', 'Recebido', '', -1, 30, 0, 0]
    ];
    ex.forEach(([os, mun, loc, tipo, st, resp, rec, prazo, valor, ext]) => projetos.push({
      id: novoId(), os, municipio: mun, localidade: loc, endereco: '', tipo, status: st, prioridade: 'Normal',
      responsavel: resp, dataRecebimento: dia(rec), prazo: dia(prazo), dataEntrega: st === 'Concluído' ? dia(-22) : '',
      extensao: ext ? String(ext) : '', valorPrevisto: valor ? String(valor) : '', valorMedido: st === 'Concluído' ? String(valor) : '',
      observacoes: 'Projeto de exemplo', criadoEm: agora, historico: [{ quando: agora, texto: 'Exemplo' }]
    }));
    salvarDados();
    renderTudo();
  });

  // ---------- render ----------
  function renderTudo() {
    atualizarListas();
    renderPainel();
    renderLista();
    renderCfg();
  }
  renderTudo();
})();
