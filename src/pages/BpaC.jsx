import React, { useState, useMemo } from 'react';
import {
  Search, Plus, Printer, List, Trash2, Edit, X,
  BarChart3, Download, AlertTriangle, Calendar, Users
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { matchesSearch } from '../utils/text';
import { getMesAtual } from '../utils/dates';
import BpaCPrintView from '../components/BpaCPrintView';

export default function BpaC() {
  const {
    profissionais,
    procedimentos,
    bpaCRegistros,
    bpaTablesReady,
    addBpaCRegistro,
    updateBpaCRegistro,
    deleteBpaCRegistro
  } = useApp();

  const [mesSelecionado, setMesSelecionado] = useState(getMesAtual());
  const [uf, setUf] = useState('BA');
  const [activeTab, setActiveTab] = useState('consolidado'); // 'consolidado' | 'analise'
  const [isPrintMode, setIsPrintMode] = useState(false);

  // Filtros da aba Consolidado
  const [profFiltro, setProfFiltro] = useState('todos');
  const [buscaLista, setBuscaLista] = useState('');

  // Formulário de lançamento BPA-C
  const [formReg, setFormReg] = useState({
    profissional_id: '',
    cbo: '',
    procedimento_codigo: '',
    idade: '',
    quantidade: '1'
  });

  const [editingReg, setEditingReg] = useState(null);

  // Filtros Análise de Dados BPA-C
  const [analiseMes, setAnaliseMes] = useState('todos');
  const [analiseProf, setAnaliseProf] = useState('todos');
  const [analiseProc, setAnaliseProc] = useState('todos');
  const [analiseBusca, setAnaliseBusca] = useState('');

  const compararNome = (a, b) =>
    String(a || '').localeCompare(String(b || ''), 'pt-BR', { sensitivity: 'base' });

  const formatMesExibicao = (mesStr) => {
    if (!mesStr) return '';
    const [ano, mes] = mesStr.split('-');
    return `${mes}/${ano}`;
  };

  const profOrdenados = useMemo(
    () => [...profissionais].sort((a, b) => compararNome(a.nome, b.nome)),
    [profissionais]
  );

  // Quando seleciona profissional, autocompleta o CBO
  const handleSelectProfissionalForm = (profId) => {
    const prof = profissionais.find(p => String(p.id) === String(profId));
    setFormReg(prev => ({
      ...prev,
      profissional_id: profId,
      cbo: prof ? prof.cbo : prev.cbo
    }));
  };

  const handleSalvarRegistro = async (e) => {
    e.preventDefault();
    if (!formReg.cbo || !formReg.procedimento_codigo) {
      alert('Selecione o profissional (ou informe o CBO) e o procedimento.');
      return;
    }

    const res = await addBpaCRegistro({
      mes_atendimento: mesSelecionado,
      profissional_id: formReg.profissional_id || null,
      cbo: formReg.cbo.trim(),
      procedimento_codigo: formReg.procedimento_codigo,
      idade: formReg.idade.trim(),
      quantidade: parseInt(formReg.quantidade, 10) || 1,
      uf: uf.trim().toUpperCase() || 'BA'
    });

    if (res) {
      setFormReg(prev => ({
        ...prev,
        idade: '',
        quantidade: '1'
      }));
    }
  };

  const handleSalvarEdicao = async (e) => {
    e.preventDefault();
    if (!editingReg) return;
    const res = await updateBpaCRegistro(editingReg.id, editingReg);
    if (res) {
      setEditingReg(null);
    }
  };

  // Registros filtrados do mês selecionado
  const registrosMesFiltrados = useMemo(() => {
    return bpaCRegistros.filter(reg => {
      if (reg.mes_atendimento !== mesSelecionado) return false;
      if (profFiltro !== 'todos' && String(reg.profissional_id) !== String(profFiltro)) return false;

      if (buscaLista.trim()) {
        const prof = profissionais.find(p => Number(p.id) === Number(reg.profissional_id));
        const proc = procedimentos.find(p => p.codigo === reg.procedimento_codigo);
        const ok =
          matchesSearch(reg.procedimento_codigo, buscaLista) ||
          matchesSearch(proc?.observacao, buscaLista) ||
          matchesSearch(reg.cbo, buscaLista) ||
          matchesSearch(prof?.nome, buscaLista);
        if (!ok) return false;
      }
      return true;
    });
  }, [bpaCRegistros, mesSelecionado, profFiltro, buscaLista, profissionais, procedimentos]);

  // Tabela Consolidada: soma automaticamente por (procedimento_codigo, cbo, idade)
  const linhasConsolidadas = useMemo(() => {
    const mapa = new Map();
    registrosMesFiltrados.forEach(reg => {
      const idadeNorm = String(reg.idade || '').trim();
      const key = `${reg.procedimento_codigo}|${reg.cbo}|${idadeNorm}`;
      if (!mapa.has(key)) {
        const proc = procedimentos.find(p => p.codigo === reg.procedimento_codigo);
        mapa.set(key, {
          procedimento_codigo: reg.procedimento_codigo,
          procedimento_desc: proc?.observacao || '',
          cbo: reg.cbo,
          idade: idadeNorm,
          quantidade: 0,
          registrosCount: 0
        });
      }
      const item = mapa.get(key);
      item.quantidade += parseInt(reg.quantidade, 10) || 0;
      item.registrosCount += 1;
    });

    return Array.from(mapa.values()).sort(
      (a, b) =>
        a.procedimento_codigo.localeCompare(b.procedimento_codigo) ||
        a.cbo.localeCompare(b.cbo) ||
        a.idade.localeCompare(b.idade)
    );
  }, [registrosMesFiltrados, procedimentos]);

  const totalConsolidadoMes = linhasConsolidadas.reduce((acc, r) => acc + r.quantidade, 0);

  // Análise de Dados BPA-C
  const mesesDisponiveis = useMemo(() => {
    const s = new Set();
    bpaCRegistros.forEach(r => r.mes_atendimento && s.add(r.mes_atendimento));
    return Array.from(s).sort().reverse();
  }, [bpaCRegistros]);

  const analiseFiltrada = useMemo(() => {
    const mapa = new Map();
    bpaCRegistros.forEach(reg => {
      if (analiseMes !== 'todos' && reg.mes_atendimento !== analiseMes) return;
      if (analiseProf !== 'todos' && String(reg.profissional_id) !== String(analiseProf)) return;
      if (analiseProc !== 'todos' && reg.procedimento_codigo !== analiseProc) return;

      const prof = profissionais.find(p => Number(p.id) === Number(reg.profissional_id));
      const proc = procedimentos.find(p => p.codigo === reg.procedimento_codigo);
      const profNome = prof?.nome || `CBO ${reg.cbo}`;
      const procDesc = proc?.observacao || 'Procedimento não cadastrado';

      if (analiseBusca.trim()) {
        const ok =
          matchesSearch(profNome, analiseBusca) ||
          matchesSearch(reg.cbo, analiseBusca) ||
          matchesSearch(reg.procedimento_codigo, analiseBusca) ||
          matchesSearch(procDesc, analiseBusca);
        if (!ok) return;
      }

      const key = `${reg.mes_atendimento}|${reg.profissional_id || reg.cbo}|${reg.procedimento_codigo}`;
      if (!mapa.has(key)) {
        mapa.set(key, {
          mes: reg.mes_atendimento,
          profissionalNome: profNome,
          cbo: reg.cbo,
          procedimentoCodigo: reg.procedimento_codigo,
          procedimentoDescricao: procDesc,
          quantidadeTotal: 0,
          totalLancamentos: 0
        });
      }
      const item = mapa.get(key);
      item.quantidadeTotal += parseInt(reg.quantidade, 10) || 1;
      item.totalLancamentos += 1;
    });
    return Array.from(mapa.values()).sort((a, b) => b.quantidadeTotal - a.quantidadeTotal);
  }, [bpaCRegistros, profissionais, procedimentos, analiseMes, analiseProf, analiseProc, analiseBusca]);

  const totalAnaliseQtd = analiseFiltrada.reduce((acc, c) => acc + c.quantidadeTotal, 0);
  const totalAnaliseReg = analiseFiltrada.reduce((acc, c) => acc + c.totalLancamentos, 0);
  const totalAnaliseProfs = new Set(analiseFiltrada.map(r => r.profissionalNome)).size;
  const totalAnaliseProcs = new Set(analiseFiltrada.map(r => r.procedimentoCodigo)).size;

  const exportarCSVAnalise = () => {
    const cabecalho = ['Mês', 'Profissional', 'CBO', 'Código Procedimento', 'Procedimento', 'Atendimentos', 'Registros'];
    const linhas = analiseFiltrada.map(r => [
      formatMesExibicao(r.mes),
      `"${r.profissionalNome.replace(/"/g, '""')}"`,
      r.cbo,
      r.procedimentoCodigo,
      `"${r.procedimentoDescricao.replace(/"/g, '""')}"`,
      r.quantidadeTotal,
      r.totalLancamentos
    ]);
    const csv = '\uFEFF' + [cabecalho.join(';'), ...linhas.map(l => l.join(';'))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `analise_bpac_${analiseMes}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isPrintMode) {
    return (
      <div>
        <div
          className="no-print"
          style={{ padding: '1rem 2rem', background: '#1e293b', color: 'white', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 600 }}>
              Impressão BPA-C ({linhasConsolidadas.length} linha(s) consolidada(s))
            </h2>
            <p style={{ fontSize: '0.875rem', color: '#94a3b8' }}>
              Competência: {formatMesExibicao(mesSelecionado)} • CAPS I (CNES 5057485) • UF: {uf || 'BA'}
            </p>
          </div>
          <div className="flex gap-4">
            <button className="btn btn-secondary" onClick={() => window.print()}>
              <Printer size={18} /> Imprimir Agora
            </button>
            <button className="btn btn-outline" onClick={() => setIsPrintMode(false)}>
              Voltar ao Sistema
            </button>
          </div>
        </div>
        <BpaCPrintView
          linhasConsolidadas={linhasConsolidadas}
          mesAtendimento={mesSelecionado}
          uf={uf.trim().toUpperCase() || 'BA'}
        />
      </div>
    );
  }

  return (
    <div>
      <div className="page-header flex justify-between items-center" style={{ flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 className="page-title">BPA-C (Dados Consolidados)</h1>
          <p style={{ color: 'var(--text-muted)' }}>
            Boletim de Produção Ambulatorial Consolidado • CAPS I (CNES 5057485)
          </p>
        </div>

        <div className="card" style={{ padding: '0.75rem 1.25rem', marginBottom: 0, display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <label className="form-label" style={{ marginBottom: 0 }}>UF:</label>
            <input
              type="text"
              maxLength={2}
              className="form-control"
              value={uf}
              onChange={e => setUf(e.target.value.toUpperCase())}
              style={{ width: '58px', textAlign: 'center', fontWeight: 600 }}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <label className="form-label" style={{ marginBottom: 0 }}>Mês / Ano:</label>
            <input
              type="month"
              className="form-control"
              value={mesSelecionado}
              onChange={e => setMesSelecionado(e.target.value)}
              style={{ width: 'auto', fontWeight: 600, color: 'var(--primary-color)' }}
            />
          </div>
        </div>
      </div>

      {!bpaTablesReady && (
        <div
          className="card mb-4"
          style={{ backgroundColor: '#fffbeb', border: '1px solid #f59e0b', color: '#92400e', display: 'flex', alignItems: 'center', gap: '0.75rem' }}
        >
          <AlertTriangle size={20} />
          <div style={{ fontSize: '0.875rem' }}>
            <strong>Tabelas BPA ainda não criadas no Supabase:</strong> execute o arquivo <code>schema_bpa.sql</code> no SQL Editor do Supabase para habilitar o salvamento em nuvem.
          </div>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex gap-4 mb-4" style={{ flexWrap: 'wrap' }}>
        <button className={`btn ${activeTab === 'consolidado' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setActiveTab('consolidado')}>
          <List size={18} /> Lançamentos e Consolidado ({formatMesExibicao(mesSelecionado)})
        </button>
        <button className={`btn ${activeTab === 'analise' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setActiveTab('analise')}>
          <BarChart3 size={18} /> Análise de Dados BPA-C
        </button>
      </div>

      {activeTab === 'consolidado' && (
        <>
          {/* Formulário de Lançamento BPA-C */}
          <div className="card mb-4">
            <h3 style={{ marginBottom: '1rem', fontWeight: 600 }}>
              1. Lançar Produção BPA-C ({formatMesExibicao(mesSelecionado)})
            </h3>
            <form onSubmit={handleSalvarRegistro}>
              <div className="grid grid-cols-5 gap-3 mb-3">
                <div style={{ gridColumn: 'span 2' }}>
                  <label className="form-label">Profissional (Autocompleta CBO) *</label>
                  <select
                    className="form-control"
                    value={formReg.profissional_id}
                    onChange={e => handleSelectProfissionalForm(e.target.value)}
                    required
                  >
                    <option value="">-- Selecione o Profissional --</option>
                    {profOrdenados.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.nome}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="form-label">CBO *</label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    placeholder="CBO"
                    value={formReg.cbo}
                    onChange={e => setFormReg({ ...formReg, cbo: e.target.value })}
                  />
                </div>
                <div>
                  <label className="form-label">Idade (Opcional)</label>
                  <input
                    type="text"
                    maxLength={3}
                    className="form-control"
                    placeholder="Ex: 025"
                    value={formReg.idade}
                    onChange={e => setFormReg({ ...formReg, idade: e.target.value })}
                  />
                </div>
                <div>
                  <label className="form-label">Quantidade *</label>
                  <input
                    type="number"
                    min="1"
                    className="form-control"
                    required
                    value={formReg.quantidade}
                    onChange={e => setFormReg({ ...formReg, quantidade: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex gap-3 items-end" style={{ flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: '260px' }}>
                  <label className="form-label">Procedimento *</label>
                  <select
                    className="form-control"
                    required
                    value={formReg.procedimento_codigo}
                    onChange={e => setFormReg({ ...formReg, procedimento_codigo: e.target.value })}
                  >
                    <option value="">-- Selecione o Procedimento --</option>
                    {procedimentos.map(proc => (
                      <option key={proc.id} value={proc.codigo}>
                        {proc.codigo} - {proc.observacao}
                      </option>
                    ))}
                  </select>
                </div>
                <button type="submit" className="btn btn-primary">
                  <Plus size={18} /> Adicionar ao BPA-C
                </button>
              </div>
            </form>
          </div>

          {/* Tabela Consolidada do Mês */}
          <div className="card mb-4">
            <div className="flex justify-between items-center mb-4" style={{ flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h3 style={{ fontWeight: 600 }}>2. Consolidado BPA-C — {formatMesExibicao(mesSelecionado)}</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                  Soma automática por Procedimento + CBO + Idade • Total: <strong>{totalConsolidadoMes}</strong> atendimento(s) ({Math.max(1, Math.ceil(linhasConsolidadas.length / 20))} folha(s)).
                </p>
              </div>

              <div className="flex items-center gap-2" style={{ flexWrap: 'wrap' }}>
                <div className="form-control flex items-center" style={{ width: '220px', display: 'flex', gap: '0.5rem' }}>
                  <Search size={16} color="var(--text-muted)" />
                  <input
                    type="text"
                    placeholder="Buscar proc., CBO ou prof..."
                    value={buscaLista}
                    onChange={e => setBuscaLista(e.target.value)}
                    style={{ border: 'none', outline: 'none', background: 'transparent', width: '100%', fontSize: '0.875rem' }}
                  />
                </div>

                <select
                  className="form-control"
                  value={profFiltro}
                  onChange={e => setProfFiltro(e.target.value)}
                  style={{ width: 'auto', maxWidth: '240px', fontWeight: 600 }}
                >
                  <option value="todos">Todos os Profissionais (Consolidado Geral)</option>
                  {profOrdenados.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.nome}
                    </option>
                  ))}
                </select>

                <button className="btn btn-secondary" onClick={() => setIsPrintMode(true)}>
                  <Printer size={18} /> Imprimir BPA-C
                </button>
              </div>
            </div>

            <div className="table-wrapper">
              <table className="table">
                <thead>
                  <tr>
                    <th style={{ width: '70px' }}>Seq.</th>
                    <th>Procedimento</th>
                    <th>CBO</th>
                    <th>Idade</th>
                    <th style={{ textAlign: 'right' }}>Lançamentos</th>
                    <th style={{ textAlign: 'right' }}>Quantidade Total</th>
                  </tr>
                </thead>
                <tbody>
                  {linhasConsolidadas.map((row, idx) => (
                    <tr key={`${row.procedimento_codigo}-${row.cbo}-${row.idade}`}>
                      <td><strong>{String(idx + 1).padStart(2, '0')}</strong></td>
                      <td>
                        <strong>{row.procedimento_codigo}</strong>
                        {row.procedimento_desc && <span style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}> — {row.procedimento_desc}</span>}
                      </td>
                      <td>{row.cbo}</td>
                      <td>{row.idade || '-'}</td>
                      <td style={{ textAlign: 'right' }}>{row.registrosCount}</td>
                      <td style={{ textAlign: 'right' }}><strong>{row.quantidade}</strong></td>
                    </tr>
                  ))}
                  {linhasConsolidadas.length === 0 && (
                    <tr>
                      <td colSpan="6" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '1.5rem' }}>
                        Nenhum registro BPA-C para os filtros selecionados neste mês.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Registros individuais lançados (para edição/exclusão) */}
          <div className="card">
            <h3 style={{ marginBottom: '0.75rem', fontWeight: 600 }}>
              3. Registros Individuais Lançados ({registrosMesFiltrados.length})
            </h3>
            <div className="table-wrapper">
              <table className="table">
                <thead>
                  <tr>
                    <th>Profissional</th>
                    <th>CBO</th>
                    <th>Procedimento</th>
                    <th>Idade</th>
                    <th style={{ textAlign: 'right' }}>Qtde</th>
                    <th style={{ textAlign: 'center' }}>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {registrosMesFiltrados.map(reg => {
                    const prof = profissionais.find(p => Number(p.id) === Number(reg.profissional_id));
                    const proc = procedimentos.find(p => p.codigo === reg.procedimento_codigo);
                    return (
                      <tr key={reg.id}>
                        <td><strong>{prof?.nome || 'Não vinculado'}</strong></td>
                        <td>{reg.cbo}</td>
                        <td>{reg.procedimento_codigo} {proc ? `- ${proc.observacao}` : ''}</td>
                        <td>{reg.idade || '-'}</td>
                        <td style={{ textAlign: 'right' }}><strong>{reg.quantidade}</strong></td>
                        <td style={{ textAlign: 'center' }}>
                          <div className="flex justify-center gap-2">
                            <button className="btn btn-outline" style={{ padding: '0.25rem 0.5rem' }} onClick={() => setEditingReg({ ...reg })}>
                              <Edit size={14} />
                            </button>
                            <button
                              className="btn btn-danger"
                              style={{ padding: '0.25rem 0.5rem' }}
                              onClick={() => {
                                if (window.confirm('Excluir este lançamento BPA-C?')) {
                                  deleteBpaCRegistro(reg.id);
                                }
                              }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {registrosMesFiltrados.length === 0 && (
                    <tr>
                      <td colSpan="6" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '1.5rem' }}>
                        Nenhum lançamento individual neste mês.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* TAB 2: ANÁLISE DE DADOS BPA-C */}
      {activeTab === 'analise' && (
        <div>
          <div className="card mb-4">
            <div className="flex justify-between items-center mb-3" style={{ flexWrap: 'wrap', gap: '1rem' }}>
              <h3 style={{ fontWeight: 600 }}>Filtros — Análise BPA-C</h3>
              <button className="btn btn-outline" onClick={exportarCSVAnalise}>
                <Download size={16} /> Exportar CSV
              </button>
            </div>
            <div className="grid grid-cols-4 gap-4">
              <div>
                <label className="form-label flex items-center gap-1"><Calendar size={14} /> Mês</label>
                <select className="form-control" value={analiseMes} onChange={e => setAnaliseMes(e.target.value)}>
                  <option value="todos">Todos os Meses</option>
                  {mesesDisponiveis.map(m => (
                    <option key={m} value={m}>{formatMesExibicao(m)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="form-label flex items-center gap-1"><Users size={14} /> Profissional</label>
                <select className="form-control" value={analiseProf} onChange={e => setAnaliseProf(e.target.value)}>
                  <option value="todos">Todos os Profissionais</option>
                  {profOrdenados.map(p => (
                    <option key={p.id} value={p.id}>{p.nome}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="form-label">Procedimento</label>
                <select className="form-control" value={analiseProc} onChange={e => setAnaliseProc(e.target.value)}>
                  <option value="todos">Todos os Procedimentos</option>
                  {procedimentos.map(p => (
                    <option key={p.id} value={p.codigo}>{p.codigo} - {p.observacao}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="form-label">Busca Rápida</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Profissional, CBO ou proc..."
                  value={analiseBusca}
                  onChange={e => setAnaliseBusca(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-4 mb-4">
            <div className="card" style={{ borderLeft: '4px solid var(--primary-color)' }}>
              <h3 style={{ color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase', fontWeight: 600 }}>Total Atendimentos</h3>
              <p style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--primary-color)' }}>{totalAnaliseQtd.toLocaleString('pt-BR')}</p>
            </div>
            <div className="card" style={{ borderLeft: '4px solid #10b981' }}>
              <h3 style={{ color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase', fontWeight: 600 }}>Registros / Lançamento</h3>
              <p style={{ fontSize: '2rem', fontWeight: 700, color: '#10b981' }}>{totalAnaliseReg.toLocaleString('pt-BR')}</p>
            </div>
            <div className="card" style={{ borderLeft: '4px solid #8b5cf6' }}>
              <h3 style={{ color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase', fontWeight: 600 }}>Profissionais / CBOs</h3>
              <p style={{ fontSize: '2rem', fontWeight: 700, color: '#8b5cf6' }}>{totalAnaliseProfs}</p>
            </div>
            <div className="card" style={{ borderLeft: '4px solid #f59e0b' }}>
              <h3 style={{ color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase', fontWeight: 600 }}>Procedimentos</h3>
              <p style={{ fontSize: '2rem', fontWeight: 700, color: '#f59e0b' }}>{totalAnaliseProcs}</p>
            </div>
          </div>

          <div className="card">
            <div className="table-wrapper">
              <table className="table">
                <thead>
                  <tr>
                    <th>Mês</th>
                    <th>Profissional</th>
                    <th>CBO</th>
                    <th>Procedimento</th>
                    <th style={{ textAlign: 'right' }}>Registros</th>
                    <th style={{ textAlign: 'right' }}>Atendimentos</th>
                  </tr>
                </thead>
                <tbody>
                  {analiseFiltrada.map((r, i) => (
                    <tr key={i}>
                      <td>{formatMesExibicao(r.mes)}</td>
                      <td><strong>{r.profissionalNome}</strong></td>
                      <td>{r.cbo}</td>
                      <td><strong>{r.procedimentoCodigo}</strong> — {r.procedimentoDescricao}</td>
                      <td style={{ textAlign: 'right' }}>{r.totalLancamentos}</td>
                      <td style={{ textAlign: 'right' }}><strong>{r.quantidadeTotal}</strong></td>
                    </tr>
                  ))}
                  {analiseFiltrada.length === 0 && (
                    <tr>
                      <td colSpan="6" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>
                        Nenhum dado BPA-C encontrado para os filtros selecionados.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal de edição BPA-C */}
      {editingReg && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
          <div className="card" style={{ width: '100%', maxWidth: '480px', marginBottom: 0 }}>
            <div className="flex justify-between items-center mb-4">
              <h3 style={{ fontWeight: 600 }}>Editar Lançamento BPA-C</h3>
              <button className="btn btn-outline" style={{ padding: '0.25rem 0.5rem' }} onClick={() => setEditingReg(null)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSalvarEdicao}>
              <div className="mb-3">
                <label className="form-label">Profissional</label>
                <select
                  className="form-control"
                  value={editingReg.profissional_id || ''}
                  onChange={e => {
                    const p = profissionais.find(item => String(item.id) === String(e.target.value));
                    setEditingReg({
                      ...editingReg,
                      profissional_id: e.target.value || null,
                      cbo: p ? p.cbo : editingReg.cbo
                    });
                  }}
                >
                  <option value="">-- Não vinculado --</option>
                  {profOrdenados.map(p => (
                    <option key={p.id} value={p.id}>{p.nome}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3 mb-3">
                <div>
                  <label className="form-label">CBO</label>
                  <input type="text" className="form-control" required value={editingReg.cbo} onChange={e => setEditingReg({ ...editingReg, cbo: e.target.value })} />
                </div>
                <div>
                  <label className="form-label">Idade</label>
                  <input type="text" maxLength={3} className="form-control" value={editingReg.idade || ''} onChange={e => setEditingReg({ ...editingReg, idade: e.target.value })} />
                </div>
                <div>
                  <label className="form-label">Quantidade</label>
                  <input type="number" min="1" className="form-control" required value={editingReg.quantidade} onChange={e => setEditingReg({ ...editingReg, quantidade: e.target.value })} />
                </div>
              </div>
              <div className="mb-4">
                <label className="form-label">Procedimento</label>
                <select className="form-control" required value={editingReg.procedimento_codigo} onChange={e => setEditingReg({ ...editingReg, procedimento_codigo: e.target.value })}>
                  {procedimentos.map(p => (
                    <option key={p.id} value={p.codigo}>{p.codigo} - {p.observacao}</option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" className="btn btn-outline" onClick={() => setEditingReg(null)}>Cancelar</button>
                <button type="submit" className="btn btn-primary">Salvar Alterações</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

