import { TIPOS_OS, tipoDaOS } from '@/lib/tiposOS';
import React, { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Copy, Download, Eye, Mail, MessageCircle, Pencil, Printer, Send } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import { useAuth } from '@/contexts/AuthContext';
import AppShell from '@/components/AppShell';
import { Botao, Cartao, Erro, Esqueleto, Etiqueta, Modal, Selecao, TituloPagina } from '@/components/painel/Ui';
import DocumentoOrcamento from '@/components/painel/DocumentoOrcamento';
import { SemPermissao } from '@/components/painel/Ui';
import { STATUS, dataHoraBR, gerarToken, moeda, notificar, registrarLog } from '@/lib/orcamentos';
import { formatarWhatsapp } from '@/lib/permissoes';

const ModalWhatsapp = ({ orcamento, empresa, onFechar, onRegistrar }) => {
    const snap = orcamento?.snapshot || {};
    const clienteSnap = snap.cliente || {};
    const nomeCliente = clienteSnap.nome || orcamento.expand?.cliente?.nome || 'Cliente';
    const nomeEmpresa = snap.empresa?.nome || empresa?.nome || 'AquaGest';

    const whatsappCadastrado = clienteSnap.whatsapp || '';
    const [numero, setNumero] = useState(formatarWhatsapp(whatsappCadastrado));
    const [copiado, setCopiado] = useState(false);
    const [abrindo, setAbrindo] = useState(false);

    const mensagem = `Olá, ${nomeCliente}. Segue o orçamento ${orcamento.numero} preparado pela ${nomeEmpresa}.

Valor total: ${moeda(orcamento.total)}

Envio em seguida o PDF com todos os detalhes.

Em caso de dúvidas, estamos à disposição.`;

    const numeroFormatado = formatarWhatsapp(numero);
    const numeroValido = numeroFormatado.length >= 12;

    const abrirWhatsapp = () => {
        if (!numeroValido) return;
        setAbrindo(true);
        const url = `https://wa.me/${numeroFormatado}?text=${encodeURIComponent(mensagem)}`;
        window.open(url, '_blank', 'noopener,noreferrer');
        onRegistrar(numeroFormatado);
        setTimeout(() => setAbrindo(false), 1500);
    };

    const copiar = async () => {
        try {
            await navigator.clipboard.writeText(mensagem);
            setCopiado(true);
            setTimeout(() => setCopiado(false), 2500);
        } catch (_) {}
    };

    return (
        <div className="space-y-5">
            {/* Info do envio */}
            <div className="grid gap-3 sm:grid-cols-2">
                <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Cliente</p>
                    <p className="mt-1 text-sm font-medium">{nomeCliente}</p>
                </div>
                <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Orçamento</p>
                    <p className="mt-1 text-sm font-medium">{orcamento.numero}</p>
                </div>
                <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Valor total</p>
                    <p className="font-num mt-1 text-sm font-medium">{moeda(orcamento.total)}</p>
                </div>
            </div>

            {/* Número do WhatsApp */}
            <div>
                <label className="mb-2 block text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Número do WhatsApp
                </label>
                <input
                    type="tel"
                    className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25"
                    value={numero}
                    onChange={(e) => setNumero(e.target.value)}
                    placeholder="Ex: 5517999999999 ou (17) 99999-9999"
                />
                {numero && !numeroValido && (
                    <p className="mt-1 text-xs text-destructive">Número inválido. Use o formato internacional (55 + DDD + número).</p>
                )}
                {!whatsappCadastrado && (
                    <p className="mt-1 text-xs text-amber-700">Este cliente não possui um número de WhatsApp cadastrado. Digite o número acima.</p>
                )}
                {numeroValido && (
                    <p className="mt-1 text-xs text-emerald-700">Número: {numeroFormatado}</p>
                )}
            </div>

            {/* Prévia da mensagem */}
            <div>
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Prévia da mensagem</p>
                <div className="max-h-44 overflow-y-auto rounded-lg bg-muted p-3 text-xs text-muted-foreground whitespace-pre-wrap">
                    {mensagem}
                </div>
            </div>

            {/* Ações */}
            <div className="grid gap-2 sm:grid-cols-3">
                <Botao
                    onClick={abrirWhatsapp}
                    disabled={!numeroValido || abrindo}
                    className="gap-2"
                >
                    <MessageCircle className="h-4 w-4" />
                    {abrindo ? 'Abrindo...' : 'Abrir WhatsApp'}
                </Botao>
                <Botao variante="secundario" onClick={copiar}>
                    <Copy className="h-4 w-4" />
                    {copiado ? 'Copiado!' : 'Copiar mensagem'}
                </Botao>
                <Botao variante="secundario" onClick={() => window.print()}>
                    <Download className="h-4 w-4" /> Baixar PDF
                </Botao>
            </div>
            <p className="text-xs text-muted-foreground">
                O WhatsApp será aberto com a mensagem. Use "Baixar PDF" para salvar o orçamento e depois anexe o arquivo na conversa. (Abrir o WhatsApp precisa de internet.)
            </p>
            <div className="flex justify-end">
                <Botao variante="fantasma" onClick={onFechar}>Cancelar</Botao>
            </div>
        </div>
    );
};

const OrcamentoDetalhePage = () => {
    const { id } = useParams();
    const { empresa, temPermissao } = useAuth();
    const [orcamento, setOrcamento] = useState(null);
    const [modelo, setModelo] = useState('moderno');
    const [erro, setErro] = useState('');
    const [copiado, setCopiado] = useState(false);
    const [modalWpp, setModalWpp] = useState(false);
    const [modalEmail, setModalEmail] = useState(false);
    const [emailForm, setEmailForm] = useState({ destinatario: '', assunto: '', mensagem: '' });
    const [enviandoEmail, setEnviandoEmail] = useState(false);
    const [emailEnviado, setEmailEnviado] = useState(false);
    const [erroEmail, setErroEmail] = useState('');

    const podeGerarPdf = temPermissao('orcamentos.gerar_pdf') && temPermissao('orcamentos.valores');
    const podeEnviar = temPermissao('orcamentos.enviar');
    const podeAlterarStatus = temPermissao('orcamentos.status');
    const podeVerValores = temPermissao('orcamentos.valores');
    const podeVisualizar = temPermissao('orcamentos.visualizar');
    const podeEditar = temPermissao('orcamentos.editar');
    const podeAprovar = temPermissao('orcamentos.aprovar');

    const abrirModalEmail = () => {
        const snap = orcamento?.snapshot || {};
        const clienteEmail = snap.cliente?.email || orcamento?.expand?.cliente?.email || '';
        const nomeEmpresa = snap.empresa?.nome || empresa?.nome || 'AquaGest';
        const nomeCliente = snap.cliente?.nome || orcamento?.expand?.cliente?.nome || 'Cliente';
        setEmailForm({
            destinatario: clienteEmail,
            assunto: `${TIPOS_OS[tipoDaOS(orcamento)].sigla} ${orcamento.numero} — ${nomeEmpresa}`,
            mensagem: `Prezado(a) ${nomeCliente},\n\nSegue em anexo o orçamento ${orcamento.numero} elaborado pela ${nomeEmpresa}.\n\nO PDF com todos os detalhes segue anexo.\n\nEm caso de dúvidas, estamos à disposição.\n\nAtenciosamente,\n${nomeEmpresa}`,
        });
        setEmailEnviado(false);
        setErroEmail('');
        setModalEmail(true);
    };

    const enviarEmail = async (e) => {
        e.preventDefault();
        setErroEmail('');
        if (!emailForm.destinatario.trim()) { setErroEmail('Informe o e-mail do destinatário.'); return; }
        if (!emailForm.assunto.trim()) { setErroEmail('Informe o assunto.'); return; }
        setEnviandoEmail(true);
        try {
            const url = `mailto:${encodeURIComponent(emailForm.destinatario.trim())}?subject=${encodeURIComponent(emailForm.assunto.trim())}&body=${encodeURIComponent(emailForm.mensagem.trim())}`;
            window.location.href = url;
            setEmailEnviado(true);
            await registrarLog(empresa?.id, 'orcamento_email', `${orcamento.numero} → ${emailForm.destinatario}`);
            if (orcamento.status === 'rascunho') {
                const atualizado = await pb.collection('orcamentos').update(orcamento.id, { status: 'enviado' });
                setOrcamento((prev) => ({ ...prev, status: atualizado.status }));
            }
        } catch (_) {
            setErroEmail('Não foi possível abrir o aplicativo de e-mail.');
        } finally {
            setEnviandoEmail(false);
        }
    };


    useEffect(() => {
        let ativo = true;
        (async () => {
            try {
                const o = await pb.collection('orcamentos').getOne(id, { expand: 'cliente' });
                if (!ativo) return;
                let registro = o;
                if (!o.token) {
                    registro = await pb.collection('orcamentos').update(id, { token: gerarToken() });
                }
                setOrcamento(registro);
                setModelo(registro.modelo_pdf || empresa?.modelo_pdf || 'moderno');
            } catch (_) {
                if (ativo) setErro('Orçamento não encontrado.');
            }
        })();
        return () => { ativo = false; };
    }, [id, empresa?.modelo_pdf]);


    const alterarStatus = async (status) => {
        if (!podeAlterarStatus && !(podeAprovar && status === 'aprovado')) { setErro('Você não possui permissão para alterar o status.'); return; }
        if (status === 'aprovado' && !podeAprovar) { setErro('Você não possui permissão para aprovar OS.'); return; }
        try {
            const atualizado = await pb.collection('orcamentos').update(orcamento.id, { status });
            setOrcamento({ ...atualizado, expand: orcamento.expand });
            await registrarLog(empresa?.id, 'orcamento_status', `${orcamento.numero} → ${status}`);
            if (status === 'enviado') {
                await notificar(empresa?.id, 'novo_orcamento', `Orçamento ${orcamento.numero} enviado`, 'Aguardando resposta do cliente.');
            }
        } catch (_) {
            setErro('Não foi possível alterar a situação.');
        }
    };

    const resumoTexto = () => {
        const nomeCli = orcamento.snapshot?.cliente?.nome || orcamento.expand?.cliente?.nome || 'Cliente';
        const nomeEmp = orcamento.snapshot?.empresa?.nome || empresa?.nome || '';
        return `${TIPOS_OS[tipoDaOS(orcamento)].sigla} ${orcamento.numero}${nomeEmp ? ` · ${nomeEmp}` : ''}\nCliente: ${nomeCli}\nValor total: ${moeda(orcamento.total)}`;
    };

    const compartilhar = async () => {
        const texto = resumoTexto();
        try {
            if (navigator.share) {
                await navigator.share({ title: `${TIPOS_OS[tipoDaOS(orcamento)].sigla} ${orcamento.numero}`, text: texto });
                return;
            }
            await navigator.clipboard.writeText(texto);
            setCopiado(true);
            setTimeout(() => setCopiado(false), 2500);
        } catch (_) {
            /* usuário cancelou */
        }
    };

    const registrarEnvioWpp = async (numero) => {
        await registrarLog(empresa?.id, 'orcamento_whatsapp', `${orcamento.numero} → ${numero} (WhatsApp aberto)`);
        // Atualizar status para enviado automaticamente
        if (orcamento.status === 'rascunho') {
            try {
                const atualizado = await pb.collection('orcamentos').update(orcamento.id, { status: 'enviado' });
                setOrcamento((prev) => ({ ...prev, status: atualizado.status }));
            } catch (_) {}
        }
    };

    if (erro && !orcamento) {
        return (
            <AppShell>
                <Erro mensagem={erro} />
                <Link to="/painel/orcamentos" className="text-sm text-primary">Voltar para orçamentos</Link>
            </AppShell>
        );
    }

    if (!podeVisualizar) return (<AppShell><TituloPagina titulo="Ordem de serviço" /><SemPermissao /></AppShell>);

    if (!orcamento) {
        return (
            <AppShell>
                <TituloPagina titulo="Carregando orçamento" />
                <Esqueleto linhas={10} />
            </AppShell>
        );
    }

    return (
        <AppShell>
            <Helmet>
                <title>{`${TIPOS_OS[tipoDaOS(orcamento)].sigla} ${orcamento.numero}`} | AquaGest</title>
                <meta name="description" content="Visualize, imprima em PDF e compartilhe o orçamento com QR Code e portal de aprovação." />
            </Helmet>

            <TituloPagina
                titulo={`${TIPOS_OS[tipoDaOS(orcamento)].sigla} ${orcamento.numero}`}
                descricao={`${orcamento.snapshot?.cliente?.nome || orcamento.expand?.cliente?.nome || 'Cliente'} · ${podeVerValores ? moeda(orcamento.total) : '***'} · atualizado em ${dataHoraBR(orcamento.updated)}`}
                acoes={
                    <>
                        <Link to="/painel/orcamentos" className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium sm:min-h-[40px]">
                            <ArrowLeft className="h-4 w-4" /> Voltar
                        </Link>
                        {podeEditar && <Link to={`/painel/orcamentos/${orcamento.id}/editar`} className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium sm:min-h-[40px]">
                            <Pencil className="h-4 w-4" /> Editar
                        </Link>}
                        {podeGerarPdf && <Botao onClick={() => window.print()}><Printer className="h-4 w-4" /> Gerar PDF</Botao>}
                        {podeEnviar && (
                            <>
                                <Botao variante="secundario" onClick={abrirModalEmail}>
                                    <Mail className="h-4 w-4" /> Enviar por e-mail
                                </Botao>
                                <Botao variante="destaque" onClick={() => setModalWpp(true)}>
                                    <MessageCircle className="h-4 w-4" /> Enviar por WhatsApp
                                </Botao>
                            </>
                        )}
                    </>
                }
            />

            <Erro mensagem={erro} />

            <div className="no-print mb-6 grid gap-5 lg:grid-cols-3">
                <Cartao>
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Situação</p>
                    <div className="mt-2"><Etiqueta classe={STATUS[orcamento.status]?.classe}>{STATUS[orcamento.status]?.label}</Etiqueta></div>
                    {(podeAlterarStatus || (podeAprovar && orcamento.status !== 'aprovado')) && (
                        <Selecao className="mt-4" value={orcamento.status} onChange={(e) => alterarStatus(e.target.value)}>
                            {Object.keys(STATUS).filter((k) => (podeAlterarStatus || k === orcamento.status || k === 'aprovado') && (k !== 'aprovado' || podeAprovar || orcamento.status === 'aprovado')).map((k) => <option key={k} value={k}>{STATUS[k].label}</option>)}
                        </Selecao>
                    )}
                    {orcamento.resposta_cliente && (
                        <p className="mt-3 rounded-lg bg-muted p-3 text-xs text-muted-foreground">Resposta do cliente: {orcamento.resposta_cliente}</p>
                    )}
                </Cartao>

                <Cartao>
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground mb-3">
                        <Eye className="inline h-3.5 w-3.5 mr-1 mb-0.5" />
                        Modelo de PDF
                    </p>
                    <div className="grid grid-cols-2 gap-2 mb-3">
                        {[
                            { chave: 'moderno', rotulo: 'Moderno', preview: 'bg-gradient-to-br from-primary to-accent' },
                            { chave: 'classico', rotulo: 'Clássico', preview: 'border-t-4 border-primary bg-white' },
                            { chave: 'minimalista', rotulo: 'Minimal', preview: 'border border-border bg-white' },
                            { chave: 'tecnico_profissional', rotulo: 'Técnico Prof.', preview: 'border-b-4 border-primary bg-secondary' },
                        ].map((m) => (
                            <button
                                key={m.chave}
                                type="button"
                                onClick={() => setModelo(m.chave)}
                                className={`rounded-lg border-2 p-2 text-center transition-all ${modelo === m.chave ? 'border-primary shadow-sm' : 'border-transparent hover:border-border'}`}
                            >
                                <div className={`h-10 rounded mb-1.5 ${m.preview}`} />
                                <p className="text-[11px] font-medium leading-tight">{m.rotulo}</p>
                            </button>
                        ))}
                    </div>
                    {podeEditar && (
                        <Botao variante="secundario" className="w-full text-xs" onClick={() => pb.collection('orcamentos').update(orcamento.id, { modelo_pdf: modelo })}>
                            Usar sempre este modelo nesta OS
                        </Botao>
                    )}
                </Cartao>

                <Cartao>
                    <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        <Send className="h-4 w-4" /> Enviar ao cliente
                    </p>
                    <div className="mt-3 space-y-2">
                        {podeGerarPdf && (
                            <Botao className="w-full" onClick={() => window.print()}>
                                <Printer className="h-4 w-4" /> Gerar / salvar PDF
                            </Botao>
                        )}
                        <Botao variante="secundario" className="w-full" onClick={compartilhar}>
                            <Copy className="h-4 w-4" /> {copiado ? 'Resumo copiado' : 'Compartilhar resumo'}
                        </Botao>
                        {podeEnviar && (
                            <div className="grid grid-cols-2 gap-2">
                                <Botao variante="destaque" className="w-full" onClick={() => setModalWpp(true)}>
                                    <MessageCircle className="h-4 w-4" /> WhatsApp
                                </Botao>
                                <Botao variante="secundario" className="w-full" onClick={abrirModalEmail}>
                                    <Mail className="h-4 w-4" /> E-mail
                                </Botao>
                            </div>
                        )}
                    </div>
                </Cartao>
            </div>

            {podeVerValores ? (
                <DocumentoOrcamento orcamento={orcamento} modelo={modelo} qr="" />
            ) : (
                <Cartao><p className="text-sm text-muted-foreground">O documento com valores não está liberado para o seu acesso. Peça ao administrador.</p></Cartao>
            )}

            <Modal aberto={modalWpp} titulo="Enviar orçamento pelo WhatsApp" onFechar={() => setModalWpp(false)}>
                <ModalWhatsapp
                    orcamento={orcamento}
                    empresa={empresa}
                    onFechar={() => setModalWpp(false)}
                    onRegistrar={registrarEnvioWpp}
                />
            </Modal>

            <Modal aberto={modalEmail} titulo="Enviar orçamento por e-mail" onFechar={() => setModalEmail(false)}>
                {emailEnviado ? (
                    <div className="flex flex-col items-center gap-4 py-4 text-center">
                        <span className="grid h-12 w-12 place-items-center rounded-full bg-emerald-100 text-emerald-700">
                            <CheckCircle2 className="h-6 w-6" />
                        </span>
                        <p className="font-medium">Aplicativo de e-mail aberto!</p>
                        <p className="text-sm text-muted-foreground">Confira a mensagem para <strong>{emailForm.destinatario}</strong>, anexe o PDF do orçamento e toque em enviar.</p>
                        <Botao onClick={() => setModalEmail(false)}>Fechar</Botao>
                    </div>
                ) : (
                    <form onSubmit={enviarEmail} className="space-y-4">
                        {erroEmail && <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{erroEmail}</div>}
                        <div>
                            <label className="mb-1.5 block text-sm font-medium">Destinatário (e-mail)</label>
                            <input
                                type="email"
                                required
                                className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25"
                                value={emailForm.destinatario}
                                onChange={(ev) => setEmailForm((f) => ({ ...f, destinatario: ev.target.value }))}
                                placeholder="cliente@email.com.br"
                            />
                        </div>
                        <div>
                            <label className="mb-1.5 block text-sm font-medium">Assunto</label>
                            <input
                                type="text"
                                required
                                className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25"
                                value={emailForm.assunto}
                                onChange={(ev) => setEmailForm((f) => ({ ...f, assunto: ev.target.value }))}
                            />
                        </div>
                        <div>
                            <label className="mb-1.5 block text-sm font-medium">Mensagem</label>
                            <textarea
                                rows={6}
                                className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25 resize-none"
                                value={emailForm.mensagem}
                                onChange={(ev) => setEmailForm((f) => ({ ...f, mensagem: ev.target.value }))}
                            />
                            <p className="mt-1 text-xs text-muted-foreground">Ao confirmar, o seu aplicativo de e-mail será aberto com esta mensagem. Anexe o PDF antes de enviar.</p>
                        </div>
                        <div className="flex justify-end gap-2">
                            <Botao variante="secundario" type="button" onClick={() => setModalEmail(false)}>Cancelar</Botao>
                            <Botao type="submit" disabled={enviandoEmail}>
                                <Mail className="h-4 w-4" />
                                {enviandoEmail ? 'Abrindo...' : 'Abrir no e-mail'}
                            </Botao>
                        </div>
                    </form>
                )}
            </Modal>
        </AppShell>
    );
};

export default OrcamentoDetalhePage;
