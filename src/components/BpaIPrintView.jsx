import React from 'react';
import './FichaPrint.css';
import './BpaPrint.css';

export default function BpaIPrintView({ fichas }) {
  const ITEMS_PER_PAGE = 3;

  const formatDateToBR = (dateStr) => {
    if (!dateStr) return '';
    if (dateStr.includes('/')) return dateStr;
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return dateStr;
  };

  const formatMesAno = (mesStr) => {
    if (!mesStr) return '';
    const [ano, mes] = mesStr.split('-');
    return `${mes}/${ano}`;
  };

  // Constrói todas as páginas (3 sequências por folha por profissional/mês)
  const allPages = [];
  (fichas || []).forEach((ficha) => {
    const { profissional, mesAtendimento, equipe, registros } = ficha;
    const ordenados = [...(registros || [])].sort((a, b) =>
      String(a.data_atendimento || '').localeCompare(String(b.data_atendimento || ''))
    );

    const totalPages = Math.max(1, Math.ceil(ordenados.length / ITEMS_PER_PAGE));
    for (let p = 0; p < totalPages; p++) {
      const slice = ordenados.slice(p * ITEMS_PER_PAGE, (p + 1) * ITEMS_PER_PAGE);
      while (slice.length < ITEMS_PER_PAGE) {
        slice.push(null);
      }
      allPages.push({
        key: `${profissional?.id || 'prof'}-${mesAtendimento}-${p}`,
        profissional,
        mesAtendimento,
        equipe: equipe || ordenados.find(r => r.equipe)?.equipe || '',
        folhaNumero: String(p + 1).padStart(2, '0'),
        startSeq: p * ITEMS_PER_PAGE + 1,
        items: slice
      });
    }
  });

  return (
    <div className="print-container">
      {allPages.map((page) => (
        <div className="bpa-page" key={page.key}>
          <div>
            {/* Cabeçalho Oficial BPA-I */}
            <div className="bpa-top-header">
              <div className="bpa-sus-box">
                <div className="bpa-sus-title">
                  Ministério<br />da Saúde
                </div>
                <div className="bpa-sus-logo">SUS</div>
              </div>
              <div className="bpa-form-title-box">
                <span className="bpa-form-sigla">BPA-I</span>
                <div className="bpa-form-desc">
                  Boletim de Produção Ambulatorial<br />Dados Individualizados
                </div>
              </div>
            </div>

            {/* Identificação do Estabelecimento */}
            <div className="bpa-box">
              <div className="bpa-section-bar">IDENTIFICAÇÃO DO ESTABELECIMENTO DE SAÚDE</div>
              <div className="bpa-grid-row">
                <div className="bpa-field" style={{ flex: 1 }}>
                  <span className="bpa-field-label">Nome do Estabelecimento de Saúde</span>
                  <span className="bpa-field-val">CAPS I</span>
                </div>
                <div className="bpa-field" style={{ width: '160px' }}>
                  <span className="bpa-field-label">CNES</span>
                  <span className="bpa-field-val">5057485</span>
                </div>
              </div>
            </div>

            {/* Identificação do Profissional */}
            <div className="bpa-box">
              <div className="bpa-section-bar">IDENTIFICAÇÃO DO PROFISSIONAL</div>
              <div className="bpa-grid-row">
                <div className="bpa-field" style={{ width: '210px' }}>
                  <span className="bpa-field-label">Cartão Nacional de Saúde (CNS)</span>
                  <span className="bpa-field-val">{page.profissional?.cns || ''}</span>
                </div>
                <div className="bpa-field" style={{ flex: 1 }}>
                  <span className="bpa-field-label">Nome do Profissional</span>
                  <span className="bpa-field-val">{page.profissional?.nome || ''}</span>
                </div>
              </div>
              <div className="bpa-grid-row">
                <div className="bpa-field" style={{ width: '130px' }}>
                  <span className="bpa-field-label">CBO</span>
                  <span className="bpa-field-val">{page.profissional?.cbo || ''}</span>
                </div>
                <div className="bpa-field" style={{ width: '110px' }}>
                  <span className="bpa-field-label">Mês / Ano</span>
                  <span className="bpa-field-val">{formatMesAno(page.mesAtendimento)}</span>
                </div>
                <div className="bpa-field" style={{ flex: 1 }}>
                  <span className="bpa-field-label">Equipe</span>
                  <span className="bpa-field-val">{page.equipe || ''}</span>
                </div>
                <div className="bpa-field" style={{ width: '80px', textAlign: 'center' }}>
                  <span className="bpa-field-label">Folha</span>
                  <span className="bpa-field-val">{page.folhaNumero}</span>
                </div>
              </div>
            </div>

            {/* 3 Sequências por Folha */}
            {page.items.map((item, idx) => {
              const seqNum = page.startSeq + idx;
              const pac = item?.paciente;
              const reg = item?.registro;
              const sexoNorm = String(pac?.sexo || '').trim().toUpperCase();
              const isMasc = sexoNorm === 'M' || sexoNorm.startsWith('MASC');
              const isFem = sexoNorm === 'F' || sexoNorm.startsWith('FEM');

              return (
                <div className="bpa-box" key={seqNum}>
                  <div className="bpa-seq-bar">
                    <span>SEQUÊNCIA {seqNum}</span>
                    <span>IDENTIFICAÇÃO DO PACIENTE</span>
                    <span style={{ width: '60px' }} />
                  </div>

                  {/* Linha 1: CPF + Nome */}
                  <div className="bpa-grid-row">
                    <div className="bpa-field" style={{ width: '190px' }}>
                      <span className="bpa-field-label">CPF do Paciente</span>
                      <span className="bpa-field-val">{pac?.cpf || ''}</span>
                    </div>
                    <div className="bpa-field" style={{ flex: 1 }}>
                      <span className="bpa-field-label">Nome do Paciente</span>
                      <span className="bpa-field-val">{pac?.nome || ''}</span>
                    </div>
                  </div>

                  {/* Linha 2: Sexo, Nasc, Nacionalidade, Raça/Cor, Etnia, CEP, IBGE */}
                  <div className="bpa-grid-row">
                    <div className="bpa-field" style={{ width: '88px' }}>
                      <span className="bpa-field-label">Sexo</span>
                      <span className="bpa-field-val" style={{ fontSize: '9px' }}>
                        {pac ? (isMasc ? '[X] M  [ ] F' : isFem ? '[ ] M  [X] F' : '[ ] M  [ ] F') : '[ ] M  [ ] F'}
                      </span>
                    </div>
                    <div className="bpa-field" style={{ width: '92px' }}>
                      <span className="bpa-field-label">Data Nascimento</span>
                      <span className="bpa-field-val">{formatDateToBR(pac?.data_nascimento)}</span>
                    </div>
                    <div className="bpa-field" style={{ width: '75px' }}>
                      <span className="bpa-field-label">Nacionalidade</span>
                      <span className="bpa-field-val">{reg?.nacionalidade || (pac ? 'Brasileira' : '')}</span>
                    </div>
                    <div className="bpa-field" style={{ width: '65px' }}>
                      <span className="bpa-field-label">Raça/Cor</span>
                      <span className="bpa-field-val">{reg?.raca_cor || ''}</span>
                    </div>
                    <div className="bpa-field" style={{ width: '65px' }}>
                      <span className="bpa-field-label">Etnia</span>
                      <span className="bpa-field-val">{reg?.etnia || ''}</span>
                    </div>
                    <div className="bpa-field" style={{ flex: 1 }}>
                      <span className="bpa-field-label">Cód. IBGE Município</span>
                      <span className="bpa-field-val">{reg?.cod_ibge_municipio || ''}</span>
                    </div>
                  </div>

                  {/* Linha 3: Endereço e Telefone */}
                  <div className="bpa-grid-row">
                    <div className="bpa-field" style={{ flex: 1 }}>
                      <span className="bpa-field-label">Endereço</span>
                      <span className="bpa-field-val">{pac?.endereco || ''}</span>
                    </div>
                    <div className="bpa-field" style={{ width: '130px' }}>
                      <span className="bpa-field-label">Telefone de Contato</span>
                      <span className="bpa-field-val">{pac?.telefone || ''}</span>
                    </div>
                  </div>

                  {/* Sub-barra Procedimento Realizado */}
                  <div className="bpa-sub-bar">PROCEDIMENTO REALIZADO</div>

                  {/* Linha 4: Data, Código, Qtde, CNPJ */}
                  <div className="bpa-grid-row">
                    <div className="bpa-field" style={{ width: '105px' }}>
                      <span className="bpa-field-label">Data do Atendimento</span>
                      <span className="bpa-field-val">{formatDateToBR(reg?.data_atendimento)}</span>
                    </div>
                    <div className="bpa-field" style={{ flex: 1 }}>
                      <span className="bpa-field-label">Código do Procedimento</span>
                      <span className="bpa-field-val">{reg?.procedimento_codigo || ''}</span>
                    </div>
                    <div className="bpa-field" style={{ width: '65px', textAlign: 'center' }}>
                      <span className="bpa-field-label">Qtde.</span>
                      <span className="bpa-field-val">{reg ? String(reg.quantidade || 1).padStart(2, '0') : ''}</span>
                    </div>
                    <div className="bpa-field" style={{ width: '140px' }}>
                      <span className="bpa-field-label">CNPJ</span>
                      <span className="bpa-field-val">{reg?.cnpj || ''}</span>
                    </div>
                  </div>

                  {/* Linha 5: Serviço, Class, CID, Caráter, Autorização */}
                  <div className="bpa-grid-row">
                    <div className="bpa-field" style={{ width: '70px' }}>
                      <span className="bpa-field-label">Serviço</span>
                      <span className="bpa-field-val">{reg?.servico || ''}</span>
                    </div>
                    <div className="bpa-field" style={{ width: '65px' }}>
                      <span className="bpa-field-label">Class</span>
                      <span className="bpa-field-val">{reg?.classificacao || ''}</span>
                    </div>
                    <div className="bpa-field" style={{ width: '75px' }}>
                      <span className="bpa-field-label">CID</span>
                      <span className="bpa-field-val">{reg?.cid || pac?.cid_principal || ''}</span>
                    </div>
                    <div className="bpa-field" style={{ width: '115px' }}>
                      <span className="bpa-field-label">Caráter Atendimento</span>
                      <span className="bpa-field-val">{reg?.carater_atendimento || (reg ? '01' : '')}</span>
                    </div>
                    <div className="bpa-field" style={{ flex: 1 }}>
                      <span className="bpa-field-label">Nº da Autorização</span>
                      <span className="bpa-field-val">{reg?.numero_autorizacao || ''}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Rodapé de Assinaturas */}
          <div className="bpa-footer-sign">
            <div className="bpa-sign-box">
              <div className="bpa-sign-title">Responsável pelo Estabelecimento de Saúde</div>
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
      ))}
    </div>
  );
}

