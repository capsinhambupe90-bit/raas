import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { sortAcoesByData, getMesAtual, getMesFromData } from '../utils/dates';

const AppContext = createContext();

export function AppProvider({ children }) {
  const [pacientes, setPacientes] = useState([]);
  const [profissionais, setProfissionais] = useState([]);
  const [procedimentos, setProcedimentos] = useState([]);
  const [fichas, setFichas] = useState([]);
  const [bpaIRegistros, setBpaIRegistros] = useState([]);
  const [bpaCRegistros, setBpaCRegistros] = useState([]);
  const [bpaTablesReady, setBpaTablesReady] = useState(true);
  const [loading, setLoading] = useState(true);

  // Helper para buscar todos os registros de uma tabela paginando de 1000 em 1000
  // Evita o limite padrão silencioso de 1.000 linhas imposto pelo Supabase PostgREST
  const fetchAllFromTable = async (table, orderColumn = 'id', ascending = true) => {
    let allRows = [];
    let from = 0;
    const pageSize = 1000;
    while (true) {
      let query = supabase.from(table).select('*').range(from, from + pageSize - 1);
      if (orderColumn) {
        query = query.order(orderColumn, { ascending });
      }
      const { data, error } = await query;
      if (error) {
        console.error(`Erro ao buscar dados da tabela ${table}:`, error);
        throw error;
      }
      if (!data || data.length === 0) break;
      allRows = allRows.concat(data);
      if (data.length < pageSize) break;
      from += pageSize;
    }
    return allRows;
  };

  const fetchOptionalTable = async (table, orderColumn = 'id', ascending = true) => {
    try {
      const data = await fetchAllFromTable(table, orderColumn, ascending);
      return { data, ready: true };
    } catch (err) {
      console.warn(`Tabela opcional ${table} ainda não disponível:`, err?.message || err);
      return { data: [], ready: false };
    }
  };

  // Carrega todos os dados do Supabase
  const carregarDados = async () => {
    try {
      setLoading(true);

      const [pacsData, profsData, procsData, fichasData, acoesData, bpaIRes, bpaCRes] = await Promise.all([
        fetchAllFromTable('pacientes', 'nome', true),
        fetchAllFromTable('profissionais', 'nome', true),
        fetchAllFromTable('procedimentos', 'codigo', true),
        fetchAllFromTable('fichas_mensais', 'id', true),
        fetchAllFromTable('acoes_realizadas', 'id', true),
        fetchOptionalTable('bpa_i_registros', 'id', true),
        fetchOptionalTable('bpa_c_registros', 'id', true)
      ]);

      setBpaIRegistros(bpaIRes.data || []);
      setBpaCRegistros(bpaCRes.data || []);
      setBpaTablesReady(bpaIRes.ready && bpaCRes.ready);

      setPacientes(pacsData || []);
      setProfissionais(profsData || []);
      setProcedimentos(procsData || []);

      // Agrupa as ações realizadas por ficha_id
      const acoesPorFicha = (acoesData || []).reduce((acc, acao) => {
        const fId = Number(acao.ficha_id);
        if (!acc[fId]) acc[fId] = [];
        acc[fId].push({
          id: acao.id,
          codigo: acao.codigo || acao.procedimento_codigo,
          quantidade: acao.quantidade,
          data: acao.data || acao.data_realizacao,
          cbo: acao.cbo,
          cns: acao.cns,
          local: acao.local || acao.local_acao || 'CAPS',
          profissional_id: acao.profissional_id
        });
        return acc;
      }, {});

      const listaFichas = (fichasData || []).map(f => ({
        id: f.id,
        paciente_id: Number(f.paciente_id),
        mes_atendimento: f.mes_atendimento,
        acoes: sortAcoesByData(acoesPorFicha[Number(f.id)] || [])
      }));

      setFichas(listaFichas);
    } catch (err) {
      console.error('Erro inesperado ao sincronizar com o Supabase:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    carregarDados();
  }, []);

  // --- PACIENTES ---
  const addPaciente = async (pacienteData) => {
    try {
      const { id, ...dadosLimpos } = pacienteData;
      const { data, error } = await supabase.from('pacientes').insert([dadosLimpos]).select();
      if (error) {
        alert('Erro ao salvar paciente no Supabase: ' + error.message);
        return null;
      }
      if (data && data[0]) {
        setPacientes(prev => [...prev, data[0]]);
        return data[0];
      }
    } catch (err) {
      console.error('Erro ao adicionar paciente:', err);
    }
  };

  const updatePaciente = async (id, pacienteData) => {
    try {
      const { id: _id, created_at: _created, ...dadosLimpos } = pacienteData;
      const { data, error } = await supabase
        .from('pacientes')
        .update(dadosLimpos)
        .eq('id', id)
        .select();

      if (error) {
        alert('Erro ao atualizar paciente no Supabase: ' + error.message);
        return;
      }
      if (data && data[0]) {
        setPacientes(prev => prev.map(p => Number(p.id) === Number(id) ? data[0] : p));
      }
    } catch (err) {
      console.error('Erro ao atualizar paciente:', err);
    }
  };

  const deletePaciente = async (id) => {
    try {
      const pId = Number(id);
      const { error } = await supabase.from('pacientes').delete().eq('id', pId);
      if (error) {
        alert('Erro ao excluir paciente no Supabase: ' + error.message);
        return;
      }
      setPacientes(prev => prev.filter(p => Number(p.id) !== pId));
      setFichas(prev => prev.filter(f => Number(f.paciente_id) !== pId));
    } catch (err) {
      console.error('Erro ao excluir paciente:', err);
    }
  };

  // --- PROFISSIONAIS ---
  const addProfissional = async (profData) => {
    try {
      const { id, ...dadosLimpos } = profData;
      const { data, error } = await supabase.from('profissionais').insert([dadosLimpos]).select();
      if (error) {
        alert('Erro ao cadastrar profissional no Supabase: ' + error.message);
        return null;
      }
      if (data && data[0]) {
        setProfissionais(prev => [...prev, data[0]]);
        return data[0];
      }
    } catch (err) {
      console.error('Erro ao cadastrar profissional:', err);
    }
  };

  const updateProfissional = async (id, profData) => {
    try {
      const { id: _id, created_at: _created, ...dadosLimpos } = profData;
      const { data, error } = await supabase
        .from('profissionais')
        .update(dadosLimpos)
        .eq('id', id)
        .select();

      if (error) {
        alert('Erro ao atualizar profissional no Supabase: ' + error.message);
        return;
      }
      if (data && data[0]) {
        setProfissionais(prev => prev.map(p => Number(p.id) === Number(id) ? data[0] : p));
      }
    } catch (err) {
      console.error('Erro ao atualizar profissional:', err);
    }
  };

  const deleteProfissional = async (id) => {
    try {
      const { error } = await supabase.from('profissionais').delete().eq('id', id);
      if (error) {
        alert('Erro ao excluir profissional no Supabase: ' + error.message);
        return;
      }
      setProfissionais(prev => prev.filter(p => Number(p.id) !== Number(id)));
    } catch (err) {
      console.error('Erro ao excluir profissional:', err);
    }
  };

  // --- PROCEDIMENTOS ---
  const addProcedimento = async (procData) => {
    try {
      const { id, ...dadosLimpos } = procData;
      const { data, error } = await supabase.from('procedimentos').insert([dadosLimpos]).select();
      if (error) {
        alert('Erro ao cadastrar procedimento no Supabase: ' + error.message);
        return null;
      }
      if (data && data[0]) {
        setProcedimentos(prev => [...prev, data[0]]);
        return data[0];
      }
    } catch (err) {
      console.error('Erro ao cadastrar procedimento:', err);
    }
  };

  const updateProcedimento = async (id, procData) => {
    try {
      const { id: _id, created_at: _created, ...dadosLimpos } = procData;
      const { data, error } = await supabase
        .from('procedimentos')
        .update(dadosLimpos)
        .eq('id', id)
        .select();

      if (error) {
        alert('Erro ao atualizar procedimento no Supabase: ' + error.message);
        return;
      }
      if (data && data[0]) {
        setProcedimentos(prev => prev.map(p => Number(p.id) === Number(id) ? data[0] : p));
      }
    } catch (err) {
      console.error('Erro ao atualizar procedimento:', err);
    }
  };

  const deleteProcedimento = async (id) => {
    try {
      const { error } = await supabase.from('procedimentos').delete().eq('id', id);
      if (error) {
        alert('Erro ao excluir procedimento no Supabase: ' + error.message);
        return;
      }
      setProcedimentos(prev => prev.filter(p => Number(p.id) !== Number(id)));
    } catch (err) {
      console.error('Erro ao excluir procedimento:', err);
    }
  };

  // --- FICHAS E AÇÕES ---
  const lancarAcaoIndividual = async (pacienteId, mes, acao) => {
    const pId = Number(pacienteId);

    // Determina o mês de referência automaticamente pela data de realização da ação
    const mesReal = (acao && acao.data) ? getMesFromData(acao.data) : (mes || getMesAtual());

    // 1. Upsert da ficha mensal: cria se não existir, retorna a existente se já houver.
    //    Garante que a ação será vinculada à ficha do mês exato da data do procedimento.
    const { data: fichaData, error: errFicha } = await supabase
      .from('fichas_mensais')
      .upsert(
        { paciente_id: pId, mes_atendimento: mesReal },
        { onConflict: 'paciente_id,mes_atendimento', ignoreDuplicates: false }
      )
      .select()
      .single();

    if (errFicha) {
      console.error('Erro ao criar/localizar ficha mensal:', errFicha);
      throw new Error('Erro ao criar ficha mensal: ' + errFicha.message);
    }

    const fichaId = fichaData.id;

    // 2. Insere a ação realizada vinculada à ficha correspondente
    const { data: acaoSalva, error: errAcao } = await supabase
      .from('acoes_realizadas')
      .insert([{
        ficha_id: fichaId,
        codigo: acao.codigo,
        quantidade: parseInt(acao.quantidade, 10) || 1,
        data: acao.data,
        cbo: acao.cbo,
        cns: acao.cns,
        local: acao.local || 'CAPS',
        profissional_id: acao.profissional_id ? Number(acao.profissional_id) : null
      }])
      .select();

    if (errAcao) {
      console.error('Erro ao gravar ação realizada:', errAcao);
      throw new Error('Erro ao gravar ação realizada: ' + errAcao.message);
    }

    const novaAcaoObj = {
      id: acaoSalva[0].id,
      codigo: acaoSalva[0].codigo,
      quantidade: acaoSalva[0].quantidade,
      data: acaoSalva[0].data,
      cbo: acaoSalva[0].cbo,
      cns: acaoSalva[0].cns,
      local: acaoSalva[0].local,
      profissional_id: acaoSalva[0].profissional_id
    };

    setFichas(prevFichas => {
      const exists = prevFichas.find(f => Number(f.id) === Number(fichaId));
      if (exists) {
        return prevFichas.map(f => Number(f.id) === Number(fichaId)
          ? { ...f, acoes: sortAcoesByData([...f.acoes, novaAcaoObj]) }
          : f
        );
      } else {
        return [...prevFichas, {
          id: fichaId,
          paciente_id: pId,
          mes_atendimento: mesReal,
          acoes: [novaAcaoObj]
        }];
      }
    });

    return { fichaId, mes: mesReal };
  };

  const lancarAcaoMassa = async (pacientesIds, mes, acao) => {
    const erros = [];
    const mesReal = (acao && acao.data) ? getMesFromData(acao.data) : (mes || getMesAtual());
    for (const idRaw of pacientesIds) {
      try {
        await lancarAcaoIndividual(idRaw, mesReal, acao);
      } catch (err) {
        console.error(`Erro ao lançar ação para paciente ${idRaw}:`, err);
        erros.push({ pacienteId: idRaw, mensagem: err.message });
      }
    }
    // Recarrega todos os dados completos para sincronizar o estado global
    await carregarDados();
    // Retorna lista de erros para que a UI possa informar o usuário
    return erros;
  };

  const deleteFicha = async (fichaId) => {
    try {
      const fId = Number(fichaId);
      const { error } = await supabase.from('fichas_mensais').delete().eq('id', fId);
      if (error) {
        alert('Erro ao excluir ficha no Supabase: ' + error.message);
        return;
      }
      setFichas(prev => prev.filter(f => Number(f.id) !== fId));
    } catch (err) {
      console.error('Erro ao excluir ficha:', err);
    }
  };

  const deleteAcao = async (fichaId, acaoId) => {
    try {
      const aId = Number(acaoId);
      const { error } = await supabase.from('acoes_realizadas').delete().eq('id', aId);
      if (error) {
        alert('Erro ao excluir ação no Supabase: ' + error.message);
        return;
      }
      setFichas(prev => prev.map(f => {
        if (Number(f.id) === Number(fichaId)) {
          return {
            ...f,
            acoes: f.acoes.filter(a => Number(a.id) !== aId)
          };
        }
        return f;
      }));
    } catch (err) {
      console.error('Erro ao excluir ação:', err);
    }
  };

  const updateAcao = async (fichaId, acaoId, novaAcaoData) => {
    try {
      const aId = Number(acaoId);
      const fId = Number(fichaId);
      const mesNovo = novaAcaoData.data ? getMesFromData(novaAcaoData.data) : null;
      const fichaOrigem = fichas.find(f => Number(f.id) === fId);

      let destinoFichaId = fId;
      let mudouDeFicha = false;

      // Se a data alterada pertencer a outro mês, move para a ficha mensal correspondente
      if (fichaOrigem && mesNovo && fichaOrigem.mes_atendimento !== mesNovo) {
        const { data: fichaDestino, error: errFicha } = await supabase
          .from('fichas_mensais')
          .upsert(
            { paciente_id: Number(fichaOrigem.paciente_id), mes_atendimento: mesNovo },
            { onConflict: 'paciente_id,mes_atendimento', ignoreDuplicates: false }
          )
          .select()
          .single();

        if (errFicha) {
          alert('Erro ao vincular ficha do novo mês: ' + errFicha.message);
          return;
        }
        destinoFichaId = fichaDestino.id;
        mudouDeFicha = true;
      }

      const payload = {
        ficha_id: destinoFichaId,
        codigo: novaAcaoData.codigo,
        quantidade: parseInt(novaAcaoData.quantidade, 10) || 1,
        data: novaAcaoData.data,
        cbo: novaAcaoData.cbo,
        cns: novaAcaoData.cns,
        local: novaAcaoData.local || 'CAPS',
        profissional_id: novaAcaoData.profissional_id ? Number(novaAcaoData.profissional_id) : null
      };

      const { data, error } = await supabase
        .from('acoes_realizadas')
        .update(payload)
        .eq('id', aId)
        .select();

      if (error) {
        alert('Erro ao atualizar ação no Supabase: ' + error.message);
        return;
      }

      if (data && data[0]) {
        if (!mudouDeFicha) {
          setFichas(prev => prev.map(f => {
            if (Number(f.id) === fId) {
              return {
                ...f,
                acoes: sortAcoesByData(f.acoes.map(a => Number(a.id) === aId ? { ...a, ...data[0] } : a))
              };
            }
            return f;
          }));
        } else {
          await carregarDados();
        }
      }
    } catch (err) {
      console.error('Erro ao atualizar ação:', err);
    }
  };

  // Corrige ações já lançadas cujas datas pertençam a um mês diferente da ficha mensal associada
  const corrigirMesesAcoes = async () => {
    try {
      setLoading(true);
      const [fichasData, acoesData] = await Promise.all([
        fetchAllFromTable('fichas_mensais', 'id', true),
        fetchAllFromTable('acoes_realizadas', 'id', true)
      ]);

      const mapaFichas = new Map((fichasData || []).map(f => [Number(f.id), f]));
      let acoesCorrigidas = 0;

      for (const acao of (acoesData || [])) {
        const fichaAtual = mapaFichas.get(Number(acao.ficha_id));
        if (!fichaAtual) continue;

        const mesCorreto = getMesFromData(acao.data || acao.data_realizacao);
        if (mesCorreto && fichaAtual.mes_atendimento !== mesCorreto) {
          // 1. Localiza ou cria a ficha mensal correta do paciente para o mês da data
          const { data: fichaDestino, error: errFicha } = await supabase
            .from('fichas_mensais')
            .upsert(
              { paciente_id: Number(fichaAtual.paciente_id), mes_atendimento: mesCorreto },
              { onConflict: 'paciente_id,mes_atendimento', ignoreDuplicates: false }
            )
            .select()
            .single();

          if (errFicha) {
            console.error('Erro ao criar/localizar ficha de destino:', errFicha);
            continue;
          }

          // 2. Transfere a ação para a ficha do mês correspondente
          const { error: errUpdateAcao } = await supabase
            .from('acoes_realizadas')
            .update({ ficha_id: fichaDestino.id })
            .eq('id', acao.id);

          if (!errUpdateAcao) {
            acoesCorrigidas++;
            mapaFichas.set(Number(fichaDestino.id), fichaDestino);
          }
        }
      }

      // Remove fichas vazias apenas verificando contra a lista completa de ações paginadas
      const todasAcoesApos = await fetchAllFromTable('acoes_realizadas', 'id', true);
      const fichasOcupadas = new Set(todasAcoesApos.map(a => Number(a.ficha_id)));
      const fichasVazias = (fichasData || [])
        .filter(f => !fichasOcupadas.has(Number(f.id)))
        .map(f => f.id);

      if (fichasVazias.length > 0) {
        await supabase.from('fichas_mensais').delete().in('id', fichasVazias);
      }

      await carregarDados();
      return { sucesso: true, corrigidas: acoesCorrigidas };
    } catch (err) {
      console.error('Erro ao corrigir meses de ações:', err);
      return { sucesso: false, erro: err.message };
    } finally {
      setLoading(false);
    }
  };

  const CAMPOS_PREENCHIVEIS = [
    'cpf', 'sexo', 'nome_mae', 'endereco', 'telefone',
    'data_admissao', 'cid_principal', 'cid_associado'
  ];

  const unirPacientes = async (masterId, duplicateIds) => {
    const master = Number(masterId);
    const duplicados = (duplicateIds || [])
      .map(Number)
      .filter(id => id !== master);

    if (!master || duplicados.length === 0) return false;

    try {
      const { data: masterData, error: errMaster } = await supabase
        .from('pacientes').select('*').eq('id', master).maybeSingle();
      if (errMaster || !masterData) {
        alert('Erro ao carregar o paciente principal: ' + (errMaster?.message || 'não encontrado'));
        return false;
      }

      for (const dupId of duplicados) {
        // 1. Move a produção do duplicado para o principal, mês a mês
        const { data: fichasDup, error: errFichas } = await supabase
          .from('fichas_mensais')
          .select('id, mes_atendimento')
          .eq('paciente_id', dupId);
        if (errFichas) {
          alert('Erro ao ler fichas do paciente duplicado: ' + errFichas.message);
          return false;
        }

        for (const fichaDup of (fichasDup || [])) {
          const { data: fichaMaster, error: errFichaMaster } = await supabase
            .from('fichas_mensais')
            .select('id')
            .eq('paciente_id', master)
            .eq('mes_atendimento', fichaDup.mes_atendimento)
            .maybeSingle();
          if (errFichaMaster) {
            alert('Erro ao verificar ficha do paciente principal: ' + errFichaMaster.message);
            return false;
          }

          if (fichaMaster) {
            // Já existe ficha do principal no mês: move as ações e remove a ficha vazia
            const { error: errMover } = await supabase
              .from('acoes_realizadas')
              .update({ ficha_id: fichaMaster.id })
              .eq('ficha_id', fichaDup.id);
            if (errMover) {
              alert('Erro ao mover ações para a ficha do principal: ' + errMover.message);
              return false;
            }

            const { error: errRemover } = await supabase
              .from('fichas_mensais')
              .delete()
              .eq('id', fichaDup.id);
            if (errRemover) {
              alert('Erro ao remover ficha duplicada vazia: ' + errRemover.message);
              return false;
            }
          } else {
            // Não existe ficha no mês: apenas reponta a ficha para o principal
            const { error: errRepontar } = await supabase
              .from('fichas_mensais')
              .update({ paciente_id: master })
              .eq('id', fichaDup.id);
            if (errRepontar) {
              alert('Erro ao vincular ficha ao paciente principal: ' + errRepontar.message);
              return false;
            }
          }
        }

        // 2. Completa campos vazios do principal com os dados do duplicado
        const { data: dupData, error: errDup } = await supabase
          .from('pacientes').select('*').eq('id', dupId).maybeSingle();
        if (errDup) {
          alert('Erro ao carregar paciente duplicado: ' + errDup.message);
          return false;
        }

        if (dupData) {
          const preenchimento = {};
          for (const campo of CAMPOS_PREENCHIVEIS) {
            const atual = masterData[campo];
            const candidato = dupData[campo];
            if ((atual === null || atual === undefined || String(atual).trim() === '') &&
                candidato !== null && candidato !== undefined && String(candidato).trim() !== '') {
              preenchimento[campo] = candidato;
            }
          }

          if (Object.keys(preenchimento).length > 0) {
            const { error: errAtualizar } = await supabase
              .from('pacientes')
              .update(preenchimento)
              .eq('id', master);
            if (errAtualizar) {
              alert('Erro ao atualizar dados do paciente principal: ' + errAtualizar.message);
              return false;
            }
            Object.assign(masterData, preenchimento);
          }
        }

        // 3. Remove o cadastro duplicado (a produção já foi movida)
        const { error: errExcluir } = await supabase
          .from('pacientes').delete().eq('id', dupId);
        if (errExcluir) {
          alert('Erro ao excluir paciente duplicado: ' + errExcluir.message);
          return false;
        }
      }

      await carregarDados();
      return true;
    } catch (err) {
      console.error('Erro ao unir pacientes:', err);
      alert('Erro inesperado ao unir pacientes: ' + err.message);
      return false;
    }
  };

  // --- BPA-I (DADOS INDIVIDUALIZADOS) ---
  const addBpaIRegistro = async (regData) => {
    try {
      const mesCorreto = getMesFromData(regData.data_atendimento) || regData.mes_atendimento || getMesAtual();
      const payload = {
        ...regData,
        mes_atendimento: mesCorreto,
        profissional_id: Number(regData.profissional_id),
        paciente_id: Number(regData.paciente_id),
        quantidade: parseInt(regData.quantidade, 10) || 1
      };
      const { data, error } = await supabase.from('bpa_i_registros').insert([payload]).select();
      if (error) {
        alert('Erro ao salvar registro BPA-I: ' + error.message);
        return null;
      }
      if (data && data[0]) {
        setBpaIRegistros(prev => [...prev, data[0]]);
        return { registro: data[0], mesCorreto };
      }
      return null;
    } catch (err) {
      console.error('Erro ao adicionar BPA-I:', err);
      return null;
    }
  };

  const updateBpaIRegistro = async (id, regData) => {
    try {
      const { id: _id, created_at: _created, ...limpos } = regData;
      const mesCorreto = getMesFromData(limpos.data_atendimento) || limpos.mes_atendimento || getMesAtual();
      const payload = {
        ...limpos,
        mes_atendimento: mesCorreto,
        profissional_id: Number(limpos.profissional_id),
        paciente_id: Number(limpos.paciente_id),
        quantidade: parseInt(limpos.quantidade, 10) || 1
      };
      const { data, error } = await supabase
        .from('bpa_i_registros')
        .update(payload)
        .eq('id', id)
        .select();
      if (error) {
        alert('Erro ao atualizar registro BPA-I: ' + error.message);
        return null;
      }
      if (data && data[0]) {
        setBpaIRegistros(prev => prev.map(r => (Number(r.id) === Number(id) ? data[0] : r)));
        return { registro: data[0], mesCorreto };
      }
      return null;
    } catch (err) {
      console.error('Erro ao atualizar BPA-I:', err);
      return null;
    }
  };

  const deleteBpaIRegistro = async (id) => {
    try {
      const { error } = await supabase.from('bpa_i_registros').delete().eq('id', id);
      if (error) {
        alert('Erro ao excluir registro BPA-I: ' + error.message);
        return;
      }
      setBpaIRegistros(prev => prev.filter(r => Number(r.id) !== Number(id)));
    } catch (err) {
      console.error('Erro ao excluir BPA-I:', err);
    }
  };

  const deleteBpaIFichaProfissional = async (profissionalId, mesAtendimento) => {
    try {
      const { error } = await supabase
        .from('bpa_i_registros')
        .delete()
        .eq('profissional_id', Number(profissionalId))
        .eq('mes_atendimento', mesAtendimento);
      if (error) {
        alert('Erro ao excluir ficha BPA-I: ' + error.message);
        return;
      }
      setBpaIRegistros(prev =>
        prev.filter(
          r => !(Number(r.profissional_id) === Number(profissionalId) && r.mes_atendimento === mesAtendimento)
        )
      );
    } catch (err) {
      console.error('Erro ao excluir ficha BPA-I:', err);
    }
  };

  // --- BPA-C (DADOS CONSOLIDADOS) ---
  const addBpaCRegistro = async (regData) => {
    try {
      const payload = {
        ...regData,
        profissional_id: regData.profissional_id ? Number(regData.profissional_id) : null,
        quantidade: parseInt(regData.quantidade, 10) || 1
      };
      const { data, error } = await supabase.from('bpa_c_registros').insert([payload]).select();
      if (error) {
        alert('Erro ao salvar registro BPA-C: ' + error.message);
        return null;
      }
      if (data && data[0]) {
        setBpaCRegistros(prev => [...prev, data[0]]);
        return data[0];
      }
      return null;
    } catch (err) {
      console.error('Erro ao adicionar BPA-C:', err);
      return null;
    }
  };

  const updateBpaCRegistro = async (id, regData) => {
    try {
      const { id: _id, created_at: _created, ...limpos } = regData;
      const payload = {
        ...limpos,
        profissional_id: limpos.profissional_id ? Number(limpos.profissional_id) : null,
        quantidade: parseInt(limpos.quantidade, 10) || 1
      };
      const { data, error } = await supabase
        .from('bpa_c_registros')
        .update(payload)
        .eq('id', id)
        .select();
      if (error) {
        alert('Erro ao atualizar registro BPA-C: ' + error.message);
        return null;
      }
      if (data && data[0]) {
        setBpaCRegistros(prev => prev.map(r => (Number(r.id) === Number(id) ? data[0] : r)));
        return data[0];
      }
      return null;
    } catch (err) {
      console.error('Erro ao atualizar BPA-C:', err);
      return null;
    }
  };

  const deleteBpaCRegistro = async (id) => {
    try {
      const { error } = await supabase.from('bpa_c_registros').delete().eq('id', id);
      if (error) {
        alert('Erro ao excluir registro BPA-C: ' + error.message);
        return;
      }
      setBpaCRegistros(prev => prev.filter(r => Number(r.id) !== Number(id)));
    } catch (err) {
      console.error('Erro ao excluir BPA-C:', err);
    }
  };

  return (
    <AppContext.Provider value={{
      pacientes,
      profissionais,
      procedimentos,
      fichas,
      bpaIRegistros,
      bpaCRegistros,
      bpaTablesReady,
      loading,
      carregarDados,
      addPaciente,
      updatePaciente,
      deletePaciente,
      addProfissional,
      updateProfissional,
      deleteProfissional,
      addProcedimento,
      updateProcedimento,
      deleteProcedimento,
      lancarAcaoIndividual,
      lancarAcaoMassa,
      deleteFicha,
      deleteAcao,
      updateAcao,
      corrigirMesesAcoes,
      unirPacientes,
      addBpaIRegistro,
      updateBpaIRegistro,
      deleteBpaIRegistro,
      deleteBpaIFichaProfissional,
      addBpaCRegistro,
      updateBpaCRegistro,
      deleteBpaCRegistro
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
