import React, { useState, useMemo } from 'react';
import {
  Search, Plus, Printer, List, FilePlus, Trash2, Edit, X,
  BarChart3, Download, AlertTriangle, Calendar, Users, UserPlus
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { matchesSearch, getSearchScore } from '../utils/text';
import { getMesAtual, getDataAtualIso, getMesFromData } from '../utils/dates';
import { formatSUS, formatCPF, formatDateBR } from '../utils/masks';
import { onlyDigits } from '../utils/duplicates';
import BpaIPrintView from '../components/BpaIPrintView';

export default function BpaI() {
  const {
    pacientes,
    profissionais,
    procedimentos,
    bpaIRegistros,
    bpaTablesReady,
    addPaciente,
    addBpaIRegistro,
    updateBpaIRegistro,
    deleteBpaIRegistro,
    deleteBpaIFichaProfissional
  } = useApp();

  const [mesSelecionado, setMesSelecionado] = useState(getMesAtual());
  const [activeTab, setActiveTab] = useState('lista'); // 'lista' | 'edicao' | 'analise'
  const [isPrintMode, setIsPrintMode] = useState(false);

  // Lista mensal
  const [buscaLista, setBuscaLista] = useState('');
  const [profissionalFiltroLista, setProfissionalFiltroLista] = useState('todos');
  const [selectedProfIds, setSelectedProfIds] = useState([]);

  // Edição por profissional
  const [profissionalSelecionadoId, setProfissionalSelecionadoId] = useState('');
  const [equipeInput, setEquipeInput] = useState('');
  const [pacienteSelecionado, setPacienteSelecionado] = useState(null);
  const [buscaPacienteInput, setBuscaPacienteInput] = useState('');
  const [mostrarSugestoesPaciente, setMostrarSugestoesPaciente] = useState(false);

  // Modal de cadastro rápido de paciente
  const [isNovoPacienteOpen, setIsNovoPacienteOpen] = useState(false);
  const [salvandoPaciente, setSalvandoPaciente] = useState(false);
  const [novoPacienteForm, setNovoPacienteForm] = useState({
    nome: '',
    cartao_sus: '',
    cpf: '',
    sexo: '',
    data_nascimento: '',
    nome_mae: '',
    endereco: '',
    telefone: '',
    cid_principal: ''
  });

  const [editingReg, setEditingReg] = useState(null);
  const [formReg, setFormReg] = useState({
    data_atendimento: getDataAtualIso(),
    procedimento_codigo: '',
    quantidade: '1',
    cid: '',
    carater_atendimento: '01',
    nacionalidade: 'Brasileira',
    raca_cor: '',
    etnia: '',
    cod_ibge_municipio: '',
    servico: '',
    classificacao: '',
    cnpj: '',
    numero_autorizacao: ''
  });

  // Análise de Dados BPA-I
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

  const formatDateToBR = (dateStr) => {
    if (!dateStr) return '';
    if (dateStr.includes('/')) return dateStr;
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return dateStr;
  };

  const profOrdenados = useMemo(
    () => [...profissionais].sort((a, b) => compararNome(a.nome, b.nome)),
    [profissionais]
  );

  // Registros do mês selecionado
  const registrosDoMes = useMemo(
    () => bpaIRegistros.filter(r => r.mes_atendimento === mesSelecionado),
    [bpaIRegistros, mesSelecionado]
  );

  // Agrupa os registros do mês por Profissional (1 ficha BPA-I por profissional/mês)
  const fichasPorProfissional = useMemo(() => {
    const mapa = new Map();
    registrosDoMes.forEach(reg => {
      const pId = Number(reg.profissional_id);
      const prof = profissionais.find(p => Number(p.id) === pId);
      if (!prof) return;
      if (!mapa.has(pId)) {
        mapa.set(pId, {
          profissional: prof,
          registros: [],
          totalAtendimentos: 0,
          pacientesUnicos: new Set()
        });
      }
      const entry = mapa.get(pId);
      entry.registros.push(reg);
      entry.totalAtendimentos += parseInt(reg.quantidade, 10) || 1;
      entry.pacientesUnicos.add(Number(reg.paciente_id));
    });

    return Array.from(mapa.values())
      .filter(item => {
        if (profissionalFiltroLista !== 'todos' && String(item.profissional.id) !== String(profissionalFiltroLista)) {
          return false;
        }
        if (buscaLista.trim()) {
          const matchProf =
            matchesSearch(item.profissional.nome, buscaLista) ||
            matchesSearch(item.profissional.cbo, buscaLista) ||
            matchesSearch(item.profissional.cns, buscaLista);
          const matchPaciente = item.registros.some(r => {
            const pac = pacientes.find(p => Number(p.id) === Number(r.paciente_id));
            return pac && (matchesSearch(pac.nome, buscaLista) || matchesSearch(pac.cartao_sus, buscaLista));
          });
          return matchProf || matchPaciente;
        }
        return true;
      })
      .sort((a, b) => compararNome(a.profissional.nome, b.profissional.nome));
  }, [registrosDoMes, profissionais, pacientes, profissionalFiltroLista, buscaLista]);

  // Profissional selecionado na aba de lançamento
  const profissionalAtual = profissionais.find(p => String(p.id) === String(profissionalSelecionadoId)) || null;

  const registrosFichaAtual = useMemo(() => {
    if (!profissionalAtual) return [];
    return registrosDoMes
      .filter(r => Number(r.profissional_id) === Number(profissionalAtual.id))
      .sort((a, b) => String(a.data_atendimento || '').localeCompare(String(b.data_atendimento || '')));
  }, [registrosDoMes, profissionalAtual]);

  // Busca inteligente de pacientes (Nome + Data de Nascimento)
  const resultadosBuscaPaciente = buscaPacienteInput.trim()
    ? pacientes
        .filter(item =>
          matchesSearch(item.nome, buscaPacienteInput) ||
          matchesSearch(item.cartao_sus, buscaPacienteInput)
        )
        .sort((a, b) => {
          const scoreA = Math.max(
            getSearchScore(a.nome, buscaPacienteInput),
            getSearchScore(a.cartao_sus, buscaPacienteInput)
          );
          const scoreB = Math.max(
            getSearchScore(b.nome, buscaPacienteInput),
            getSearchScore(b.cartao_sus, buscaPacienteInput)
          );
          if (scoreB !== scoreA) return scoreB - scoreA;
          return compararNome(a.nome, b.nome);
        })
    : [];

  const handleBuscaPaciente = (e) => {
    e.preventDefault();
    if (!buscaPacienteInput.trim()) {
      setMostrarSugestoesPaciente(false);
      return;
    }
    if (resultadosBuscaPaciente.length === 1) {
      handleSelecionarPaciente(resultadosBuscaPaciente[0]);
    } else {
      setMostrarSugestoesPaciente(true);
    }
  };

  const handleSelecionarPaciente = (pac) => {
    setPacienteSelecionado(pac);
    setMostrarSugestoesPaciente(false);
    setFormReg(prev => ({
      ...prev,
      cid: pac.cid_principal || prev.cid || ''
    }));
  };

  const handleAbrirNovoPaciente = (termoInicial = '') => {
    const limpo = String(termoInicial || '').trim();
    const apenasDigitos = onlyDigits(limpo);
    const pareceCartao = apenasDigitos.length >= 6 && apenasDigitos.length === limpo.replace(/[\s.-]/g, '').length;
    setNovoPacienteForm({
      nome: pareceCartao ? '' : limpo,
      cartao_sus: pareceCartao ? formatSUS(apenasDigitos) : '',
      cpf: '',
      sexo: '',
      data_nascimento: '',
      nome_mae: '',
      endereco: '',
      telefone: '',
      cid_principal: ''
    });
    setIsNovoPacienteOpen(true);
  };

  const handleSalvarNovoPaciente = async (e) => {
    e.preventDefault();
    const susLimpo = onlyDigits(novoPacienteForm.cartao_sus);
    if (!novoPacienteForm.nome.trim() || !susLimpo || !novoPacienteForm.data_nascimento.trim() || !novoPacienteForm.nome_mae.trim()) {
      alert('Preencha Nome, Cartão SUS, Data de Nascimento e Nome da Mãe.');
      return;
    }

    const duplicadoSus = pacientes.find(p => onlyDigits(p.cartao_sus) === susLimpo);
    if (duplicadoSus) {
      alert(`Cartão SUS já cadastrado para "${duplicadoSus.nome}".`);
      return;
    }

    setSalvandoPaciente(true);
    const criado = await addPaciente({
      ...novoPacienteForm,
      nome: novoPacienteForm.nome.trim(),
      cartao_sus: formatSUS(novoPacienteForm.cartao_sus),
      cpf: novoPacienteForm.cpf ? formatCPF(novoPacienteForm.cpf) : '',
      data_nascimento: formatDateBR(novoPacienteForm.data_nascimento),
      nome_mae: novoPacienteForm.nome_mae.trim()
    });
    setSalvandoPaciente(false);

    if (criado) {
      handleSelecionarPaciente(criado);
      setBuscaPacienteInput('');
      setIsNovoPacienteOpen(false);
    }
  };

  const handleSalvarRegistro = async (e) => {
    e.preventDefault();
    if (!profissionalAtual) {
      alert('Selecione um profissional primeiro.');
      return;
    }
    if (!pacienteSelecionado) {
      alert('Selecione um paciente para lançar o procedimento.');
      return;
    }
    if (!formReg.procedimento_codigo || !formReg.data_atendimento) {
      alert('Preencha a data do atendimento e o procedimento.');
      return;
    }

    const mesDaData = getMesFromData(formReg.data_atendimento);
    const res = await addBpaIRegistro({
      mes_atendimento: mesDaData || mesSelecionado,
      profissional_id: profissionalAtual.id,
      cns_profissional: profissionalAtual.cns,
      cbo: profissionalAtual.cbo,
      equipe: equipeInput.trim(),
      paciente_id: pacienteSelecionado.id,
      ...formReg
    });

    if (res) {
      if (res.mesCorreto && res.mesCorreto !== mesSelecionado) {
        setMesSelecionado(res.mesCorreto);
        alert(
          `Atenção: A data informada (${formatDateToBR(formReg.data_atendimento)}) pertence a ${formatMesExibicao(res.mesCorreto)}. O lançamento foi salvo automaticamente na competência ${formatMesExibicao(res.mesCorreto)}!`
        );
      }
      setPacienteSelecionado(null);
      setBuscaPacienteInput('');
      setFormReg(prev => ({
        ...prev,
        quantidade: '1',
        cid: '',
        numero_autorizacao: ''
      }));
    }
  };

  const handleSalvarEdicaoReg = async (e) => {
    e.preventDefault();
    if (!editingReg) return;
    const res = await updateBpaIRegistro(editingReg.id, editingReg);
    if (res) {
      if (res.mesCorreto && res.mesCorreto !== mesSelecionado) {
        setMesSelecionado(res.mesCorreto);
        alert(`Registro movido para a competência ${formatMesExibicao(res.mesCorreto)} conforme a data informada.`);
      }
      setEditingReg(null);
    }
  };

  const isAllSelected =
    fichasPorProfissional.length > 0 &&
    fichasPorProfissional.every(item => selectedProfIds.includes(item.profissional.id));

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedProfIds([]);
    } else {
      setSelectedProfIds(fichasPorProfissional.map(item => item.profissional.id));
    }
  };

  const toggleProfSelection = (id) => {
    setSelectedProfIds(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  // Monta estrutura de impressão BPA-I
  const fichasParaImprimir = useMemo(() => {
    if (!isPrintMode) return [];
    const buildFicha = (prof, regs) => ({
      profissional: prof,
      mesAtendimento: mesSelecionado,
      equipe: equipeInput || regs.find(r => r.equipe)?.equipe || '',
      registros: regs.map(r => ({
        registro: r,
        paciente: pacientes.find(p => Number(p.id) === Number(r.paciente_id))
      }))
    });

    if (activeTab === 'edicao' && profissionalAtual) {
      return [buildFicha(profissionalAtual, registrosFichaAtual)];
    }
    return selectedProfIds
      .map(pId => {
        const item = fichasPorProfissional.find(f => Number(f.profissional.id) === Number(pId));
        if (!item) return null;
        return buildFicha(item.profissional, item.registros);
      })
      .filter(Boolean);
  }, [isPrintMode, activeTab, profissionalAtual, registrosFichaAtual, selectedProfIds, fichasPorProfissional, mesSelecionado, equipeInput, pacientes]);

  // Análise de Dados BPA-I
  const mesesDisponiveis = useMemo(() => {
    const s = new Set();
    bpaIRegistros.forEach(r => r.mes_atendimento && s.add(r.mes_atendimento));
    return Array.from(s).sort().reverse();
  }, [bpaIRegistros]);

  const analiseFiltrada = useMemo(() => {
    const mapa = new Map();
    bpaIRegistros.forEach(reg => {
      if (analiseMes !== 'todos' && reg.mes_atendimento !== analiseMes) return;
      if (analiseProf !== 'todos' && String(reg.profissional_id) !== String(analiseProf)) return;
      if (analiseProc !== 'todos' && reg.procedimento_codigo !== analiseProc) return;

      const prof = profissionais.find(p => Number(p.id) === Number(reg.profissional_id));
      const proc = procedimentos.find(p => p.codigo === reg.procedimento_codigo);
      const profNome = prof?.nome || 'Profissional não identificado';
      const procDesc = proc?.observacao || 'Procedimento não cadastrado';

      if (analiseBusca.trim()) {
        const ok =
          matchesSearch(profNome, analiseBusca) ||
          matchesSearch(reg.procedimento_codigo, analiseBusca) ||
          matchesSearch(procDesc, analiseBusca);
        if (!ok) return;
      }

      const key = `${reg.mes_atendimento}|${reg.profissional_id}|${reg.procedimento_codigo}`;
      if (!mapa.has(key)) {
        mapa.set(key, {
          mes: reg.mes_atendimento,
          profissionalNome: profNome,
          cbo: reg.cbo || prof?.cbo || '-',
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
  }, [bpaIRegistros, profissionais, procedimentos, analiseMes, analiseProf, analiseProc, analiseBusca]);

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
    a.download = `analise_bpai_${analiseMes}.csv`;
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
              Impressão BPA-I ({fichasParaImprimir.length} ficha(s) de profissional)
            </h2>
            <p style={{ fontSize: '0.875rem', color: '#94a3b8' }}>
              Competência: {formatMesExibicao(mesSelecionado)} • CAPS I (CNES 5057485)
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
        <BpaIPrintView fichas={fichasParaImprimir} />
      </div>
    );
  }

  return (
    <div>
      <div className="page-header flex justify-between items-center" style={{ flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 className="page-title">BPA-I (Dados Individualizados)</h1>
          <p style={{ color: 'var(--text-muted)' }}>
            Boletim de Produção Ambulatorial Individualizado por profissional e mês • CAPS I (CNES 5057485)
          </p>
        </div>

        <div className="card" style={{ padding: '0.75rem 1.25rem', marginBottom: 0, display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <label className="form-label" style={{ marginBottom: 0 }}>Mês / Ano:</label>
          <input
            type="month"
            className="form-control"
            value={mesSelecionado}
            onChange={e => {
              setMesSelecionado(e.target.value);
              setSelectedProfIds([]);
            }}
            style={{ width: 'auto', fontWeight: 600, color: 'var(--primary-color)' }}
          />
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
        <button className={`btn ${activeTab === 'lista' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setActiveTab('lista')}>
          <List size={18} /> Fichas do Mês ({fichasPorProfissional.length})
        </button>
        <button className={`btn ${activeTab === 'edicao' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setActiveTab('edicao')}>
          <FilePlus size={18} /> Lançar / Editar por Profissional
        </button>
        <button className={`btn ${activeTab === 'analise' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setActiveTab('analise')}>
          <BarChart3 size={18} /> Análise de Dados BPA-I
        </button>
      </div>

      {/* TAB 1: LISTA DE FICHAS POR PROFISSIONAL */}
      {activeTab === 'lista' && (
        <div className="card">
          <div className="flex justify-between items-center mb-4" style={{ flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <h3 style={{ fontWeight: 600 }}>Fichas BPA-I em {formatMesExibicao(mesSelecionado)}</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                {fichasPorProfissional.length} profissional(is) com produção BPA-I neste mês.
              </p>
            </div>

            <div className="flex items-center gap-2" style={{ flexWrap: 'wrap' }}>
              <div className="form-control flex items-center" style={{ width: '240px', display: 'flex', gap: '0.5rem' }}>
                <Search size={16} color="var(--text-muted)" />
                <input
                  type="text"
                  placeholder="Buscar profissional ou paciente..."
                  value={buscaLista}
                  onChange={e => setBuscaLista(e.target.value)}
                  style={{ border: 'none', outline: 'none', background: 'transparent', width: '100%', fontSize: '0.875rem' }}
                />
              </div>

              <select
                className="form-control"
                value={profissionalFiltroLista}
                onChange={e => {
                  setProfissionalFiltroLista(e.target.value);
                  setSelectedProfIds([]);
                }}
                style={{ width: 'auto', maxWidth: '240px', fontWeight: 600 }}
              >
                <option value="todos">Todos os Profissionais</option>
                {profOrdenados.map(prof => (
                  <option key={prof.id} value={prof.id}>
                    {prof.nome}
                  </option>
                ))}
              </select>

              {selectedProfIds.length > 0 && (
                <button className="btn btn-secondary" onClick={() => setIsPrintMode(true)}>
                  <Printer size={18} /> Imprimir {selectedProfIds.length} Ficha(s)
                </button>
              )}
            </div>
          </div>

          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th style={{ width: '50px', textAlign: 'center' }}>
                    <input type="checkbox" checked={isAllSelected} onChange={toggleSelectAll} style={{ width: '16px', height: '16px', cursor: 'pointer' }} />
                  </th>
                  <th>Profissional</th>
                  <th>CBO</th>
                  <th>CNS</th>
                  <th>Pacientes / Registros</th>
                  <th>Total Atend.</th>
                  <th style={{ textAlign: 'center' }}>Ações</th>
                </tr>
              </thead>
              <tbody>
                {fichasPorProfissional.map(({ profissional, registros, totalAtendimentos, pacientesUnicos }) => {
                  const isChecked = selectedProfIds.includes(profissional.id);
                  const folhas = Math.max(1, Math.ceil(registros.length / 3));
                  return (
                    <tr key={profissional.id} style={{ backgroundColor: isChecked ? '#f0fdf4' : undefined }}>
                      <td style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleProfSelection(profissional.id)}
                          style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                        />
                      </td>
                      <td><strong>{profissional.nome}</strong></td>
                      <td>{profissional.cbo}</td>
                      <td>{profissional.cns}</td>
                      <td>
                        <span style={{ background: '#eff6ff', color: '#1d4ed8', padding: '0.25rem 0.6rem', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 600 }}>
                          {pacientesUnicos.size} pac. / {registros.length} reg. ({folhas} folha{folhas > 1 ? 's' : ''})
                        </span>
                      </td>
                      <td><strong>{totalAtendimentos}</strong></td>
                      <td style={{ textAlign: 'center' }}>
                        <div className="flex justify-center gap-2">
                          <button
                            className="btn btn-outline"
                            style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }}
                            onClick={() => {
                              setProfissionalSelecionadoId(String(profissional.id));
                              setActiveTab('edicao');
                            }}
                          >
                            <Edit size={14} /> Abrir / Lançar
                          </button>
                          <button
                            className="btn btn-danger"
                            style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }}
                            onClick={() => {
                              if (window.confirm(`Excluir toda a produção BPA-I de "${profissional.nome}" em ${formatMesExibicao(mesSelecionado)}?`)) {
                                deleteBpaIFichaProfissional(profissional.id, mesSelecionado);
                                setSelectedProfIds(prev => prev.filter(id => id !== profissional.id));
                              }
                            }}
                          >
                            <Trash2 size={14} /> Excluir
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {fichasPorProfissional.length === 0 && (
                  <tr>
                    <td colSpan="7" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>
                      Nenhuma ficha BPA-I cadastrada para {formatMesExibicao(mesSelecionado)}.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: LANÇAR / EDITAR POR PROFISSIONAL */}
      {activeTab === 'edicao' && (
        <>
          <div className="card mb-4">
            <div className="flex justify-between items-center mb-3" style={{ flexWrap: 'wrap', gap: '1rem' }}>
              <h3 style={{ fontWeight: 600 }}>1. Profissional Responsável (Ficha BPA-I)</h3>
              {profissionalAtual && (
                <button className="btn btn-secondary" onClick={() => setIsPrintMode(true)}>
                  <Printer size={18} /> Imprimir Ficha BPA-I ({Math.max(1, Math.ceil(registrosFichaAtual.length / 3))} folha(s))
                </button>
              )}
            </div>

            <div className="grid grid-cols-4 gap-4">
              <div style={{ gridColumn: 'span 2' }}>
                <label className="form-label">Selecionar Profissional *</label>
                <select
                  className="form-control"
                  value={profissionalSelecionadoId}
                  onChange={e => setProfissionalSelecionadoId(e.target.value)}
                >
                  <option value="">-- Selecione o Profissional --</option>
                  {profOrdenados.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.nome} (CBO: {p.cbo})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="form-label">CNS do Profissional</label>
                <input type="text" className="form-control" value={profissionalAtual?.cns || ''} readOnly style={{ backgroundColor: '#f8fafc' }} />
              </div>
              <div>
                <label className="form-label">CBO / Mês-Ano</label>
                <input
                  type="text"
                  className="form-control"
                  value={profissionalAtual ? `${profissionalAtual.cbo} • ${formatMesExibicao(mesSelecionado)}` : formatMesExibicao(mesSelecionado)}
                  readOnly
                  style={{ backgroundColor: '#f8fafc', fontWeight: 600 }}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 mt-3">
              <div>
                <label className="form-label">Estabelecimento / CNES</label>
                <input type="text" className="form-control" value="CAPS I • CNES 5057485" readOnly style={{ backgroundColor: '#f8fafc' }} />
              </div>
              <div>
                <label className="form-label">Equipe (Opcional)</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Ex: CAPS I"
                  value={equipeInput}
                  onChange={e => setEquipeInput(e.target.value)}
                />
              </div>
              <div>
                <label className="form-label">Folhas Automáticas</label>
                <input
                  type="text"
                  className="form-control"
                  value={`${Math.max(1, Math.ceil(registrosFichaAtual.length / 3))} folha(s) (${registrosFichaAtual.length} paciente(s))`}
                  readOnly
                  style={{ backgroundColor: '#f8fafc' }}
                />
              </div>
            </div>
          </div>

          {profissionalAtual && (
            <>
              {/* Selecionar Paciente com Busca Inteligente */}
              <div className="card mb-4">
                <div className="flex justify-between items-center mb-3" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
                  <h3 style={{ fontWeight: 600 }}>2. Selecionar Paciente</h3>
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ fontSize: '0.82rem', padding: '0.35rem 0.75rem' }}
                    onClick={() => handleAbrirNovoPaciente(buscaPacienteInput)}
                  >
                    <UserPlus size={16} /> Cadastrar Novo Paciente
                  </button>
                </div>
                <form onSubmit={handleBuscaPaciente} className="flex gap-2">
                  <div style={{ position: 'relative', flex: 1 }}>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Digite o Nome ou Cartão SUS do paciente..."
                      value={buscaPacienteInput}
                      onChange={e => {
                        const val = e.target.value;
                        setBuscaPacienteInput(val);
                        setMostrarSugestoesPaciente(Boolean(val.trim()));
                      }}
                      onFocus={() => {
                        if (buscaPacienteInput.trim()) setMostrarSugestoesPaciente(true);
                      }}
                      style={{ width: '100%', paddingRight: buscaPacienteInput ? '2.25rem' : undefined }}
                    />
                    {buscaPacienteInput && (
                      <button
                        type="button"
                        onClick={() => {
                          setBuscaPacienteInput('');
                          setMostrarSugestoesPaciente(false);
                        }}
                        style={{
                          position: 'absolute', right: '0.6rem', top: '50%', transform: 'translateY(-50%)',
                          background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-muted)'
                        }}
                      >
                        <X size={16} />
                      </button>
                    )}
                  </div>
                  <button type="submit" className="btn btn-primary">
                    <Search size={18} /> Buscar
                  </button>
                </form>

                {mostrarSugestoesPaciente && buscaPacienteInput.trim() && (
                  <div style={{ marginTop: '0.75rem', border: '1px solid #cbd5e1', borderRadius: '0.5rem', backgroundColor: '#fff', overflow: 'hidden' }}>
                    <div className="flex justify-between items-center" style={{ padding: '0.5rem 0.85rem', backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      <span>
                        {resultadosBuscaPaciente.length === 0
                          ? 'Nenhum paciente encontrado'
                          : `${resultadosBuscaPaciente.length} paciente(s) encontrado(s) — clique para selecionar`}
                      </span>
                      <button type="button" onClick={() => setMostrarSugestoesPaciente(false)} style={{ background: 'transparent', border: 'none', color: 'var(--primary-color)', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 500 }}>
                        Fechar
                      </button>
                    </div>
                    <div style={{ maxHeight: '240px', overflowY: 'auto' }}>
                      {resultadosBuscaPaciente.length === 0 ? (
                        <div style={{ padding: '0.9rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
                            Nenhum paciente encontrado para <strong>"{buscaPacienteInput}"</strong>.
                          </span>
                          <button
                            type="button"
                            className="btn btn-primary"
                            style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }}
                            onClick={() => handleAbrirNovoPaciente(buscaPacienteInput)}
                          >
                            <UserPlus size={15} /> Cadastrar "{buscaPacienteInput}"
                          </button>
                        </div>
                      ) : (
                        resultadosBuscaPaciente.map(p => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => handleSelecionarPaciente(p)}
                            style={{
                              width: '100%', textAlign: 'left', padding: '0.6rem 0.85rem', border: 'none',
                              borderBottom: '1px solid #f1f5f9', backgroundColor: '#fff', cursor: 'pointer',
                              display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap'
                            }}
                          >
                            <strong style={{ color: '#0f172a', fontSize: '0.9rem' }}>{p.nome}</strong>
                            <div style={{ display: 'flex', gap: '1rem', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                              <span>Nasc: <strong style={{ color: '#334155' }}>{formatDateToBR(p.data_nascimento) || 'Não informada'}</strong></span>
                              {p.cartao_sus && <span>CNS: {p.cartao_sus}</span>}
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {pacienteSelecionado && (
                  <div className="mt-3" style={{ padding: '0.85rem', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '0.5rem' }}>
                    <div className="grid grid-cols-4 gap-3" style={{ fontSize: '0.875rem' }}>
                      <div><span className="form-label">Paciente</span><strong>{pacienteSelecionado.nome}</strong></div>
                      <div><span className="form-label">Cartão SUS</span><strong>{pacienteSelecionado.cartao_sus}</strong></div>
                      <div><span className="form-label">Data Nasc. / Sexo</span><strong>{formatDateToBR(pacienteSelecionado.data_nascimento)} / {pacienteSelecionado.sexo}</strong></div>
                      <div><span className="form-label">CID Principal</span><strong>{pacienteSelecionado.cid_principal || '-'}</strong></div>
                    </div>
                  </div>
                )}
              </div>

              {/* Formulário de Procedimento BPA-I */}
              <div className="card mb-4">
                <h3 style={{ marginBottom: '1rem', fontWeight: 600 }}>3. Lançar Atendimento no BPA-I</h3>
                <form onSubmit={handleSalvarRegistro}>
                  <div className="grid grid-cols-4 gap-4 mb-3">
                    <div>
                      <label className="form-label">Data do Atendimento *</label>
                      <input
                        type="date"
                        className="form-control"
                        required
                        value={formReg.data_atendimento}
                        onChange={e => setFormReg({ ...formReg, data_atendimento: e.target.value })}
                      />
                      {formReg.data_atendimento && getMesFromData(formReg.data_atendimento) !== mesSelecionado && (
                        <small style={{ color: '#d97706', fontWeight: 600, display: 'block', marginTop: '0.25rem' }}>
                          Mês da data: {formatMesExibicao(getMesFromData(formReg.data_atendimento))} (irá para este mês)
                        </small>
                      )}
                    </div>
                    <div style={{ gridColumn: 'span 2' }}>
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

                  <div className="grid grid-cols-5 gap-3 mb-3">
                    <div>
                      <label className="form-label">CID</label>
                      <input type="text" className="form-control" placeholder="Ex: F32" value={formReg.cid} onChange={e => setFormReg({ ...formReg, cid: e.target.value })} />
                    </div>
                    <div>
                      <label className="form-label">Caráter Atend.</label>
                      <select
                        className="form-control"
                        value={formReg.carater_atendimento}
                        onChange={e => setFormReg({ ...formReg, carater_atendimento: e.target.value })}
                      >
                        <option value="01">01 - Eletivo</option>
                        <option value="02">02 - Urgência</option>
                      </select>
                    </div>
                    <div>
                      <label className="form-label">Nacionalidade</label>
                      <input type="text" className="form-control" value={formReg.nacionalidade} onChange={e => setFormReg({ ...formReg, nacionalidade: e.target.value })} />
                    </div>
                    <div>
                      <label className="form-label">Raça/Cor</label>
                      <input type="text" className="form-control" placeholder="Opcional" value={formReg.raca_cor} onChange={e => setFormReg({ ...formReg, raca_cor: e.target.value })} />
                    </div>
                    <div>
                      <label className="form-label">Cód. IBGE Munic.</label>
                      <input type="text" className="form-control" placeholder="Opcional" value={formReg.cod_ibge_municipio} onChange={e => setFormReg({ ...formReg, cod_ibge_municipio: e.target.value })} />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button type="submit" className="btn btn-primary" disabled={!pacienteSelecionado}>
                      <Plus size={18} /> Adicionar Paciente à Ficha BPA-I
                    </button>
                  </div>
                </form>
              </div>

              {/* Lista de registros na ficha deste profissional */}
              <div className="card">
                <h3 style={{ marginBottom: '0.75rem', fontWeight: 600 }}>
                  Registros desta Ficha ({registrosFichaAtual.length})
                </h3>
                <div className="table-wrapper">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Seq.</th>
                        <th>Data</th>
                        <th>Paciente</th>
                        <th>Procedimento</th>
                        <th>CID</th>
                        <th>Qtde</th>
                        <th style={{ textAlign: 'center' }}>Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {registrosFichaAtual.map((reg, idx) => {
                        const pac = pacientes.find(p => Number(p.id) === Number(reg.paciente_id));
                        const proc = procedimentos.find(p => p.codigo === reg.procedimento_codigo);
                        return (
                          <tr key={reg.id}>
                            <td><strong>{idx + 1}</strong></td>
                            <td>{formatDateToBR(reg.data_atendimento)}</td>
                            <td><strong>{pac?.nome || 'Paciente não encontrado'}</strong></td>
                            <td>{reg.procedimento_codigo} {proc ? `- ${proc.observacao}` : ''}</td>
                            <td>{reg.cid || '-'}</td>
                            <td><strong>{reg.quantidade}</strong></td>
                            <td style={{ textAlign: 'center' }}>
                              <div className="flex justify-center gap-2">
                                <button className="btn btn-outline" style={{ padding: '0.25rem 0.5rem' }} onClick={() => setEditingReg({ ...reg })}>
                                  <Edit size={14} />
                                </button>
                                <button
                                  className="btn btn-danger"
                                  style={{ padding: '0.25rem 0.5rem' }}
                                  onClick={() => {
                                    if (window.confirm('Excluir este registro do BPA-I?')) {
                                      deleteBpaIRegistro(reg.id);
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
                      {registrosFichaAtual.length === 0 && (
                        <tr>
                          <td colSpan="7" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '1.5rem' }}>
                            Nenhum paciente lançado nesta ficha BPA-I para {formatMesExibicao(mesSelecionado)}.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </>
      )}

      {/* TAB 3: ANÁLISE DE DADOS BPA-I */}
      {activeTab === 'analise' && (
        <div>
          <div className="card mb-4">
            <div className="flex justify-between items-center mb-3" style={{ flexWrap: 'wrap', gap: '1rem' }}>
              <h3 style={{ fontWeight: 600 }}>Filtros — Análise BPA-I</h3>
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
                  placeholder="Profissional ou procedimento..."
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
              <h3 style={{ color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase', fontWeight: 600 }}>Profissionais Ativos</h3>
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
                        Nenhum dado BPA-I encontrado para os filtros selecionados.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal de cadastro rápido de paciente */}
      {isNovoPacienteOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
          <div className="card" style={{ width: '100%', maxWidth: '640px', maxHeight: '90vh', overflowY: 'auto', marginBottom: 0 }}>
            <div className="flex justify-between items-center mb-4">
              <h3 style={{ fontWeight: 600 }}>Cadastrar Novo Paciente</h3>
              <button className="btn btn-outline" style={{ padding: '0.25rem 0.5rem' }} onClick={() => setIsNovoPacienteOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSalvarNovoPaciente}>
              <div className="grid grid-cols-2 gap-3 mb-3">
                <div style={{ gridColumn: 'span 2' }}>
                  <label className="form-label">Nome Completo *</label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    value={novoPacienteForm.nome}
                    onChange={e => setNovoPacienteForm({ ...novoPacienteForm, nome: e.target.value })}
                  />
                </div>
                <div>
                  <label className="form-label">Cartão SUS (CNS) *</label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    placeholder="000 0000 0000 0000"
                    value={novoPacienteForm.cartao_sus}
                    onChange={e => setNovoPacienteForm({ ...novoPacienteForm, cartao_sus: formatSUS(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="form-label">CPF</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="000.000.000-00"
                    value={novoPacienteForm.cpf}
                    onChange={e => setNovoPacienteForm({ ...novoPacienteForm, cpf: formatCPF(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="form-label">Data de Nascimento *</label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    placeholder="DD/MM/AAAA"
                    value={novoPacienteForm.data_nascimento}
                    onChange={e => setNovoPacienteForm({ ...novoPacienteForm, data_nascimento: formatDateBR(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="form-label">Sexo</label>
                  <select
                    className="form-control"
                    value={novoPacienteForm.sexo}
                    onChange={e => setNovoPacienteForm({ ...novoPacienteForm, sexo: e.target.value })}
                  >
                    <option value="">Selecione...</option>
                    <option value="M">Masculino (M)</option>
                    <option value="F">Feminino (F)</option>
                  </select>
                </div>
                <div style={{ gridColumn: 'span 2' }}>
                  <label className="form-label">Nome da Mãe *</label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    value={novoPacienteForm.nome_mae}
                    onChange={e => setNovoPacienteForm({ ...novoPacienteForm, nome_mae: e.target.value })}
                  />
                </div>
                <div>
                  <label className="form-label">Telefone</label>
                  <input
                    type="text"
                    className="form-control"
                    value={novoPacienteForm.telefone}
                    onChange={e => setNovoPacienteForm({ ...novoPacienteForm, telefone: e.target.value })}
                  />
                </div>
                <div>
                  <label className="form-label">CID Principal</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Ex: F32"
                    value={novoPacienteForm.cid_principal}
                    onChange={e => setNovoPacienteForm({ ...novoPacienteForm, cid_principal: e.target.value })}
                  />
                </div>
                <div style={{ gridColumn: 'span 2' }}>
                  <label className="form-label">Endereço</label>
                  <input
                    type="text"
                    className="form-control"
                    value={novoPacienteForm.endereco}
                    onChange={e => setNovoPacienteForm({ ...novoPacienteForm, endereco: e.target.value })}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 mt-4">
                <button type="button" className="btn btn-outline" onClick={() => setIsNovoPacienteOpen(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={salvandoPaciente}>
                  <UserPlus size={16} /> {salvandoPaciente ? 'Salvando...' : 'Salvar e Selecionar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de edição rápida de registro BPA-I */}
      {editingReg && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
          <div className="card" style={{ width: '100%', maxWidth: '520px', marginBottom: 0 }}>
            <div className="flex justify-between items-center mb-4">
              <h3 style={{ fontWeight: 600 }}>Editar Registro BPA-I</h3>
              <button className="btn btn-outline" style={{ padding: '0.25rem 0.5rem' }} onClick={() => setEditingReg(null)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSalvarEdicaoReg}>
              <div className="grid grid-cols-2 gap-3 mb-3">
                <div>
                  <label className="form-label">Data do Atendimento</label>
                  <input type="date" className="form-control" required value={editingReg.data_atendimento} onChange={e => setEditingReg({ ...editingReg, data_atendimento: e.target.value })} />
                </div>
                <div>
                  <label className="form-label">Quantidade</label>
                  <input type="number" min="1" className="form-control" required value={editingReg.quantidade} onChange={e => setEditingReg({ ...editingReg, quantidade: e.target.value })} />
                </div>
              </div>
              <div className="mb-3">
                <label className="form-label">Procedimento</label>
                <select className="form-control" required value={editingReg.procedimento_codigo} onChange={e => setEditingReg({ ...editingReg, procedimento_codigo: e.target.value })}>
                  {procedimentos.map(p => (
                    <option key={p.id} value={p.codigo}>{p.codigo} - {p.observacao}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div>
                  <label className="form-label">CID</label>
                  <input type="text" className="form-control" value={editingReg.cid || ''} onChange={e => setEditingReg({ ...editingReg, cid: e.target.value })} />
                </div>
                <div>
                  <label className="form-label">Caráter Atendimento</label>
                  <input type="text" className="form-control" value={editingReg.carater_atendimento || '01'} onChange={e => setEditingReg({ ...editingReg, carater_atendimento: e.target.value })} />
                </div>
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

