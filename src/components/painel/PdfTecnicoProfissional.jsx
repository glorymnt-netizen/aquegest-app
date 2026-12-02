import { TIPOS_OS, nomeDocOS, tipoDaOS } from '@/lib/tiposOS';
import React from 'react';
import { dataBR, moeda, numero } from '@/lib/orcamentos';
import { camposTecnicosPreenchidos } from '@/components/painel/CamposTecnicos';

const validade = (created) => {
    if (!created) return '—';
    const d = new Date(created);
    d.setDate(d.getDate() + 30);
    return d.toLocaleDateString('pt-BR');
};

/* ── Primitivos tipográficos ────────────────────────────── */

const SecaoTitulo = ({ children, cor }) => (
    <tr>
        <td
            colSpan={6}
            style={{
                background: cor,
                color: '#fff',
                fontWeight: 700,
                fontSize: '9pt',
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                padding: '4px 6px',
            }}
        >
            {children}
        </td>
    </tr>
);

const CabecalhoTabela = () => (
    <tr style={{ background: '#f0f0f0' }}>
        {['Código', 'Descrição', 'Un.', 'Qtd.', 'Vlr. Unit.', 'Total'].map((h, i) => (
            <td
                key={h}
                style={{
                    fontWeight: 700,
                    fontSize: '8.5pt',
                    padding: '3px 5px',
                    borderBottom: '1px solid #ccc',
                    textAlign: i >= 3 ? 'right' : i === 2 ? 'center' : 'left',
                    whiteSpace: 'nowrap',
                }}
            >
                {h}
            </td>
        ))}
    </tr>
);

const LinhaItem = ({ linha, i }) => (
    <tr style={{ background: i % 2 === 0 ? '#fff' : '#fafafa' }}>
        <td style={{ fontSize: '8pt', padding: '3px 5px', borderBottom: '1px solid #eee', color: '#555' }}>
            {linha.codigo || '—'}
        </td>
        <td style={{ fontSize: '8.5pt', padding: '3px 5px', borderBottom: '1px solid #eee' }}>
            {linha.nome}
        </td>
        <td style={{ fontSize: '8pt', padding: '3px 5px', borderBottom: '1px solid #eee', textAlign: 'center', whiteSpace: 'nowrap' }}>
            {linha.unidade || 'un'}
        </td>
        <td style={{ fontSize: '8pt', padding: '3px 5px', borderBottom: '1px solid #eee', textAlign: 'right', whiteSpace: 'nowrap' }}>
            {numero(linha.quantidade, 2)}
        </td>
        <td style={{ fontSize: '8pt', padding: '3px 5px', borderBottom: '1px solid #eee', textAlign: 'right', whiteSpace: 'nowrap' }}>
            {moeda(linha.preco_unitario)}
        </td>
        <td style={{ fontSize: '8pt', padding: '3px 5px', borderBottom: '1px solid #eee', textAlign: 'right', whiteSpace: 'nowrap', fontWeight: 500 }}>
            {moeda(linha.total ?? Number(linha.quantidade || 0) * Number(linha.preco_unitario || 0))}
        </td>
    </tr>
);

const SubtotalLinha = ({ valor, cor }) => (
    <tr>
        <td
            colSpan={5}
            style={{
                textAlign: 'right',
                fontSize: '8.5pt',
                fontWeight: 700,
                padding: '3px 5px',
                color: cor,
                background: '#f7f7f7',
                borderTop: `1px solid ${cor}55`,
            }}
        >
            Subtotal da categoria
        </td>
        <td
            style={{
                textAlign: 'right',
                fontSize: '8.5pt',
                fontWeight: 700,
                padding: '3px 5px',
                color: cor,
                background: '#f7f7f7',
                borderTop: `1px solid ${cor}55`,
                whiteSpace: 'nowrap',
            }}
        >
            {moeda(valor)}
        </td>
    </tr>
);

const EspacadorTabela = () => (
    <tr>
        <td colSpan={6} style={{ height: '6px', background: '#fff' }} />
    </tr>
);

/* ── Bloco de campo técnico ─────────────────────────────── */

const CampoTec = ({ rotulo, valor }) =>
    !valor ? null : (
        <div style={{ display: 'flex', gap: '4px', marginBottom: '2px', fontSize: '9pt' }}>
            <span style={{ color: '#555', minWidth: '180px', flexShrink: 0 }}>{rotulo}:</span>
            <span style={{ fontWeight: 500 }}>{valor}</span>
        </div>
    );

/* ── Linha de totalização ───────────────────────────────── */

const TotalLinha = ({ rotulo, valor, destaque, cor }) => (
    <tr
        style={
            destaque
                ? { background: cor, color: '#fff' }
                : { borderBottom: '1px solid #eee' }
        }
    >
        <td
            style={{
                padding: destaque ? '6px 10px' : '3px 10px',
                fontSize: destaque ? '10pt' : '9pt',
                fontWeight: destaque ? 700 : 400,
                letterSpacing: destaque ? '0.05em' : undefined,
                textTransform: destaque ? 'uppercase' : undefined,
            }}
        >
            {rotulo}
        </td>
        <td
            style={{
                padding: destaque ? '6px 10px' : '3px 10px',
                fontSize: destaque ? '12pt' : '9pt',
                fontWeight: destaque ? 700 : 500,
                textAlign: 'right',
                whiteSpace: 'nowrap',
            }}
        >
            {valor}
        </td>
    </tr>
);

/* ══════════════════════════════════════════════════════════
   COMPONENTE PRINCIPAL
══════════════════════════════════════════════════════════ */

const PdfTecnicoProfissional = ({ orcamento, qr }) => {
    const snap = orcamento.snapshot || {};
    const empresa = snap.empresa || {};
    const cliente = snap.cliente || orcamento.expand?.cliente || {};
    const cor = empresa.cor_primaria || '#0E7490';

    const tecnicos = camposTecnicosPreenchidos(orcamento.tecnico);

    /* Dados técnicos diretos do orçamento também */
    const dadosTec = [
        { rotulo: 'Tipo de Poço', valor: orcamento.tipo_poco },
        { rotulo: 'Tipo de Solo', valor: orcamento.tipo_solo },
        {
            rotulo: 'Profundidade Prevista',
            valor: orcamento.profundidade > 0 ? `${numero(orcamento.profundidade)} m` : null,
        },
        {
            rotulo: 'Deslocamento',
            valor: orcamento.distancia > 0 ? `${numero(orcamento.distancia)} km` : null,
        },
        ...tecnicos,
    ].filter((d) => d.valor);

    /* Montar grupos de linhas */
    const linhas = Array.isArray(orcamento.linhas) ? orcamento.linhas : [];
    const detalhes = snap.detalhes || [];
    const categorias = Array.isArray(orcamento.categorias)
        ? [...orcamento.categorias].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))
        : [];

    const grupos = [];

    if (detalhes.length > 0) {
        grupos.push({
            titulo: 'Mobilização e Perfuração (regras de preço)',
            linhas: detalhes.map((d) => ({
                codigo: '—',
                nome: d.rotulo,
                quantidade: 1,
                unidade: 'vb',
                preco_unitario: d.valor,
                total: d.valor,
            })),
            subtotal: detalhes.reduce((s, d) => s + Number(d.valor || 0), 0),
        });
    }

    categorias.forEach((c) => {
        const gl = linhas.filter((l) => l.categoria === c.nome);
        if (gl.length === 0) return;
        grupos.push({
            titulo: c.nome,
            linhas: gl,
            subtotal: gl.reduce((s, l) => s + Number(l.quantidade || 0) * Number(l.preco_unitario || 0), 0),
        });
    });

    const restantes = linhas.filter((l) => !categorias.some((c) => c.nome === l.categoria));
    if (restantes.length > 0) {
        grupos.push({
            titulo: 'Serviços e Materiais',
            linhas: restantes,
            subtotal: restantes.reduce((s, l) => s + Number(l.quantidade || 0) * Number(l.preco_unitario || 0), 0),
        });
    }

    const totalDeslocamento = detalhes
        .filter((d) => d.rotulo?.toLowerCase().includes('desloc'))
        .reduce((s, d) => s + Number(d.valor || 0), 0);

    /* ── Estilos base ─────────────────────────────────────── */
    const base = {
        fontFamily: 'Arial, Helvetica, sans-serif',
        fontSize: '10pt',
        color: '#1a1a1a',
        background: '#fff',
        lineHeight: '1.4',
    };

    const tdBorda = {
        border: '1px solid #d0d0d0',
        padding: '3px 6px',
        verticalAlign: 'top',
    };

    const tituloSecao = {
        fontSize: '9pt',
        fontWeight: 700,
        textTransform: 'uppercase',
        letterSpacing: '0.1em',
        color: cor,
        borderBottom: `2px solid ${cor}`,
        paddingBottom: '3px',
        marginBottom: '6px',
        marginTop: '12px',
    };

    return (
        <div style={base}>

            {/* ═══════════════════════════════════════════
                CABEÇALHO — 3 colunas
            ═══════════════════════════════════════════ */}
            <table
                style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '0' }}
                cellPadding={0}
                cellSpacing={0}
            >
                <tbody>
                    <tr>
                        {/* Logo principal */}
                        <td
                            style={{
                                ...tdBorda,
                                width: '22%',
                                textAlign: 'center',
                                verticalAlign: 'middle',
                                padding: '8px',
                                minHeight: '110px',
                            }}
                        >
                            {empresa.logo_url ? (
                                <img
                                    src={empresa.logo_url}
                                    alt={empresa.nome}
                                    style={{
                                        maxHeight: '100px',
                                        maxWidth: '180px',
                                        width: 'auto',
                                        height: 'auto',
                                        objectFit: 'contain',
                                        display: 'block',
                                        margin: '0 auto',
                                    }}
                                />
                            ) : (
                                <div
                                    style={{
                                        width: '120px',
                                        height: '80px',
                                        border: '1px dashed #ccc',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        fontSize: '8pt',
                                        color: '#bbb',
                                        margin: '0 auto',
                                    }}
                                >
                                    LOGOMARCA
                                </div>
                            )}
                        </td>

                        {/* Dados da empresa — centro */}
                        <td
                            style={{
                                ...tdBorda,
                                textAlign: 'center',
                                verticalAlign: 'middle',
                                padding: '8px 12px',
                            }}
                        >
                            <div style={{ fontWeight: 700, fontSize: '13pt', color: cor, marginBottom: '3px' }}>
                                {empresa.nome}
                            </div>
                            {empresa.razao_social && empresa.razao_social !== empresa.nome && (
                                <div style={{ fontSize: '8.5pt', color: '#555', marginBottom: '2px' }}>
                                    {empresa.razao_social}
                                </div>
                            )}
                            {empresa.cnpj && (
                                <div style={{ fontSize: '9pt', color: '#444' }}>
                                    CNPJ: {empresa.cnpj}
                                </div>
                            )}
                            {empresa.endereco && (
                                <div style={{ fontSize: '8.5pt', color: '#555', marginTop: '2px' }}>
                                    {empresa.endereco}
                                </div>
                            )}
                            {(empresa.cidade || empresa.estado) && (
                                <div style={{ fontSize: '8.5pt', color: '#555' }}>
                                    {[empresa.cidade, empresa.estado].filter(Boolean).join(' / ')}
                                </div>
                            )}
                            <div style={{ fontSize: '8.5pt', color: '#555', marginTop: '2px' }}>
                                {[
                                    empresa.telefone && `Tel: ${empresa.telefone}`,
                                    empresa.whatsapp && `WhatsApp: ${empresa.whatsapp}`,
                                ]
                                    .filter(Boolean)
                                    .join('  ·  ')}
                            </div>
                            {empresa.email && (
                                <div style={{ fontSize: '8.5pt', color: '#555' }}>{empresa.email}</div>
                            )}
                            {empresa.site && (
                                <div style={{ fontSize: '8.5pt', color: '#555' }}>{empresa.site}</div>
                            )}
                        </td>

                        {/* Logo certificação — direita */}
                        <td
                            style={{
                                ...tdBorda,
                                width: '22%',
                                textAlign: 'center',
                                verticalAlign: 'middle',
                                padding: '8px',
                                minHeight: '110px',
                            }}
                        >
                            {empresa.logo_certificacao_url ? (
                                <img
                                    src={empresa.logo_certificacao_url}
                                    alt="Certificação"
                                    style={{
                                        maxHeight: '100px',
                                        maxWidth: '180px',
                                        width: 'auto',
                                        height: 'auto',
                                        objectFit: 'contain',
                                        display: 'block',
                                        margin: '0 auto',
                                    }}
                                />
                            ) : (
                                <div style={{ width: '100px', height: '80px', margin: '0 auto' }} />
                            )}
                        </td>
                    </tr>

                    {/* Faixa de identificação do documento */}
                    <tr>
                        <td
                            colSpan={3}
                            style={{
                                background: cor,
                                color: '#fff',
                                textAlign: 'center',
                                padding: '5px 10px',
                                fontSize: '10pt',
                                fontWeight: 700,
                                letterSpacing: '0.12em',
                                textTransform: 'uppercase',
                            }}
                        >
                            Proposta Técnica de Perfuração de Poço Artesiano
                        </td>
                    </tr>

                    {/* Linha de metadados */}
                    <tr>
                        <td
                            colSpan={3}
                            style={{
                                ...tdBorda,
                                background: '#f5f5f5',
                                padding: '4px 10px',
                            }}
                        >
                            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                <tbody>
                                    <tr>
                                        {[
                                            { label: `Nº da ${TIPOS_OS[tipoDaOS(orcamento)].sigla}`, value: orcamento.numero },
                                            { label: 'Data de Emissão', value: dataBR(orcamento.created) },
                                            { label: 'Validade', value: validade(orcamento.created) },
                                            {
                                                label: 'Responsável',
                                                value: orcamento.criado_por || empresa.responsavel || '—',
                                            },
                                        ].map(({ label, value }) => (
                                            <td
                                                key={label}
                                                style={{
                                                    fontSize: '8.5pt',
                                                    padding: '2px 10px',
                                                    borderRight: '1px solid #ddd',
                                                    textAlign: 'center',
                                                    verticalAlign: 'top',
                                                }}
                                            >
                                                <div style={{ color: '#777', fontSize: '7.5pt', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                                                    {label}
                                                </div>
                                                <div style={{ fontWeight: 700, color: cor }}>{value}</div>
                                            </td>
                                        ))}
                                    </tr>
                                </tbody>
                            </table>
                        </td>
                    </tr>
                </tbody>
            </table>

            {/* ═══════════════════════════════════════════
                DADOS DO CLIENTE
            ═══════════════════════════════════════════ */}
            <div style={tituloSecao}>Dados do Cliente</div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '9pt' }}>
                <tbody>
                    <tr>
                        <td style={{ width: '50%', verticalAlign: 'top', paddingRight: '16px' }}>
                            {cliente.nome && (
                                <div style={{ marginBottom: '2px' }}>
                                    <span style={{ color: '#666' }}>Nome: </span>
                                    <strong>{cliente.nome}</strong>
                                </div>
                            )}
                            {cliente.documento && (
                                <div style={{ marginBottom: '2px' }}>
                                    <span style={{ color: '#666' }}>CPF / CNPJ: </span>
                                    <span>{cliente.documento}</span>
                                </div>
                            )}
                            {cliente.telefone && (
                                <div style={{ marginBottom: '2px' }}>
                                    <span style={{ color: '#666' }}>Telefone: </span>
                                    <span>{cliente.telefone}</span>
                                </div>
                            )}
                            {cliente.whatsapp && (
                                <div style={{ marginBottom: '2px' }}>
                                    <span style={{ color: '#666' }}>WhatsApp: </span>
                                    <span>{cliente.whatsapp}</span>
                                </div>
                            )}
                            {cliente.email && (
                                <div style={{ marginBottom: '2px' }}>
                                    <span style={{ color: '#666' }}>E-mail: </span>
                                    <span>{cliente.email}</span>
                                </div>
                            )}
                        </td>
                        <td style={{ width: '50%', verticalAlign: 'top' }}>
                            {cliente.endereco && (
                                <div style={{ marginBottom: '2px' }}>
                                    <span style={{ color: '#666' }}>Endereço: </span>
                                    <span>{cliente.endereco}</span>
                                </div>
                            )}
                            {(cliente.cidade || cliente.estado) && (
                                <div style={{ marginBottom: '2px' }}>
                                    <span style={{ color: '#666' }}>Cidade / UF: </span>
                                    <span>{[cliente.cidade, cliente.estado].filter(Boolean).join(' / ')}</span>
                                </div>
                            )}
                            {(orcamento.cidade || orcamento.estado) && (
                                <div style={{ marginBottom: '2px' }}>
                                    <span style={{ color: '#666' }}>Local da obra: </span>
                                    <span>{[orcamento.cidade, orcamento.estado].filter(Boolean).join(' / ')}</span>
                                </div>
                            )}
                        </td>
                    </tr>
                </tbody>
            </table>

            {/* ═══════════════════════════════════════════
                DADOS TÉCNICOS
            ═══════════════════════════════════════════ */}
            {dadosTec.length > 0 && (
                <>
                    <div style={tituloSecao}>Dados Técnicos do Poço</div>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '9pt' }}>
                        <tbody>
                            <tr>
                                <td style={{ width: '50%', verticalAlign: 'top', paddingRight: '16px' }}>
                                    {dadosTec.slice(0, Math.ceil(dadosTec.length / 2)).map((d) => (
                                        <CampoTec key={d.rotulo} rotulo={d.rotulo} valor={d.valor} />
                                    ))}
                                </td>
                                <td style={{ width: '50%', verticalAlign: 'top' }}>
                                    {dadosTec.slice(Math.ceil(dadosTec.length / 2)).map((d) => (
                                        <CampoTec key={d.rotulo} rotulo={d.rotulo} valor={d.valor} />
                                    ))}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </>
            )}

            {/* ═══════════════════════════════════════════
                TABELA PRINCIPAL — SERVIÇOS POR CATEGORIA
            ═══════════════════════════════════════════ */}
            <div style={tituloSecao}>Serviços e Materiais por Categoria</div>

            <table
                style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    tableLayout: 'fixed',
                    border: '1px solid #ccc',
                }}
            >
                <colgroup>
                    <col style={{ width: '10%' }} />
                    <col style={{ width: '42%' }} />
                    <col style={{ width: '7%' }} />
                    <col style={{ width: '9%' }} />
                    <col style={{ width: '15%' }} />
                    <col style={{ width: '17%' }} />
                </colgroup>
                <tbody>
                    {grupos.map((g, gi) => (
                        <React.Fragment key={`g-${gi}`}>
                            {gi > 0 && <EspacadorTabela />}
                            <SecaoTitulo cor={cor}>{g.titulo}</SecaoTitulo>
                            <CabecalhoTabela />
                            {g.linhas.map((l, li) => (
                                <LinhaItem key={`${gi}-${li}`} linha={l} i={li} />
                            ))}
                            <SubtotalLinha valor={g.subtotal} cor={cor} />
                        </React.Fragment>
                    ))}
                </tbody>
            </table>

            {/* ═══════════════════════════════════════════
                TOTALIZAÇÃO
            ═══════════════════════════════════════════ */}
            <div style={tituloSecao}>Totalização</div>

            <table
                style={{
                    marginLeft: 'auto',
                    width: '300px',
                    borderCollapse: 'collapse',
                    border: '1px solid #ccc',
                    fontSize: '9pt',
                }}
            >
                <tbody>
                    <TotalLinha rotulo="Subtotal Geral" valor={moeda(orcamento.subtotal)} cor={cor} />
                    <TotalLinha rotulo="Descontos" valor={`– ${moeda(orcamento.desconto || 0)}`} cor={cor} />
                    {totalDeslocamento > 0 && (
                        <TotalLinha rotulo="Deslocamento" valor={moeda(totalDeslocamento)} cor={cor} />
                    )}
                    <TotalLinha rotulo="Impostos" valor={moeda(orcamento.imposto || 0)} cor={cor} />
                    <TotalLinha rotulo="VALOR FINAL" valor={moeda(orcamento.total)} destaque cor={cor} />
                </tbody>
            </table>

            {/* ═══════════════════════════════════════════
                CONDIÇÕES GERAIS
            ═══════════════════════════════════════════ */}
            <div style={tituloSecao}>Condições Gerais</div>

            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '9pt' }}>
                <tbody>
                    {empresa.garantias && (
                        <tr>
                            <td style={{ width: '140px', fontWeight: 700, color: '#444', verticalAlign: 'top', paddingBottom: '4px' }}>
                                Garantias:
                            </td>
                            <td style={{ paddingBottom: '4px', whiteSpace: 'pre-line' }}>{empresa.garantias}</td>
                        </tr>
                    )}
                    {empresa.termos && (
                        <tr>
                            <td style={{ width: '140px', fontWeight: 700, color: '#444', verticalAlign: 'top', paddingBottom: '4px' }}>
                                Prazo / Pagamento:
                            </td>
                            <td style={{ paddingBottom: '4px', whiteSpace: 'pre-line' }}>{empresa.termos}</td>
                        </tr>
                    )}
                    {empresa.dados_bancarios && (
                        <tr>
                            <td style={{ fontWeight: 700, color: '#444', verticalAlign: 'top', paddingBottom: '4px' }}>
                                Dados Bancários:
                            </td>
                            <td style={{ paddingBottom: '4px' }}>{empresa.dados_bancarios}</td>
                        </tr>
                    )}
                    {empresa.pix && (
                        <tr>
                            <td style={{ fontWeight: 700, color: '#444', verticalAlign: 'top', paddingBottom: '4px' }}>
                                Pix:
                            </td>
                            <td style={{ paddingBottom: '4px' }}>{empresa.pix}</td>
                        </tr>
                    )}
                    <tr>
                        <td style={{ fontWeight: 700, color: '#444', verticalAlign: 'top', paddingBottom: '4px' }}>
                            Validade:
                        </td>
                        <td style={{ paddingBottom: '4px' }}>{validade(orcamento.created)}</td>
                    </tr>
                    {orcamento.observacoes && (
                        <tr>
                            <td style={{ fontWeight: 700, color: '#444', verticalAlign: 'top', paddingBottom: '4px' }}>
                                Observações:
                            </td>
                            <td style={{ paddingBottom: '4px', whiteSpace: 'pre-line' }}>{orcamento.observacoes}</td>
                        </tr>
                    )}
                </tbody>
            </table>

            {/* ═══════════════════════════════════════════
                ASSINATURAS
            ═══════════════════════════════════════════ */}
            <div style={tituloSecao}>Assinaturas</div>

            <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '4px' }}>
                <tbody>
                    <tr>
                        <td style={{ width: '45%', paddingRight: '20px' }}>
                            <div
                                style={{
                                    borderTop: '1px solid #333',
                                    paddingTop: '4px',
                                    fontSize: '9pt',
                                    marginTop: '32px',
                                }}
                            >
                                <div style={{ fontWeight: 700 }}>Contratante</div>
                                <div style={{ color: '#555' }}>{cliente.nome || '—'}</div>
                                <div style={{ color: '#999', fontSize: '8pt', marginTop: '2px' }}>
                                    Data: _____ / _____ / _________
                                </div>
                            </div>
                        </td>
                        <td style={{ width: '10%', textAlign: 'center', verticalAlign: 'bottom' }}>
                            {qr && (
                                <div style={{ textAlign: 'center' }}>
                                    <img
                                        src={qr}
                                        alt="QR Code"
                                        style={{
                                            width: '80px',
                                            height: '80px',
                                            border: '1px solid #ddd',
                                            borderRadius: '4px',
                                        }}
                                    />
                                    <div style={{ fontSize: '7pt', color: '#999', textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: '2px' }}>
                                        Aprovar online
                                    </div>
                                </div>
                            )}
                        </td>
                        <td style={{ width: '45%', paddingLeft: '20px' }}>
                            <div
                                style={{
                                    borderTop: '1px solid #333',
                                    paddingTop: '4px',
                                    fontSize: '9pt',
                                    marginTop: '32px',
                                }}
                            >
                                <div style={{ fontWeight: 700 }}>Empresa Contratada</div>
                                <div style={{ color: '#555' }}>{empresa.nome || '—'}</div>
                                <div style={{ color: '#999', fontSize: '8pt', marginTop: '2px' }}>
                                    Data: _____ / _____ / _________
                                </div>
                            </div>
                        </td>
                    </tr>
                </tbody>
            </table>

            {/* Assinatura eletrônica */}
            {orcamento.assinatura && (
                <div
                    style={{
                        marginTop: '10px',
                        borderTop: '1px dashed #ccc',
                        paddingTop: '4px',
                        fontSize: '8pt',
                        color: '#888',
                    }}
                >
                    <strong>Assinatura eletrônica:</strong> {orcamento.assinatura} · Registrada em{' '}
                    {dataBR(orcamento.updated)} · Situação: {orcamento.status}
                </div>
            )}

            {/* ═══════════════════════════════════════════
                RODAPÉ
            ═══════════════════════════════════════════ */}
            <div
                style={{
                    marginTop: '14px',
                    borderTop: `2px solid ${cor}`,
                    paddingTop: '4px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: '7.5pt',
                    color: '#888',
                }}
            >
                <span>{empresa.rodape_pdf || empresa.nome}</span>
                <span>{nomeDocOS(orcamento)} nº {orcamento.numero}</span>
                <span className="pagina-contador" />
            </div>
        </div>
    );
};

export default PdfTecnicoProfissional;
