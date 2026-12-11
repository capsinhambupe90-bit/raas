import React from 'react';
import './FichaPrint.css';
import './BpaPrint.css';

export default function BpaCPrintView({ linhasConsolidadas, mesAtendimento, uf }) {
  const ROWS_PER_PAGE = 20;
  const [ano, mes] = (mesAtendimento || '').split('-');

  const pages = [];
  const list = linhasConsolidadas || [];
  const totalPages = Math.max(1, Math.ceil(list.length / ROWS_PER_PAGE));

  for (let p = 0; p < totalPages; p++) {
    const slice = list.slice(p * ROWS_PER_PAGE, (p + 1) * ROWS_PER_PAGE);
    const totalPagina = slice.reduce((acc, item) => acc + (parseInt(item.quantidade, 10) || 0), 0);
    while (slice.length < ROWS_PER_PAGE) {
      slice.push(null);
    }
    pages.push({
      folhaNumero: String(p + 1).padStart(2, '0'),
      startSeq: p * ROWS_PER_PAGE + 1,
      rows: slice,
      totalPagina
    });
  }

  return (
    <div className="print-container">
      {pages.map((page, pageIdx) => (
        <div className="bpa-page" key={pageIdx}>
          <div>
            {/* Cabeçalho Oficial BPA-C */}
            <div className="bpa-top-header">
              <div className="bpa-sus-box">
                <div className="bpa-sus-title">
                  Ministério<br />da Saúde
                </div>
                <div className="bpa-sus-logo">SUS</div>
              </div>
              <div className="bpa-form-title-box">
                <span className="bpa-form-sigla">BPA-C</span>
                <div className="bpa-form-desc">
                  Boletim de Produção Ambulatorial<br />Dados Consolidados
                </div>
              </div>
            </div>

            {/* Dados Operacionais */}
            <div className="bpa-box">
              <div className="bpa-section-bar">DADOS OPERACIONAIS</div>
              <div className="bpa-grid-row">
                <div className="bpa-field" style={{ width: '170px' }}>
                  <span className="bpa-field-label">CNES do Estabelecimento</span>
                  <span className="bpa-field-val">5057485</span>
                </div>
                <div className="bpa-field" style={{ flex: 1 }}>
                  <span className="bpa-field-label">Nome do Estabelecimento de Saúde</span>
                  <span className="bpa-field-val">CAPS I</span>
                </div>
              </div>
              <div className="bpa-grid-row">
                <div className="bpa-field" style={{ width: '80px' }}>
                  <span className="bpa-field-label">UF</span>
                  <span className="bpa-field-val">{uf || ''}</span>
                </div>
                <div className="bpa-field" style={{ width: '90px' }}>
                  <span className="bpa-field-label">Mês</span>
                  <span className="bpa-field-val">{mes || ''}</span>
                </div>
                <div className="bpa-field" style={{ width: '110px' }}>
                  <span className="bpa-field-label">Ano</span>
                  <span className="bpa-field-val">{ano || ''}</span>
                </div>
                <div className="bpa-field" style={{ flex: 1 }} />
                <div className="bpa-field" style={{ width: '100px', textAlign: 'center' }}>
                  <span className="bpa-field-label">Folha</span>
                  <span className="bpa-field-val">{page.folhaNumero}</span>
                </div>
              </div>
            </div>

            {/* Tabela de Atendimento Realizado (20 linhas por página) */}
            <div className="bpa-box">
              <div className="bpa-section-bar">ATENDIMENTO REALIZADO</div>
              <table className="bpa-c-table">
                <thead>
                  <tr>
                    <th style={{ width: '75px' }}>Sequência</th>
                    <th>Procedimento</th>
                    <th style={{ width: '120px' }}>CBO</th>
                    <th style={{ width: '80px' }}>Idade</th>
                    <th style={{ width: '120px' }}>Quantidade</th>
                  </tr>
                </thead>
                <tbody>
                  {page.rows.map((row, idx) => {
                    const seq = String(page.startSeq + idx).padStart(2, '0');
                    return (
                      <tr key={seq}>
                        <td style={{ color: '#1e4a7a' }}>{seq}</td>
                        <td>{row ? row.procedimento_codigo : ''}</td>
                        <td>{row ? row.cbo : ''}</td>
                        <td>{row ? (row.idade || '') : ''}</td>
                        <td>{row ? String(row.quantidade).padStart(2, '0') : ''}</td>
                      </tr>
                    );
                  })}
                  <tr>
                    <td colSpan="4" style={{ textAlign: 'right', fontWeight: 'bold', color: '#1e4a7a', borderBottom: 'none' }}>
                      TOTAL
                    </td>
                    <td style={{ fontWeight: 'bold', fontSize: '12px', borderBottom: 'none' }}>
                      {String(page.totalPagina).padStart(2, '0')}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Formalização */}
          <div>
            <div className="bpa-section-bar" style={{ marginBottom: '4px' }}>FORMALIZAÇÃO</div>
            <div className="bpa-footer-sign" style={{ marginTop: 0 }}>
              <div className="bpa-sign-box">
                <div className="bpa-sign-title">Responsável (Estabelecimento de Saúde)</div>
                <div className="bpa-sign-lines">
                  <span>CARIMBO</span>
                  <span>RUBRICA</span>
                  <span>DATA: ____/____/______</span>
                </div>
              </div>
              <div className="bpa-sign-box">
                <div className="bpa-sign-title">Gestor Municipal / Estadual</div>
                <div className="bpa-sign-lines">
                  <span>CARIMBO</span>
                  <span>RUBRICA</span>
                  <span>DATA: ____/____/______</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

