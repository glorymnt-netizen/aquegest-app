/**
 * DocumentoOrcamento — três modelos de PDF: moderno, classico, minimalista
 * Todos os modelos contêm os mesmos dados; apenas a apresentação visual difere.
 */
import React from 'react';
import { dataBR, moeda, numero } from '@/lib/orcamentos';
import { nomeDocOS, tipoDaOS } from '@/lib/tiposOS';
import PdfTecnicoProfissional from '@/components/painel/PdfTecnicoProfissional';

/* ─── helpers compartilhados ─── */

const validade = (created) => {
    if (!created) return '—';
    const d = new Date(created);
    d.setDate(d.getDate() + 30);
    return d.toLocaleDateString('pt-BR');
};

const LinhasTabela = ({ orcamento, estilo }) => {
    const detalhes = orcamento.snapshot?.detalhes || [];
    const linhas = Array.isArray(orcamento.linhas) ? orcamento.linhas : [];
    const { cor, bordaTabela, fundo, textoCabecalho } = estilo;

    return (
        <table className="w-full border-collapse text-[11.5px]">
            <thead>
                <tr style={fundo ? { background: cor, color: textoCabecalho || '#fff' } : { borderBottom: `2px solid ${cor}` }}>
                    <th className={`py-2 px-2 text-left font-semibold uppercase tracking-wide ${fundo ? '' : ''}`} style={{ width: '44%' }}>Descrição</th>
                    <th className="py-2 px-2 text-center font-semibold uppercase tracking-wide" style={{ width: '14%' }}>Qtd</th>
                    <th className="py-2 px-2 text-center font-semibold uppercase tracking-wide" style={{ width: '10%' }}>Un.</th>
                    <th className="py-2 px-2 text-right font-semibold uppercase tracking-wide" style={{ width: '16%' }}>Unit. (R$)</th>
                    <th className="py-2 px-2 text-right font-semibold uppercase tracking-wide" style={{ width: '16%' }}>Total (R$)</th>
                </tr>
            </thead>
            <tbody>
                {detalhes.map((d, i) => (
                    <tr key={`det-${i}`} style={{ borderBottom: bordaTabela }}>
                        <td className="py-1.5 px-2">{d.rotulo}</td>
                        <td className="py-1.5 px-2 text-center">—</td>
                        <td className="py-1.5 px-2 text-center">—</td>
                        <td className="py-1.5 px-2 text-right">—</td>
                        <td className="py-1.5 px-2 text-right">{moeda(d.valor)}</td>
                    </tr>
                ))}
                {linhas.map((l, i) => (
                    <tr key={`ln-${i}`} style={{ borderBottom: bordaTabela }}>
                        <td className="py-1.5 px-2">
                            {l.nome}
                            {l.tipo && <span className="ml-1 text-[10px] opacity-50">({l.tipo})</span>}
                        </td>
                        <td className="py-1.5 px-2 text-center">{numero(l.quantidade, 2)}</td>
                        <td className="py-1.5 px-2 text-center">{l.unidade || 'un'}</td>
                        <td className="py-1.5 px-2 text-right">{moeda(l.preco_unitario)}</td>
                        <td className="py-1.5 px-2 text-right">{moeda(l.total ?? Number(l.quantidade || 0) * Number(l.preco_unitario || 0))}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
};

const BlocoTotais = ({ orcamento, estilo }) => {
    const { cor, totaisFundo } = estilo;
    return (
        <div className="ml-auto mt-4 w-full max-w-[300px] text-[11.5px]">
            <div className="flex justify-between border-b border-black/10 py-1.5 px-2">
                <span>Subtotal</span><span>{moeda(orcamento.subtotal)}</span>
            </div>
            {orcamento.desconto > 0 && (
                <div className="flex justify-between border-b border-black/10 py-1.5 px-2">
                    <span>Desconto</span><span className="text-emerald-700">- {moeda(orcamento.desconto)}</span>
                </div>
            )}
            {orcamento.imposto > 0 && (
                <div className="flex justify-between border-b border-black/10 py-1.5 px-2">
                    <span>Impostos</span><span>{moeda(orcamento.imposto)}</span>
                </div>
            )}
            {totaisFundo ? (
                <div className="mt-2 flex items-baseline justify-between rounded px-3 py-2.5 text-white" style={{ background: cor }}>
                    <span className="text-[10px] uppercase tracking-wide">Total da OS</span>
                    <span className="text-[15px] font-bold">{moeda(orcamento.total)}</span>
                </div>
            ) : (
                <div className="mt-2 flex items-baseline justify-between border-t-2 py-2 px-2" style={{ borderColor: cor }}>
                    <span className="font-semibold">Total da OS</span>
                    <span className="text-[15px] font-bold" style={{ color: cor }}>{moeda(orcamento.total)}</span>
                </div>
            )}
        </div>
    );
};

const SecaoTexto = ({ titulo, texto, corTitulo }) => {
    if (!texto) return null;
    return (
        <div className="mt-4">
            <p className="mb-1 text-[9.5px] font-semibold uppercase tracking-widest" style={{ color: corTitulo || '#999' }}>{titulo}</p>
            <p className="text-[11px] whitespace-pre-line leading-snug">{texto}</p>
        </div>
    );
};

const AssinaturaBloco = ({ orcamento }) => {
    if (!orcamento.assinatura) return null;
    return (
        <div className="mt-6 border-t border-black/10 pt-4 text-[10.5px]">
            <p className="font-semibold">Assinatura eletrônica: {orcamento.assinatura}</p>
            <p className="text-black/60">Registrada em {dataBR(orcamento.updated)} · situação: {orcamento.status}</p>
        </div>
    );
};

/* ─── MODELO MODERNO ─── */

const ModeloModerno = ({ orcamento, empresa, cliente, cor, cor2, qr }) => {
    const estiloTabela = { cor, bordaTabela: '1px solid rgba(0,0,0,0.07)', fundo: true, textoCabecalho: '#fff' };

    return (
        <div className="bg-white text-black font-sans text-[12px] leading-relaxed">
            {/* Cabeçalho gradiente */}
            <div className="mb-6 flex items-start justify-between gap-6 rounded-xl p-5 text-white" style={{ background: `linear-gradient(120deg, ${cor}, ${cor2})` }}>
                <div className="flex-1">
                    {empresa.logo_url && (
                        <img src={empresa.logo_url} alt={empresa.nome} className="mb-3 max-h-12 max-w-[160px] bg-white/95 object-contain p-1 rounded" />
                    )}
                    <p className="text-base font-bold">{empresa.nome}</p>
                    {empresa.cnpj && <p className="text-[10.5px] opacity-90">CNPJ: {empresa.cnpj}</p>}
                    {empresa.endereco && <p className="text-[10.5px] opacity-90">{empresa.endereco}{empresa.cidade ? ` — ${empresa.cidade}` : ''}{empresa.estado ? `/${empresa.estado}` : ''}</p>}
                    <p className="text-[10.5px] opacity-90">{[empresa.telefone, empresa.whatsapp, empresa.email, empresa.site].filter(Boolean).join(' · ')}</p>
                </div>
                <div className="text-right shrink-0">
                    <p className="text-[9.5px] uppercase tracking-widest opacity-75 mb-1">{nomeDocOS(orcamento)}</p>
                    <p className="text-2xl font-bold">{orcamento.numero}</p>
                    <p className="text-[10.5px] opacity-90">Emitido: {dataBR(orcamento.created)}</p>
                    <p className="text-[10.5px] opacity-90">Válido até: {validade(orcamento.created)}</p>
                </div>
            </div>

            {/* Dados: cliente + serviço */}
            <div className="mb-5 grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-black/10 p-4">
                    <p className="mb-2 text-[9.5px] font-semibold uppercase tracking-widest" style={{ color: cor }}>Dados do cliente</p>
                    <p className="font-semibold">{cliente?.nome || '—'}</p>
                    {cliente?.documento && <p className="text-[11px]">CPF/CNPJ: {cliente.documento}</p>}
                    {cliente?.endereco && <p className="text-[11px]">{cliente.endereco}</p>}
                    {(cliente?.cidade || cliente?.estado) && <p className="text-[11px]">{[cliente.cidade, cliente.estado].filter(Boolean).join(' / ')}</p>}
                    {(cliente?.telefone || cliente?.whatsapp) && <p className="text-[11px]">{[cliente.telefone, cliente.whatsapp].filter(Boolean).join(' · ')}</p>}
                    {cliente?.email && <p className="text-[11px]">{cliente.email}</p>}
                </div>
                <div className="rounded-lg border border-black/10 p-4">
                    <p className="mb-2 text-[9.5px] font-semibold uppercase tracking-widest" style={{ color: cor }}>Dados do serviço / poço</p>
                    {orcamento.tipo_poco && <p className="text-[11px]">Tipo: {orcamento.tipo_poco}</p>}
                    {orcamento.tipo_solo && tipoDaOS(orcamento) !== 'assistencia' && <p className="text-[11px]">Solo: {orcamento.tipo_solo}</p>}
                    {orcamento.profundidade > 0 && <p className="text-[11px]">Profundidade prevista: {numero(orcamento.profundidade)} m</p>}
                    {orcamento.distancia > 0 && <p className="text-[11px]">Deslocamento: {numero(orcamento.distancia)} km</p>}
                    {(orcamento.cidade || orcamento.estado) && <p className="text-[11px]">Local: {[orcamento.cidade, orcamento.estado].filter(Boolean).join(' / ')}</p>}
                    {empresa.pix && <p className="text-[11px]">Pix: {empresa.pix}</p>}
                </div>
            </div>

            {/* Itens */}
            <p className="mb-2 text-[9.5px] font-semibold uppercase tracking-widest" style={{ color: cor }}>Itens e serviços</p>
            <LinhasTabela orcamento={orcamento} estilo={estiloTabela} />
            <BlocoTotais orcamento={orcamento} estilo={{ cor, totaisFundo: true }} />

            {/* Condições, garantia, observações */}
            <div className="mt-6 grid gap-3 sm:grid-cols-2 text-[11px]">
                {orcamento.observacoes && (
                    <SecaoTexto titulo="Observações" texto={orcamento.observacoes} corTitulo={cor} />
                )}
                {empresa?.garantias && (
                    <SecaoTexto titulo="Garantias" texto={empresa.garantias} corTitulo={cor} />
                )}
                {empresa?.termos && (
                    <SecaoTexto titulo="Termos e condições" texto={empresa.termos} corTitulo={cor} />
                )}
                {empresa?.dados_bancarios && (
                    <SecaoTexto titulo="Dados para pagamento" texto={empresa.dados_bancarios} corTitulo={cor} />
                )}
            </div>

            {/* Rodapé */}
            <div className="mt-6 flex items-end justify-between gap-4 border-t border-black/10 pt-5">
                <p className="text-[10px] max-w-[65%]" style={{ color: cor }}>{empresa?.rodape_pdf}</p>
                {qr && (
                    <div className="text-center shrink-0">
                        <img src={qr} alt="QR Code aprovação" className="h-24 w-24 border border-black/10 rounded" />
                        <p className="mt-1 text-[9px] uppercase tracking-wide">Aprove pelo celular</p>
                    </div>
                )}
            </div>

            <AssinaturaBloco orcamento={orcamento} />

            {/* Número de página (print only) */}
            <div className="hidden print:block text-center text-[9px] text-black/40 mt-4">
                {empresa.nome} · {nomeDocOS(orcamento)} {orcamento.numero}
            </div>
        </div>
    );
};

/* ─── MODELO CLÁSSICO ─── */

const ModeloClassico = ({ orcamento, empresa, cliente, cor, qr }) => {
    const estiloTabela = {
        cor,
        bordaTabela: '1px solid #ccc',
        fundo: false,
    };

    return (
        <div className="bg-white text-black font-serif text-[12px] leading-relaxed">
            {/* Cabeçalho formal */}
            <div className="mb-6 border-b-[3px] border-double pb-5 text-center" style={{ borderColor: cor }}>
                {empresa.logo_url && (
                    <img src={empresa.logo_url} alt={empresa.nome} className="mx-auto mb-3 max-h-16 max-w-[200px] object-contain" />
                )}
                <p className="text-xl font-bold uppercase tracking-[0.12em]" style={{ color: cor }}>{empresa.nome}</p>
                {empresa.cnpj && <p className="text-[10.5px]">CNPJ: {empresa.cnpj}</p>}
                {empresa.endereco && <p className="text-[10.5px]">{empresa.endereco}{empresa.cidade ? `, ${empresa.cidade}` : ''}{empresa.estado ? `/${empresa.estado}` : ''}</p>}
                <p className="text-[10.5px]">{[empresa.telefone, empresa.email, empresa.site].filter(Boolean).join(' · ')}</p>
            </div>

            {/* Título do documento */}
            <div className="mb-6 text-center">
                <p className="text-[13px] font-bold uppercase tracking-wider">{nomeDocOS(orcamento)}</p>
                <p className="mt-1 text-[11px]">Nº <strong>{orcamento.numero}</strong> &nbsp;·&nbsp; Emitido em: <strong>{dataBR(orcamento.created)}</strong> &nbsp;·&nbsp; Válido até: <strong>{validade(orcamento.created)}</strong></p>
            </div>

            {/* Dados: cliente + serviço */}
            <div className="mb-5 grid gap-0 border border-black/20" style={{ gridTemplateColumns: '1fr 1fr' }}>
                <div className="border-r border-black/20 p-4">
                    <p className="mb-2 text-[9.5px] font-bold uppercase tracking-widest border-b border-black/15 pb-1">Dados do contratante</p>
                    <p className="font-semibold">{cliente?.nome || '—'}</p>
                    {cliente?.documento && <p>CPF/CNPJ: {cliente.documento}</p>}
                    {cliente?.endereco && <p>{cliente.endereco}</p>}
                    {(cliente?.cidade || cliente?.estado) && <p>{[cliente.cidade, cliente.estado].filter(Boolean).join(' / ')}</p>}
                    {(cliente?.telefone || cliente?.whatsapp) && <p>{[cliente.telefone, cliente.whatsapp].filter(Boolean).join(' · ')}</p>}
                    {cliente?.email && <p>{cliente.email}</p>}
                </div>
                <div className="p-4">
                    <p className="mb-2 text-[9.5px] font-bold uppercase tracking-widest border-b border-black/15 pb-1">Dados do serviço</p>
                    {orcamento.tipo_poco && <p>Tipo de poço: {orcamento.tipo_poco}</p>}
                    {orcamento.tipo_solo && tipoDaOS(orcamento) !== 'assistencia' && <p>Tipo de solo: {orcamento.tipo_solo}</p>}
                    {orcamento.profundidade > 0 && <p>Profundidade prevista: {numero(orcamento.profundidade)} m</p>}
                    {orcamento.distancia > 0 && <p>Distância: {numero(orcamento.distancia)} km</p>}
                    {(orcamento.cidade || orcamento.estado) && <p>Local: {[orcamento.cidade, orcamento.estado].filter(Boolean).join(' / ')}</p>}
                </div>
            </div>

            {/* Tabela de itens */}
            <p className="mb-1 text-[9.5px] font-bold uppercase tracking-widest">Discriminação dos serviços e materiais</p>
            <div className="border border-black/20">
                <LinhasTabela orcamento={orcamento} estilo={estiloTabela} />
            </div>
            <BlocoTotais orcamento={orcamento} estilo={{ cor, totaisFundo: false }} />

            {/* Condições, garantias, obs */}
            <div className="mt-6 border border-black/15 p-4 text-[11px]">
                <p className="mb-3 text-[9.5px] font-bold uppercase tracking-widest border-b border-black/15 pb-1">Condições gerais</p>
                {orcamento.observacoes && <SecaoTexto titulo="Observações" texto={orcamento.observacoes} corTitulo="#555" />}
                {empresa?.garantias && <SecaoTexto titulo="Garantias" texto={empresa.garantias} corTitulo="#555" />}
                {empresa?.termos && <SecaoTexto titulo="Termos e condições" texto={empresa.termos} corTitulo="#555" />}
                {empresa?.dados_bancarios && <SecaoTexto titulo="Dados para pagamento" texto={empresa.dados_bancarios} corTitulo="#555" />}
            </div>

            {/* Espaço para assinatura */}
            <div className="mt-8 grid grid-cols-2 gap-12 text-[11px]">
                <div>
                    <div className="border-t border-black/40 pt-2 mt-6">
                        <p>Assinatura do contratante</p>
                        <p className="text-black/50">{cliente?.nome}</p>
                    </div>
                </div>
                <div>
                    <div className="border-t border-black/40 pt-2 mt-6">
                        <p>Assinatura da empresa</p>
                        <p className="text-black/50">{empresa.nome}</p>
                    </div>
                </div>
            </div>

            {/* Rodapé */}
            <div className="mt-6 flex items-end justify-between gap-4 border-t border-double border-black/30 pt-4" style={{ borderColor: cor }}>
                <p className="text-[10px] max-w-[65%] text-black/60">{empresa?.rodape_pdf}</p>
                {qr && (
                    <div className="text-center shrink-0">
                        <img src={qr} alt="QR Code aprovação" className="h-24 w-24 border border-black/15" />
                        <p className="mt-1 text-[9px] uppercase tracking-wide">Aprovação online</p>
                    </div>
                )}
            </div>

            <AssinaturaBloco orcamento={orcamento} />
        </div>
    );
};

/* ─── MODELO MINIMALISTA ─── */

const ModeloMinimalista = ({ orcamento, empresa, cliente, qr }) => {
    const estiloTabela = {
        cor: '#111',
        bordaTabela: '1px solid #e5e5e5',
        fundo: false,
    };

    return (
        <div className="bg-white text-black font-sans text-[12px] leading-relaxed">
            {/* Cabeçalho limpo */}
            <div className="mb-8 flex items-start justify-between gap-4 pb-5 border-b border-black/12">
                <div className="flex items-start gap-4">
                    {empresa.logo_url && (
                        <img src={empresa.logo_url} alt={empresa.nome} className="max-h-10 max-w-[120px] object-contain" />
                    )}
                    <div>
                        <p className="font-semibold">{empresa.nome}</p>
                        {empresa.cnpj && <p className="text-[10.5px] text-black/50">CNPJ: {empresa.cnpj}</p>}
                        <p className="text-[10.5px] text-black/50">{[empresa.telefone, empresa.email].filter(Boolean).join(' · ')}</p>
                    </div>
                </div>
                <div className="text-right shrink-0">
                    <p className="text-[10px] uppercase tracking-widest text-black/40 mb-0.5">{nomeDocOS(orcamento)}</p>
                    <p className="text-lg font-bold">{orcamento.numero}</p>
                    <p className="text-[10.5px] text-black/50">{dataBR(orcamento.created)}</p>
                    <p className="text-[10.5px] text-black/50">Válido: {validade(orcamento.created)}</p>
                </div>
            </div>

            {/* Cliente + serviço inline */}
            <div className="mb-6 grid gap-5 sm:grid-cols-2 text-[11.5px]">
                <div>
                    <p className="mb-1.5 text-[9.5px] uppercase tracking-widest text-black/40">Para</p>
                    <p className="font-semibold">{cliente?.nome || '—'}</p>
                    {cliente?.documento && <p className="text-black/60">CPF/CNPJ: {cliente.documento}</p>}
                    {cliente?.endereco && <p className="text-black/60">{cliente.endereco}</p>}
                    {(cliente?.cidade || cliente?.estado) && <p className="text-black/60">{[cliente.cidade, cliente.estado].filter(Boolean).join(' / ')}</p>}
                    {(cliente?.telefone || cliente?.email) && <p className="text-black/60">{[cliente.telefone, cliente.email].filter(Boolean).join(' · ')}</p>}
                </div>
                <div>
                    <p className="mb-1.5 text-[9.5px] uppercase tracking-widest text-black/40">Serviço</p>
                    {orcamento.tipo_poco && <p className="text-black/70">Tipo: {orcamento.tipo_poco}</p>}
                    {orcamento.tipo_solo && tipoDaOS(orcamento) !== 'assistencia' && <p className="text-black/70">Solo: {orcamento.tipo_solo}</p>}
                    {orcamento.profundidade > 0 && <p className="text-black/70">Profundidade: {numero(orcamento.profundidade)} m</p>}
                    {orcamento.distancia > 0 && <p className="text-black/70">Distância: {numero(orcamento.distancia)} km</p>}
                    {(orcamento.cidade || orcamento.estado) && <p className="text-black/70">Local: {[orcamento.cidade, orcamento.estado].filter(Boolean).join(' / ')}</p>}
                </div>
            </div>

            {/* Tabela limpa */}
            <div className="border-y border-black/12">
                <LinhasTabela orcamento={orcamento} estilo={estiloTabela} />
            </div>

            <BlocoTotais orcamento={orcamento} estilo={{ cor: '#111', totaisFundo: false }} />

            {/* Condições */}
            {(orcamento.observacoes || empresa?.garantias || empresa?.termos || empresa?.dados_bancarios) && (
                <div className="mt-6 pt-4 border-t border-black/10 text-[11px] space-y-3">
                    {orcamento.observacoes && <SecaoTexto titulo="Observações" texto={orcamento.observacoes} corTitulo="#999" />}
                    {empresa?.garantias && <SecaoTexto titulo="Garantias" texto={empresa.garantias} corTitulo="#999" />}
                    {empresa?.termos && <SecaoTexto titulo="Termos" texto={empresa.termos} corTitulo="#999" />}
                    {empresa?.dados_bancarios && <SecaoTexto titulo="Pagamento" texto={empresa.dados_bancarios} corTitulo="#999" />}
                </div>
            )}

            {/* Rodapé minimalista */}
            <div className="mt-8 flex items-end justify-between gap-4 border-t border-black/10 pt-4">
                <p className="text-[10px] text-black/40 max-w-[65%]">{empresa?.rodape_pdf}</p>
                {qr && (
                    <div className="text-center shrink-0">
                        <img src={qr} alt="QR Code" className="h-20 w-20" />
                        <p className="mt-1 text-[9px] tracking-wide text-black/40">Aprovar</p>
                    </div>
                )}
            </div>

            <AssinaturaBloco orcamento={orcamento} />
        </div>
    );
};

/* ─── componente exportado ─── */

const DocumentoOrcamento = ({ orcamento, modelo = 'moderno', qr }) => {
    const snap = orcamento.snapshot || {};
    const empresa = snap.empresa || {};
    const cliente = snap.cliente || orcamento.expand?.cliente || null;
    const cor = empresa.cor_primaria || '#0E7490';
    const cor2 = empresa.cor_secundaria || '#F59E0B';

    const conteudo = (() => {
        if (modelo === 'classico') {
            return <ModeloClassico orcamento={orcamento} empresa={empresa} cliente={cliente} cor={cor} qr={qr} />;
        }
        if (modelo === 'tecnico_profissional') {
            return <PdfTecnicoProfissional orcamento={orcamento} qr={qr} />;
        }
        if (modelo === 'minimalista') {
            return <ModeloMinimalista orcamento={orcamento} empresa={empresa} cliente={cliente} qr={qr} />;
        }
        return <ModeloModerno orcamento={orcamento} empresa={empresa} cliente={cliente} cor={cor} cor2={cor2} qr={qr} />;
    })();

    return (
        <div className="print-area mx-auto w-full max-w-[820px] bg-white p-7 text-black shadow-sm sm:p-10">
            {conteudo}
            {tipoDaOS(orcamento) === 'assistencia' && orcamento.assistencia && Object.values(orcamento.assistencia).some(Boolean) && (
                <section className="mt-8 break-inside-avoid rounded border border-black/10 p-4 text-[11.5px]">
                    <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide" style={{ color: cor }}>Atendimento de assistência</h3>
                    <div className="grid grid-cols-2 gap-x-6 gap-y-2">
                        {orcamento.assistencia.data && <p><span className="text-black/50">Data: </span>{dataBR(orcamento.assistencia.data + 'T12:00:00')}</p>}
                        {orcamento.assistencia.tecnico && <p><span className="text-black/50">Técnico: </span>{orcamento.assistencia.tecnico}</p>}
                        {orcamento.assistencia.equipamento && <p className="col-span-2"><span className="text-black/50">Equipamento: </span>{orcamento.assistencia.equipamento}</p>}
                        {orcamento.assistencia.situacao && <p><span className="text-black/50">Situação: </span>{orcamento.assistencia.situacao}</p>}
                    </div>
                    {orcamento.assistencia.problema && <div className="mt-3"><p className="text-black/50">Problema relatado</p><p className="whitespace-pre-wrap">{orcamento.assistencia.problema}</p></div>}
                    {orcamento.assistencia.servico && <div className="mt-3"><p className="text-black/50">Serviço executado</p><p className="whitespace-pre-wrap">{orcamento.assistencia.servico}</p></div>}
                </section>
            )}
            {orcamento.assinatura_cliente?.data && (
                <section className="mt-8 break-inside-avoid text-[11px]">
                    <div className="mx-auto w-72 text-center">
                        <img src={orcamento.assinatura_cliente.data} alt="Assinatura do cliente" className="mx-auto h-24 w-full object-contain" />
                        <div className="border-t border-black/60 pt-1">
                            <p className="font-semibold">{orcamento.assinatura_cliente.nome || cliente?.nome || 'Cliente'}</p>
                            <p className="text-black/60">Assinatura do cliente{orcamento.assinatura_cliente.quando ? ` · ${dataBR(orcamento.assinatura_cliente.quando)}` : ''}</p>
                        </div>
                    </div>
                </section>
            )}
            {Array.isArray(orcamento.fotos) && orcamento.fotos.length > 0 && (
                <section className="mt-8 break-inside-avoid">
                    <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide" style={{ color: cor }}>Registro fotográfico</h3>
                    <div className="grid grid-cols-2 gap-3">
                        {orcamento.fotos.map((f) => (
                            <figure key={f.id} className="break-inside-avoid">
                                <img src={f.data} alt={f.legenda || 'Foto do poço'} className="aspect-[4/3] w-full rounded border border-black/10 object-cover" />
                                {f.legenda && <figcaption className="mt-1 text-[11px] text-black/70">{f.legenda}</figcaption>}
                            </figure>
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
};

export default DocumentoOrcamento;
