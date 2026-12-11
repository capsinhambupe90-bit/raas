import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { matchesSearch } from '../utils/text';
import { 
  BarChart3, 
  Search, 
  Calendar, 
  Download, 
  Printer, 
  Users, 
  Activity, 
  Layers, 
  Filter, 
  ArrowUpDown, 
  Briefcase,
  FileSpreadsheet
} from 'lucide-react';

export default function AnaliseDados() {
  const { fichas, profissionais, procedimentos } = useApp();

  const [mesFiltro, setMesFiltro] = useState('todos'); // 'todos' | 'YYYY-MM'
  const [profFiltro, setProfFiltro] = useState('todos');
  const [procFiltro, setProcFiltro] = useState('todos');
  const [buscaTexto, setBuscaTexto] = useState('');
  const [ordenacao, setOrdenacao] = useState('qtd-desc');
  const [viewTab, setViewTab] = useState('consolidada'); // 'consolidada' | 'profissional' | 'procedimento' | 'evolucao'

  // Formata YYYY-MM para MM/YYYY
  const formatMesExibicao = (mesStr) => {
    if (!mesStr || mesStr === 'todos') return 'Todos os Meses';
    const parts = mesStr.split('-');
    if (parts.length === 2) {
      return `${parts[1]}/${parts[0]}`;
    }
    return mesStr;
  };

  // Encontra profissional da ação
  const getProfissional = (acao) => {
    if (acao.profissional_id) {
      const p = profissionais.find(item => Number(item.id) === Number(acao.profissional_id));
      if (p) return p;
    }
    if (acao.cns) {
      const p = profissionais.find(item => item.cns === acao.cns);
      if (p) return p;
    }
    return {
      id: null,
      nome: 'Profissional não identificado',
      cbo: acao.cbo || '-',
      cns: acao.cns || '-'
    };
  };

  // Encontra procedimento por código
  const getProcedimento = (codigo) => {
    const codNormal = String(codigo || '').trim();
    const proc = procedimentos.find(p => String(p.codigo).trim() === codNormal);
    return proc || {
      id: null,
      codigo: codNormal || 'Não especificado',
      observacao: 'Procedimento não cadastrado'
    };
  };

  // Extrai lista única de todos os meses com produção
  const mesesDisponiveis = useMemo(() => {
    const setMeses = new Set();
    fichas.forEach(f => {
      if (f.mes_atendimento) setMeses.add(f.mes_atendimento);
    });
    return Array.from(setMeses).sort().reverse();
  }, [fichas]);

  // Processa e consolida todas as ações sem dados de pacientes
  const registrosAgregados = useMemo(() => {
    // Mapa: `${mes}|${profId_ou_cns}|${procCodigo}` -> objeto consolidado
    const mapa = new Map();

    fichas.forEach(ficha => {
      const mesFicha = ficha.mes_atendimento;
      if (!mesFicha) return;

      (ficha.acoes || []).forEach(acao => {
        const prof = getProfissional(acao);
        const proc = getProcedimento(acao.codigo);
        const qtd = parseInt(acao.quantidade, 10) || 1;

        const chaveProf = prof.id ? `id_${prof.id}` : `cns_${prof.cns || 'unk'}`;
        const chaveProc = proc.codigo;
        const chaveComposta = `${mesFicha}|${chaveProf}|${chaveProc}`;

        if (!mapa.has(chaveComposta)) {
          mapa.set(chaveComposta, {
            mes: mesFicha,
            profissionalId: prof.id,
            profissionalNome: prof.nome,
            profissionalCbo: prof.cbo || acao.cbo || '-',
            profissionalCns: prof.cns || acao.cns || '-',
            procedimentoCodigo: proc.codigo,
            procedimentoDescricao: proc.observacao,
            quantidadeTotal: 0,
            totalLancamentos: 0
          });
        }

        const reg = mapa.get(chaveComposta);
        reg.quantidadeTotal += qtd;
        reg.totalLancamentos += 1;
      });
    });

    return Array.from(mapa.values());
  }, [fichas, profissionais, procedimentos]);

  // Aplica os filtros selecionados
  const registrosFiltrados = useMemo(() => {
    const buscaTrim = buscaTexto.trim();

    return registrosAgregados.filter(item => {
      if (mesFiltro !== 'todos' && item.mes !== mesFiltro) {
        return false;
      }
      if (profFiltro !== 'todos' && String(item.profissionalId) !== String(profFiltro) && item.profissionalNome !== profFiltro) {
        return false;
      }
      if (procFiltro !== 'todos' && item.procedimentoCodigo !== procFiltro) {
        return false;
      }
      if (buscaTrim) {
        const matchNome = matchesSearch(item.profissionalNome, buscaTrim);
        const matchCodigo = matchesSearch(item.procedimentoCodigo, buscaTrim);
        const matchDesc = matchesSearch(item.procedimentoDescricao, buscaTrim);
        if (!matchNome && !matchCodigo && !matchDesc) {
          return false;
        }
      }
      return true;
    }).sort((a, b) => {
      switch (ordenacao) {
        case 'qtd-desc':
          return b.quantidadeTotal - a.quantidadeTotal;
        case 'qtd-asc':
          return a.quantidadeTotal - b.quantidadeTotal;
        case 'prof-asc':
          return a.profissionalNome.localeCompare(b.profissionalNome, 'pt-BR');
        case 'prof-desc':
          return b.profissionalNome.localeCompare(a.profissionalNome, 'pt-BR');
        case 'proc-asc':
          return a.procedimentoCodigo.localeCompare(b.procedimentoCodigo);
        case 'mes-desc':
          return b.mes.localeCompare(a.mes) || (b.quantidadeTotal - a.quantidadeTotal);
        case 'mes-asc':
          return a.mes.localeCompare(b.mes) || (b.quantidadeTotal - a.quantidadeTotal);
        default:
          return b.quantidadeTotal - a.quantidadeTotal;
      }
    });
  }, [registrosAgregados, mesFiltro, profFiltro, procFiltro, buscaTexto, ordenacao]);

  // Indicadores totais do filtro ativo
  const totalGeralQuantidade = useMemo(() => {
    return registrosFiltrados.reduce((acc, curr) => acc + curr.quantidadeTotal, 0);
  }, [registrosFiltrados]);

  const totalGeralLancamentos = useMemo(() => {
    return registrosFiltrados.reduce((acc, curr) => acc + curr.totalLancamentos, 0);
  }, [registrosFiltrados]);

  const totalProfissionaisAtivos = useMemo(() => {
    return new Set(registrosFiltrados.map(r => r.profissionalNome)).size;
  }, [registrosFiltrados]);

  const totalProcedimentosDiferentes = useMemo(() => {
    return new Set(registrosFiltrados.map(r => r.procedimentoCodigo)).size;
  }, [registrosFiltrados]);

  // Agrupamento por Profissional para visualização em Cards/Seções
  const agrupadoPorProfissional = useMemo(() => {
    const mapa = new Map();
    registrosFiltrados.forEach(item => {
      const nome = item.profissionalNome;
      if (!mapa.has(nome)) {
        mapa.set(nome, {
          nome,
          cbo: item.profissionalCbo,
          cns: item.profissionalCns,
          quantidadeTotal: 0,
          lancamentosTotal: 0,
          itens: []
        });
      }
      const p = mapa.get(nome);
      p.quantidadeTotal += item.quantidadeTotal;
      p.lancamentosTotal += item.totalLancamentos;
      p.itens.push(item);
    });
    return Array.from(mapa.values()).sort((a, b) => b.quantidadeTotal - a.quantidadeTotal);
  }, [registrosFiltrados]);

  // Agrupamento por Procedimento para visualização em Cards/Seções
  const agrupadoPorProcedimento = useMemo(() => {
    const mapa = new Map();
    registrosFiltrados.forEach(item => {
      const cod = item.procedimentoCodigo;
      if (!mapa.has(cod)) {
        mapa.set(cod, {
          codigo: cod,
          descricao: item.procedimentoDescricao,
          quantidadeTotal: 0,
          lancamentosTotal: 0,
          itens: []
        });
      }
      const proc = mapa.get(cod);
      proc.quantidadeTotal += item.quantidadeTotal;
      proc.lancamentosTotal += item.totalLancamentos;
      proc.itens.push(item);
    });
    return Array.from(mapa.values()).sort((a, b) => b.quantidadeTotal - a.quantidadeTotal);
  }, [registrosFiltrados]);

  // Tabela Comparativa de Evolução Mensal (Procedimento x Mês)
  const evolucaoMensal = useMemo(() => {
    // Linhas: chave procedimento -> colunas: meses
    const procsMap = new Map();
    const meses = Array.from(new Set(registrosFiltrados.map(r => r.mes))).sort();

    registrosFiltrados.forEach(r => {
      if (!procsMap.has(r.procedimentoCodigo)) {
        procsMap.set(r.procedimentoCodigo, {
          codigo: r.procedimentoCodigo,
          descricao: r.procedimentoDescricao,
          porMes: {},
          totalGeral: 0
        });
      }
      const p = procsMap.get(r.procedimentoCodigo);
      p.porMes[r.mes] = (p.porMes[r.mes] || 0) + r.quantidadeTotal;
      p.totalGeral += r.quantidadeTotal;
    });

    return {
      meses,
      linhas: Array.from(procsMap.values()).sort((a, b) => b.totalGeral - a.totalGeral)
    };
  }, [registrosFiltrados]);

  // Exportar dados para CSV
  const handleExportarCsv = () => {
    if (registrosFiltrados.length === 0) {
      alert("Nenhum dado para exportar com os filtros atuais.");
      return;
    }

    const cabecalho = ["Mês", "Profissional", "CBO", "CNS", "Código Procedimento", "Procedimento", "Quantidade de Atendimentos", "Lançamentos"];
    const linhas = registrosFiltrados.map(r => [
      `"${formatMesExibicao(r.mes)}"`,
      `"${r.profissionalNome}"`,
      `"${r.profissionalCbo}"`,
      `"${r.profissionalCns}"`,
      `"${r.procedimentoCodigo}"`,
      `"${r.procedimentoDescricao.replace(/"/g, '""')}"`,
      r.quantidadeTotal,
      r.totalLancamentos
    ]);

    const csvContent = "\uFEFF" + [cabecalho.join(";"), ...linhas.map(l => l.join(";"))].join("\r\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const timestamp = new Date().toISOString().slice(0, 10);
    link.setAttribute("href", url);
    link.setAttribute("download", `relatorio_producao_raas_${mesFiltro}_${timestamp}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleImprimir = () => {
    window.print();
  };

  return (
    <div>
      {/* Cabeçalho da Página */}
      <div className="page-header flex justify-between items-center no-print" style={{ flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 className="page-title flex items-center gap-3">
            <BarChart3 size={32} color="var(--primary-color)" />
            Análise de Dados e Produção
          </h1>
          <p style={{ color: 'var(--text-muted)' }}>
            Histórico analítico consolidado por mês, profissional e procedimento (dados desidentificados de pacientes).
          </p>
        </div>

        <div className="flex gap-2">
          <button className="btn btn-outline" onClick={handleExportarCsv} title="Exportar tabela atual para planilha Excel/CSV">
            <Download size={18} /> Exportar CSV
          </button>
          <button className="btn btn-primary" onClick={handleImprimir} title="Imprimir relatório analítico formatado">
            <Printer size={18} /> Imprimir Relatório
          </button>
        </div>
      </div>

      {/* Título específico para quando imprimir no papel */}
      <div className="print-only" style={{ marginBottom: '1.5rem', textAlign: 'center' }}>
        <h2 style={{ fontSize: '1.4rem', fontWeight: 700 }}>RELATÓRIO ANALÍTICO DE ATENDIMENTOS E PRODUÇÃO RAAS</h2>
        <p style={{ fontSize: '0.9rem', color: '#475569' }}>
          Mês de Referência: <strong>{formatMesExibicao(mesFiltro)}</strong> | Emitido em: {new Date().toLocaleDateString('pt-BR')}
        </p>
      </div>

      {/* Painel de Filtros e Busca */}
      <div className="card mb-4 no-print" style={{ padding: '1.25rem' }}>
        <div className="flex items-center gap-2 mb-3" style={{ color: 'var(--primary-color)', fontWeight: 600 }}>
          <Filter size={18} />
          <span>Filtros do Relatório</span>
        </div>

        <div className="grid grid-cols-4 gap-4" style={{ alignItems: 'end' }}>
          <div>
            <label className="form-label flex items-center gap-1">
              <Calendar size={14} /> Mês de Atendimento
            </label>
            <select 
              className="form-control" 
              value={mesFiltro} 
              onChange={e => setMesFiltro(e.target.value)}
              style={{ fontWeight: 600 }}
            >
              <option value="todos">Todos os Meses</option>
              {mesesDisponiveis.map(m => (
                <option key={m} value={m}>{formatMesExibicao(m)}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="form-label flex items-center gap-1">
              <Users size={14} /> Profissional
            </label>
            <select 
              className="form-control" 
              value={profFiltro} 
              onChange={e => setProfFiltro(e.target.value)}
            >
              <option value="todos">Todos os Profissionais</option>
              {profissionais.map(p => (
                <option key={p.id} value={p.id}>{p.nome}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="form-label flex items-center gap-1">
              <Layers size={14} /> Procedimento
            </label>
            <select 
              className="form-control" 
              value={procFiltro} 
              onChange={e => setProcFiltro(e.target.value)}
            >
              <option value="todos">Todos os Procedimentos</option>
              {procedimentos.map(proc => (
                <option key={proc.id} value={proc.codigo}>
                  {proc.codigo} - {proc.observacao}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="form-label flex items-center gap-1">
              <Search size={14} /> Busca Rápida
            </label>
            <input 
              type="text" 
              className="form-control" 
              placeholder="Profissional ou procedimento..." 
              value={buscaTexto}
              onChange={e => setBuscaTexto(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Cards de Métricas e Indicadores (KPIs) */}
      <div className="grid grid-cols-4 gap-4 mb-4">
        <div className="card" style={{ borderLeft: '4px solid var(--primary-color)' }}>
          <h3 style={{ color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase', fontWeight: 600 }}>
            Total de Atendimentos
          </h3>
          <p style={{ fontSize: '2.25rem', fontWeight: 700, marginTop: '0.5rem', color: 'var(--primary-color)' }}>
            {totalGeralQuantidade.toLocaleString('pt-BR')}
          </p>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Soma de procedimentos realizados
          </span>
        </div>

        <div className="card" style={{ borderLeft: '4px solid #10b981' }}>
          <h3 style={{ color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase', fontWeight: 600 }}>
            Registros / Lançamento
          </h3>
          <p style={{ fontSize: '2.25rem', fontWeight: 700, marginTop: '0.5rem', color: '#10b981' }}>
            {totalGeralLancamentos.toLocaleString('pt-BR')}
          </p>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Registros de produção no período
          </span>
        </div>

        <div className="card" style={{ borderLeft: '4px solid #8b5cf6' }}>
          <h3 style={{ color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase', fontWeight: 600 }}>
            Profissionais Ativos
          </h3>
          <p style={{ fontSize: '2.25rem', fontWeight: 700, marginTop: '0.5rem', color: '#8b5cf6' }}>
            {totalProfissionaisAtivos}
          </p>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Com atendimento registrado
          </span>
        </div>

        <div className="card" style={{ borderLeft: '4px solid #f59e0b' }}>
          <h3 style={{ color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase', fontWeight: 600 }}>
            Tipos de Procedimento
          </h3>
          <p style={{ fontSize: '2.25rem', fontWeight: 700, marginTop: '0.5rem', color: '#f59e0b' }}>
            {totalProcedimentosDiferentes}
          </p>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Códigos distintos executados
          </span>
        </div>
      </div>

      {/* Seletor de Modo de Visualização (Tabs) */}
      <div className="flex justify-between items-center mb-4 no-print" style={{ flexWrap: 'wrap', gap: '1rem' }}>
        <div className="flex gap-2">
          <button 
            className={`btn ${viewTab === 'consolidada' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setViewTab('consolidada')}
          >
            <Activity size={16} /> Visão Consolidada
          </button>
          <button 
            className={`btn ${viewTab === 'profissional' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setViewTab('profissional')}
          >
            <Briefcase size={16} /> Agrupado por Profissional ({agrupadoPorProfissional.length})
          </button>
          <button 
            className={`btn ${viewTab === 'procedimento' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setViewTab('procedimento')}
          >
            <Layers size={16} /> Agrupado por Procedimento ({agrupadoPorProcedimento.length})
          </button>
          <button 
            className={`btn ${viewTab === 'evolucao' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setViewTab('evolucao')}
          >
            <FileSpreadsheet size={16} /> Histórico Mensal Lado a Lado
          </button>
        </div>

        {viewTab === 'consolidada' && (
          <div className="flex items-center gap-2">
            <ArrowUpDown size={16} color="var(--text-muted)" />
            <span style={{ fontSize: '0.875rem', color: 'var(--text-muted)', fontWeight: 500 }}>Ordenar por:</span>
            <select 
              className="form-control" 
              value={ordenacao} 
              onChange={e => setOrdenacao(e.target.value)}
              style={{ width: 'auto', padding: '0.4rem 0.8rem' }}
            >
              <option value="qtd-desc">Maior Quantidade</option>
              <option value="qtd-asc">Menor Quantidade</option>
              <option value="prof-asc">Profissional (A-Z)</option>
              <option value="prof-desc">Profissional (Z-A)</option>
              <option value="mes-desc">Mês mais recente</option>
              <option value="mes-asc">Mês mais antigo</option>
              <option value="proc-asc">Código do Procedimento</option>
            </select>
          </div>
        )}
      </div>

      {/* ABA 1: VISÃO CONSOLIDADA */}
      {viewTab === 'consolidada' && (
        <div className="card">
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th style={{ width: '110px' }}>Mês</th>
                  <th>Profissional Executante</th>
                  <th style={{ width: '130px' }}>Código</th>
                  <th>Procedimento Realizado</th>
                  <th style={{ width: '160px', textAlign: 'right' }}>Qtd. Atendimentos</th>
                  <th style={{ width: '120px', textAlign: 'right' }}>Lançamentos</th>
                  <th style={{ width: '110px', textAlign: 'right' }}>% Produção</th>
                </tr>
              </thead>
              <tbody>
                {registrosFiltrados.map((item, idx) => {
                  const perc = totalGeralQuantidade > 0 
                    ? ((item.quantidadeTotal / totalGeralQuantidade) * 100).toFixed(1) 
                    : 0;

                  return (
                    <tr key={idx}>
                      <td style={{ fontWeight: 600, color: 'var(--primary-color)' }}>
                        {formatMesExibicao(item.mes)}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{item.profissionalNome}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          CBO: {item.profissionalCbo} | CNS: {item.profissionalCns}
                        </div>
                      </td>
                      <td>
                        <span style={{ 
                          fontFamily: 'monospace', 
                          fontWeight: 700, 
                          backgroundColor: '#f1f5f9', 
                          padding: '0.2rem 0.5rem', 
                          borderRadius: '4px' 
                        }}>
                          {item.procedimentoCodigo}
                        </span>
                      </td>
                      <td style={{ color: '#334155' }}>
                        {item.procedimentoDescricao}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700, fontSize: '1rem', color: 'var(--primary-color)' }}>
                        {item.quantidadeTotal.toLocaleString('pt-BR')}
                      </td>
                      <td style={{ textAlign: 'right', color: 'var(--text-muted)' }}>
                        {item.totalLancamentos}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <span style={{ 
                          backgroundColor: '#e0f2fe', 
                          color: '#0369a1', 
                          padding: '0.15rem 0.5rem', 
                          borderRadius: '10px', 
                          fontSize: '0.75rem', 
                          fontWeight: 600 
                        }}>
                          {perc}%
                        </span>
                      </td>
                    </tr>
                  );
                })}

                {registrosFiltrados.length === 0 && (
                  <tr>
                    <td colSpan="7" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
                      Nenhum atendimento encontrado para os filtros selecionados.
                    </td>
                  </tr>
                )}
              </tbody>
              {registrosFiltrados.length > 0 && (
                <tfoot>
                  <tr style={{ backgroundColor: '#f8fafc', fontWeight: 700, borderTop: '2px solid var(--border-color)' }}>
                    <td colSpan="4" style={{ textAlign: 'right' }}>TOTAL GERAL CONSOLIDADO:</td>
                    <td style={{ textAlign: 'right', color: 'var(--primary-color)', fontSize: '1.1rem' }}>
                      {totalGeralQuantidade.toLocaleString('pt-BR')}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {totalGeralLancamentos.toLocaleString('pt-BR')}
                    </td>
                    <td style={{ textAlign: 'right' }}>100%</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}

      {/* ABA 2: AGRUPADO POR PROFISSIONAL */}
      {viewTab === 'profissional' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {agrupadoPorProfissional.map((prof, idx) => (
            <div key={idx} className="card" style={{ padding: '1.5rem' }}>
              {/* Cabeçalho do Profissional */}
              <div className="flex justify-between items-center" style={{ borderBottom: '2px solid var(--border-color)', paddingBottom: '1rem', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                  <div style={{ 
                    width: '44px', 
                    height: '44px', 
                    borderRadius: '10px', 
                    backgroundColor: '#e0f2fe', 
                    color: '#0284c7', 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center',
                    fontWeight: 700,
                    fontSize: '1.1rem'
                  }}>
                    {prof.nome.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}>
                      {prof.nome}
                    </h3>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.2rem', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                      <span>CBO: <strong style={{ color: 'var(--text-main)' }}>{prof.cbo}</strong></span>
                      <span>CNS: <strong style={{ color: 'var(--text-main)' }}>{prof.cns}</strong></span>
                      <span>Procedimentos distintos: <strong style={{ color: 'var(--text-main)' }}>{prof.itens.length}</strong></span>
                    </div>
                  </div>
                </div>

                <div style={{ 
                  backgroundColor: '#f0fdf4', 
                  border: '1px solid #bbf7d0', 
                  borderRadius: '10px', 
                  padding: '0.5rem 1.25rem',
                  textAlign: 'right'
                }}>
                  <span style={{ fontSize: '0.75rem', color: '#166534', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    Total de Atendimentos
                  </span>
                  <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#15803d', lineHeight: 1.1 }}>
                    {prof.quantidadeTotal.toLocaleString('pt-BR')}
                  </div>
                </div>
              </div>

              {/* Fichas de Procedimentos do Profissional - Dispostas verticalmente uma abaixo da outra */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                {prof.itens.map((item, subIdx) => {
                  const perc = prof.quantidadeTotal > 0 
                    ? ((item.quantidadeTotal / prof.quantidadeTotal) * 100).toFixed(0) 
                    : 0;

                  return (
                    <div 
                      key={subIdx} 
                      style={{
                        backgroundColor: '#ffffff',
                        border: '1px solid var(--border-color)',
                        borderRadius: '10px',
                        padding: '1rem 1.25rem',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '1.25rem',
                        flexWrap: 'wrap',
                        boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
                        transition: 'border-color 0.2s ease'
                      }}
                    >
                      {/* Lado esquerdo: Código e Procedimento */}
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', flex: 1, minWidth: '300px' }}>
                        <span style={{
                          fontFamily: 'monospace',
                          fontWeight: 800,
                          fontSize: '0.95rem',
                          backgroundColor: '#0284c7',
                          color: '#ffffff',
                          padding: '0.35rem 0.65rem',
                          borderRadius: '6px',
                          whiteSpace: 'nowrap',
                          marginTop: '0.1rem'
                        }}>
                          {item.procedimentoCodigo}
                        </span>

                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 600, fontSize: '0.98rem', color: 'var(--text-main)', lineHeight: 1.35 }}>
                            {item.procedimentoDescricao}
                          </div>
                          
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '0.4rem', fontSize: '0.825rem', color: 'var(--text-muted)', flexWrap: 'wrap' }}>
                            <span style={{ backgroundColor: '#f1f5f9', padding: '0.15rem 0.5rem', borderRadius: '4px', fontWeight: 600, color: '#334155' }}>
                              Mês: {formatMesExibicao(item.mes)}
                            </span>
                            <span>•</span>
                            <span>{item.totalLancamentos} lançamento(s)</span>
                            <span>•</span>
                            <span style={{ color: '#0369a1', fontWeight: 600 }}>{perc}% da produção do profissional</span>
                          </div>
                        </div>
                      </div>

                      {/* Lado direito: Quantidade em Destaque */}
                      <div style={{ 
                        display: 'flex', 
                        alignItems: 'center', 
                        gap: '1.5rem',
                        backgroundColor: '#f8fafc',
                        padding: '0.5rem 1rem',
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0',
                        textAlign: 'right',
                        minWidth: '160px',
                        justifyContent: 'flex-end'
                      }}>
                        <div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>
                            Quantidade
                          </div>
                          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--primary-color)', lineHeight: 1.1 }}>
                            {item.quantidadeTotal.toLocaleString('pt-BR')}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {agrupadoPorProfissional.length === 0 && (
            <div className="card" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
              Nenhum profissional encontrado com os filtros selecionados.
            </div>
          )}
        </div>
      )}

      {/* ABA 3: AGRUPADO POR PROCEDIMENTO */}
      {viewTab === 'procedimento' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {agrupadoPorProcedimento.map((proc, idx) => (
            <div key={idx} className="card" style={{ padding: '1.5rem' }}>
              {/* Cabeçalho do Procedimento */}
              <div className="flex justify-between items-center" style={{ borderBottom: '2px solid var(--border-color)', paddingBottom: '1rem', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: '300px' }}>
                  <span style={{ 
                    fontFamily: 'monospace', 
                    fontSize: '1.1rem', 
                    fontWeight: 800, 
                    backgroundColor: '#0284c7', 
                    color: '#ffffff', 
                    padding: '0.35rem 0.75rem', 
                    borderRadius: '8px',
                    whiteSpace: 'nowrap'
                  }}>
                    {proc.codigo}
                  </span>
                  <div>
                    <h3 style={{ fontSize: '1.2rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
                      {proc.descricao}
                    </h3>
                    <div style={{ fontSize: '0.825rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                      Executado por <strong>{proc.itens.length}</strong> profissional(is) no período
                    </div>
                  </div>
                </div>

                <div style={{ 
                  backgroundColor: '#f0f9ff', 
                  border: '1px solid #bae6fd', 
                  borderRadius: '10px', 
                  padding: '0.5rem 1.25rem',
                  textAlign: 'right'
                }}>
                  <span style={{ fontSize: '0.75rem', color: '#0369a1', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    Total de Atendimentos
                  </span>
                  <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--primary-color)', lineHeight: 1.1 }}>
                    {proc.quantidadeTotal.toLocaleString('pt-BR')}
                  </div>
                </div>
              </div>

              {/* Fichas de Profissionais do Procedimento - Dispostas verticalmente uma abaixo da outra */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                {proc.itens.map((item, subIdx) => {
                  const perc = proc.quantidadeTotal > 0 
                    ? ((item.quantidadeTotal / proc.quantidadeTotal) * 100).toFixed(0) 
                    : 0;

                  return (
                    <div 
                      key={subIdx} 
                      style={{
                        backgroundColor: '#ffffff',
                        border: '1px solid var(--border-color)',
                        borderRadius: '10px',
                        padding: '1rem 1.25rem',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '1.25rem',
                        flexWrap: 'wrap',
                        boxShadow: '0 1px 2px rgba(0,0,0,0.04)'
                      }}
                    >
                      <div style={{ flex: 1, minWidth: '280px' }}>
                        <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-main)' }}>
                          {item.profissionalNome}
                        </div>
                        <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.3rem', fontSize: '0.825rem', color: 'var(--text-muted)', flexWrap: 'wrap' }}>
                          <span style={{ backgroundColor: '#f1f5f9', padding: '0.15rem 0.5rem', borderRadius: '4px', fontWeight: 600, color: '#334155' }}>
                            Mês: {formatMesExibicao(item.mes)}
                          </span>
                          <span>CBO: <strong>{item.profissionalCbo}</strong></span>
                          <span>CNS: <strong>{item.profissionalCns}</strong></span>
                          <span>•</span>
                          <span style={{ color: '#16a34a', fontWeight: 600 }}>{perc}% da demanda deste código</span>
                        </div>
                      </div>

                      <div style={{ 
                        display: 'flex', 
                        alignItems: 'center', 
                        gap: '1.5rem',
                        backgroundColor: '#f8fafc',
                        padding: '0.5rem 1rem',
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0',
                        textAlign: 'right',
                        minWidth: '160px',
                        justifyContent: 'flex-end'
                      }}>
                        <div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>
                            Quantidade
                          </div>
                          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#10b981', lineHeight: 1.1 }}>
                            {item.quantidadeTotal.toLocaleString('pt-BR')}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {agrupadoPorProcedimento.length === 0 && (
            <div className="card" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
              Nenhum procedimento encontrado com os filtros selecionados.
            </div>
          )}
        </div>
      )}

      {/* ABA 4: HISTÓRICO MENSAL LADO A LADO */}
      {viewTab === 'evolucao' && (
        <div className="card">
          <div className="mb-3">
            <h3 style={{ fontWeight: 700, fontSize: '1.1rem' }}>Comparativo Mês a Mês por Procedimento</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Acompanhe a variação do volume de atendimento de cada código ao longo do tempo.
            </p>
          </div>

          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th style={{ width: '130px' }}>Código</th>
                  <th>Procedimento</th>
                  {evolucaoMensal.meses.map(m => (
                    <th key={m} style={{ textAlign: 'right', minWidth: '100px' }}>
                      {formatMesExibicao(m)}
                    </th>
                  ))}
                  <th style={{ textAlign: 'right', minWidth: '110px' }}>Total Geral</th>
                </tr>
              </thead>
              <tbody>
                {evolucaoMensal.linhas.map((linha, idx) => (
                  <tr key={idx}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--primary-color)' }}>
                      {linha.codigo}
                    </td>
                    <td style={{ fontWeight: 500 }}>
                      {linha.descricao}
                    </td>
                    {evolucaoMensal.meses.map(m => {
                      const val = linha.porMes[m] || 0;
                      return (
                        <td key={m} style={{ textAlign: 'right', fontWeight: val > 0 ? 700 : 400, color: val > 0 ? 'var(--text-main)' : '#94a3b8' }}>
                          {val > 0 ? val.toLocaleString('pt-BR') : '-'}
                        </td>
                      );
                    })}
                    <td style={{ textAlign: 'right', fontWeight: 800, color: 'var(--primary-color)', fontSize: '1rem' }}>
                      {linha.totalGeral.toLocaleString('pt-BR')}
                    </td>
                  </tr>
                ))}

                {evolucaoMensal.linhas.length === 0 && (
                  <tr>
                    <td colSpan={evolucaoMensal.meses.length + 3} style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
                      Nenhum dado encontrado para gerar o histórico mensal.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
