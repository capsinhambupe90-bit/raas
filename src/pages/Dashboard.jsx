import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { Calendar, BarChart3, ArrowRight } from 'lucide-react';
import { getMesAtual } from '../utils/dates';

export default function Dashboard() {
  const { pacientes, profissionais, fichas } = useApp();
  const [mesFiltro, setMesFiltro] = useState(getMesAtual());

  const fichasDoMes = fichas.filter(f => f.mes_atendimento === mesFiltro);
  
  // Total de procedimentos/ações somados em todas as fichas do mês
  const totalAcoesDoMes = fichasDoMes.reduce((acc, f) => acc + f.acoes.length, 0);

  const formatMesExibicao = (mesStr) => {
    if (!mesStr) return '';
    const [ano, mes] = mesStr.split('-');
    return `${mes}/${ano}`;
  };

  return (
    <div>
      <div className="page-header flex justify-between items-center">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p style={{ color: 'var(--text-muted)' }}>Visão geral do sistema e indicadores de produção.</p>
        </div>

        {/* Seletor de Mês do Dashboard */}
        <div className="flex items-center gap-3 bg-white p-3 card" style={{ padding: '0.6rem 1.2rem' }}>
          <Calendar size={20} color="var(--primary-color)" />
          <span className="form-label" style={{ margin: 0, fontWeight: 600 }}>Mês de Referência:</span>
          <input 
            type="month" 
            className="form-control" 
            value={mesFiltro} 
            onChange={e => setMesFiltro(e.target.value)} 
            style={{ width: 'auto', fontWeight: 600, color: 'var(--primary-color)' }}
          />
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4 mb-4">
        <div className="card">
          <h3 style={{ color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase', fontWeight: 600 }}>Total de Pacientes</h3>
          <p style={{ fontSize: '2.25rem', fontWeight: '700', marginTop: '0.5rem', color: 'var(--primary-color)' }}>
            {pacientes.length}
          </p>
        </div>

        <div className="card">
          <h3 style={{ color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase', fontWeight: 600 }}>Fichas em {formatMesExibicao(mesFiltro)}</h3>
          <p style={{ fontSize: '2.25rem', fontWeight: '700', marginTop: '0.5rem', color: 'var(--secondary-color)' }}>
            {fichasDoMes.length}
          </p>
        </div>

        <div className="card">
          <h3 style={{ color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase', fontWeight: 600 }}>Ações em {formatMesExibicao(mesFiltro)}</h3>
          <p style={{ fontSize: '2.25rem', fontWeight: '700', marginTop: '0.5rem', color: '#8b5cf6' }}>
            {totalAcoesDoMes}
          </p>
        </div>

        <div className="card">
          <h3 style={{ color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase', fontWeight: 600 }}>Profissionais</h3>
          <p style={{ fontSize: '2.25rem', fontWeight: '700', marginTop: '0.5rem', color: 'var(--text-main)' }}>
            {profissionais.length}
          </p>
        </div>
      </div>

      {/* Banner de Acesso Rápido à Análise de Dados */}
      <div className="card" style={{ 
        background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', 
        color: '#ffffff',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '1.75rem',
        marginTop: '1.5rem'
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <BarChart3 size={28} color="#38bdf8" />
            <h2 style={{ fontSize: '1.35rem', fontWeight: 700 }}>Nova Área: Análise de Dados e Relatórios</h2>
          </div>
          <p style={{ color: '#e0f2fe', maxWidth: '650px', fontSize: '0.95rem' }}>
            Consulte o histórico completo de atendimentos por mês, profissional e procedimento, com totais agregados e exportação para planilhas.
          </p>
        </div>
        <Link to="/analise" className="btn" style={{ 
          backgroundColor: '#ffffff', 
          color: '#0369a1', 
          fontWeight: 700,
          padding: '0.8rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          whiteSpace: 'nowrap'
        }}>
          Acessar Análise <ArrowRight size={18} />
        </Link>
      </div>
    </div>
  );
}
