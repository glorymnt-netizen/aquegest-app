import React, { useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { SITUACOES_ATENDIMENTO, TIPOS_OS, tipoDaOS } from '@/lib/tiposOS';
import { TIPOS_POCO, TIPOS_SOLO, opcoesAtivas, primeiraAtiva } from '@/lib/listasOpcoes';
import { ArrowLeft, ArrowRight, Check, Plus, Save, Send, Trash2 } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import { useAuth } from '@/contexts/AuthContext';
import AppShell from '@/components/AppShell';
import { AreaTexto, Botao, Campo, Cartao, Entrada, Erro, Esqueleto, Selecao, TituloPagina } from '@/components/painel/Ui';
import { calcularOrcamento, gerarToken, moeda, notificar, proximoNumero, registrarLog } from '@/lib/orcamentos';
import { formatarWhatsapp } from '@/lib/permissoes';
import CamposTecnicos from '@/components/painel/CamposTecnicos';
import FotosPoco from '@/components/painel/FotosPoco';
import { SemPermissao } from '@/components/painel/Ui';
import AssinaturaCliente from '@/components/painel/AssinaturaCliente';
import LocalizacaoPoco from '@/components/painel/LocalizacaoPoco';
import OrganizadorCategorias, { subtotalCategoria } from '@/components/painel/OrganizadorCategorias';

const UFS = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];

const OrcamentoFormPage = () => {
    const { id } = useParams();
    const { empresa, user, temPermissao } = useAuth();
    const empresaId = empresa?.id || user?.empresa || null;
    const podeModoTecnico = temPermissao('orcamentos.modo_tecnico_avancado');
    const podeVerValores = temPermissao('orcamentos.valores');
    const podeDesconto = temPermissao('orcamentos.descontos');
    const podeEnviarOS = temPermissao('orcamentos.enviar') || temPermissao('orcamentos.status');
    const podeMudarSituacao = temPermissao('orcamentos.status');
    const [params] = useSearchParams();
    const tipoInicial = params.get('tipo') === 'assistencia' ? 'assistencia' : 'perfuracao';
    const [aba, setAba] = useState('orcamento');
    // OS nova: se a opção padrão estiver desativada, começa com a primeira ativa
    useEffect(() => {
        if (id || !empresa) return;
        setForm((f) => ({
            ...f,
            tipo_poco: opcoesAtivas(empresa, 'tipo_poco', TIPOS_POCO, null).includes(f.tipo_poco) ? f.tipo_poco : primeiraAtiva(empresa, 'tipo_poco', TIPOS_POCO),
            tipo_solo: opcoesAtivas(empresa, 'tipo_solo', TIPOS_SOLO, null).includes(f.tipo_solo) ? f.tipo_solo : primeiraAtiva(empresa, 'tipo_solo', TIPOS_SOLO),
        }));
    }, [id, empresa]);
    const setAssist = (k, v) => setForm((f) => ({ ...f, assistencia: { ...(f.assistencia || {}), [k]: v } }));
    const navigate = useNavigate();

    const [clientes, setClientes] = useState([]);
    const [itens, setItens] = useState([]);
    const [regras, setRegras] = useState(null);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState('');
    const [salvando, setSalvando] = useState(false);

    const [form, setForm] = useState({
        cliente: '', tipo_poco: TIPOS_POCO[0], tipo_solo: TIPOS_SOLO[0], profundidade: 80,
        distancia: 0, cidade: '', estado: 'GO', observacoes: '', desconto_pct: 0, imposto_pct: 0,
        usar_regras: true, linhas: [], tecnico: {}, categorias: [], fotos: [], latitude: '', longitude: '', tipo_os: tipoInicial, modelo_pdf: '', assistencia: {}, assinatura_cliente: null,
    });

    useEffect(() => {
        if (!empresaId) return;
        let ativo = true;
        (async () => {
            setCarregando(true);
            try {
                const [cli, itn] = await Promise.all([
                    pb.collection('clientes').getFullList({ filter: `empresa = "${empresaId}" && excluido != true`, sort: 'nome' }),
                    pb.collection('itens').getFullList({ filter: `empresa = "${empresaId}" && ativo = true`, sort: 'nome' }),
                ]);
                let rg = null;
                try {
                    rg = await pb.collection('regras_preco').getFirstListItem(`empresa = "${empresaId}"`);
                } catch (_) { rg = null; }
                if (!ativo) return;
                setClientes(cli);
                setItens(itn);
                setRegras(rg);
                if (id) {
                    const o = await pb.collection('orcamentos').getOne(id);
                    if (!ativo) return;
                    setForm({
                        cliente: o.cliente || '', tipo_poco: o.tipo_poco || TIPOS_POCO[0], tipo_solo: o.tipo_solo || TIPOS_SOLO[0],
                        profundidade: o.profundidade || 0, distancia: o.distancia || 0, cidade: o.cidade || '', estado: o.estado || 'GO',
                        observacoes: o.observacoes || '', desconto_pct: o.snapshot?.desconto_pct || 0, imposto_pct: o.snapshot?.imposto_pct || 0,
                        usar_regras: o.snapshot?.usar_regras !== false, linhas: Array.isArray(o.linhas) ? o.linhas : [],
                        tecnico: o.tecnico && typeof o.tecnico === 'object' ? o.tecnico : {},
                        categorias: Array.isArray(o.categorias) ? o.categorias : [],
                        fotos: Array.isArray(o.fotos) ? o.fotos : [],
                        latitude: o.latitude ?? '', longitude: o.longitude ?? '',
                        tipo_os: tipoDaOS(o), modelo_pdf: o.modelo_pdf || '',
                        assistencia: o.assistencia && typeof o.assistencia === 'object' ? o.assistencia : {},
                        assinatura_cliente: o.assinatura_cliente?.data ? o.assinatura_cliente : null,
                        numero: o.numero, token: o.token, status: o.status,
                    });
                } else if (rg) {
                    setForm((f) => ({ ...f, desconto_pct: rg.desconto_padrao || 0, imposto_pct: rg.imposto_padrao || 0 }));
                }
            } catch (_) {
                if (ativo) setErro('Não foi possível carregar os dados do orçamento.');
            } finally {
                if (ativo) setCarregando(false);
            }
        })();
        return () => { ativo = false; };
    }, [empresaId, id]);

    const calculo = useMemo(
        () => calcularOrcamento({
            linhas: form.linhas,
            regras,
            profundidade: form.profundidade,
            distancia: form.distancia,
            descontoPct: form.desconto_pct,
            impostoPct: form.imposto_pct,
            usarRegras: form.usar_regras,
        }),
        [form, regras],
    );

    const adicionarItem = (itemId) => {
        const item = itens.find((i) => i.id === itemId);
        if (!item) return;
        setForm((f) => ({
            ...f,
            linhas: [...f.linhas, { item_id: item.id, tipo: item.tipo, nome: item.nome, unidade: item.unidade, quantidade: 1, preco_unitario: Number(item.preco || 0) }],
        }));
    };

    const atualizarLinha = (i, chave, valor) =>
        setForm((f) => {
            const linhas = [...f.linhas];
            linhas[i] = { ...linhas[i], [chave]: valor };
            return { ...f, linhas };
        });

    const sincronizarCategorias = async (orcamentoId, categorias) => {
        try {
            const existentes = await pb.collection('orcamento_categorias').getFullList({ filter: `orcamento = "${orcamentoId}"` });
            await Promise.all(
                existentes.map((c, i) => pb.collection('orcamento_categorias').delete(c.id, { requestKey: `del-cat-${i}` })),
            );
            await Promise.all(
                (categorias || []).map((c, i) =>
                    pb.collection('orcamento_categorias').create(
                        { orcamento: orcamentoId, categoria_nome: c.nome, ordem: c.ordem ?? i, subtotal: c.subtotal || 0 },
                        { requestKey: `cat-${i}` },
                    ),
                ),
            );
        } catch (_) { /* categorias também ficam salvas no próprio orçamento */ }
    };

    const salvar = async (statusPedido) => {
        setErro('');
        // sem permissão de mudar a situação, uma OS já salva mantém a situação que tinha
        const status = id && !podeMudarSituacao && !(statusPedido === 'enviado' && podeEnviarOS) ? (form.status || 'rascunho') : statusPedido;
        if (!form.cliente) {
            setErro('Selecione o cliente do orçamento.');
            return;
        }
        setSalvando(true);
        try {
            const cliente = clientes.find((c) => c.id === form.cliente);
            const emp = empresa || {};
            const dados = {
                empresa: empresaId,
                cliente: form.cliente,
                status,
                tipo_poco: form.tipo_poco,
                tipo_solo: form.tipo_solo,
                profundidade: form.tipo_os === 'assistencia' ? 0 : Number(form.profundidade || 0),
                distancia: Number(form.distancia || 0),
                cidade: form.cidade || cliente?.cidade || '',
                estado: form.estado || cliente?.estado || '',
                observacoes: form.observacoes,
                tecnico: form.tecnico || {},
                fotos: form.fotos || [],
                latitude: form.latitude === '' ? null : Number(form.latitude),
                longitude: form.longitude === '' ? null : Number(form.longitude),
                categorias: (form.categorias || []).map((c, i) => ({
                    nome: c.nome,
                    ordem: i,
                    subtotal: subtotalCategoria(calculo.itens, c.nome),
                })),
                linhas: calculo.itens,
                subtotal: calculo.subtotal,
                desconto: calculo.desconto,
                imposto: calculo.imposto,
                total: calculo.total,
                tipo_os: form.tipo_os,
                assinatura_cliente: form.assinatura_cliente || null,
                assistencia: form.tipo_os === 'assistencia' ? { tecnico: user?.nome || '', ...(form.assistencia || {}) } : {},
                modelo_pdf: form.modelo_pdf || emp.modelo_pdf || 'moderno',
                criado_por: user?.nome || user?.email || '',
                snapshot: {
                    desconto_pct: Number(form.desconto_pct || 0),
                    imposto_pct: Number(form.imposto_pct || 0),
                    usar_regras: form.usar_regras,
                    detalhes: calculo.detalhes,
                    empresa: {
                        nome: emp.nome, cnpj: emp.cnpj, telefone: emp.telefone, whatsapp: emp.whatsapp,
                        email: emp.email, site: emp.site, endereco: emp.endereco, cidade: emp.cidade,
                        estado: emp.estado, logo_url: emp.logo_url, cor_primaria: emp.cor_primaria,
                        cor_secundaria: emp.cor_secundaria, rodape_pdf: emp.rodape_pdf, garantias: emp.garantias,
                        termos: emp.termos, pix: emp.pix, dados_bancarios: emp.dados_bancarios,
                    },
                    cliente: cliente ? {
                        nome: cliente.nome, documento: cliente.documento, telefone: cliente.telefone,
                        whatsapp: cliente.whatsapp, email: cliente.email, endereco: cliente.endereco,
                        cidade: cliente.cidade, estado: cliente.estado,
                    } : null,
                },
            };

            let registro;
            if (id) {
                registro = await pb.collection('orcamentos').update(id, dados);
            } else {
                registro = await pb.collection('orcamentos').create({
                    ...dados,
                    numero: await proximoNumero(empresaId),
                    token: gerarToken(),
                });
                await notificar(empresaId, 'novo_orcamento', `Orçamento ${registro.numero} criado`, `Cliente ${cliente?.nome} · ${moeda(calculo.total)}`);
            }
            await sincronizarCategorias(registro.id, dados.categorias);
            await registrarLog(empresaId, id ? 'orcamento_atualizado' : 'orcamento_criado', registro.numero);
            navigate(`/painel/orcamentos/${registro.id}`);
        } catch (_) {
            setErro('Não foi possível salvar o orçamento.');
        } finally {
            setSalvando(false);
        }
    };

    const campo = (chave) => ({
        value: form[chave] ?? '',
        onChange: (e) => setForm((f) => ({ ...f, [chave]: e.target.value })),
    });

    if (id ? !temPermissao('orcamentos.editar') : !temPermissao('orcamentos.criar')) {
        return (<AppShell><TituloPagina titulo={id ? 'Editar OS' : 'Criar OS'} /><SemPermissao /></AppShell>);
    }

    if (carregando) {
        return (
            <AppShell>
                <TituloPagina titulo={id ? 'Editar OS' : 'Criar OS'} />
                <Esqueleto linhas={10} />
            </AppShell>
        );
    }

    const passos = [
        { chave: 'orcamento', rotulo: 'Cliente e serviços', feito: Boolean(form.cliente) },
        ...(form.tipo_os === 'perfuracao' && podeModoTecnico ? [{ chave: 'tecnico', rotulo: 'Dados do poço', feito: Object.values(form.tecnico || {}).some(Boolean) }] : []),
        { chave: 'fotos', rotulo: `Fotos${form.fotos?.length ? ` (${form.fotos.length})` : ''}`, feito: Boolean(form.fotos?.length) },
        { chave: 'assinatura', rotulo: 'Assinatura', feito: Boolean(form.assinatura_cliente?.data) },
    ];
    const indicePasso = Math.max(0, passos.findIndex((p) => p.chave === aba));
    const irPara = (chave) => { setAba(chave); window.scrollTo({ top: 0, behavior: 'smooth' }); };

    return (
        <AppShell>
            <Helmet>
                <title>{id ? 'Editar OS' : 'Criar OS'} | AquaGest</title>
                <meta name="description" content="Monte orçamentos de perfuração com cálculo automático por metro, deslocamento, materiais, descontos e impostos." />
            </Helmet>

            <TituloPagina
                titulo={id ? `Editar OS ${form.numero || ''}` : `Criar ${TIPOS_OS[form.tipo_os].rotulo}`}
                descricao="Siga os passos abaixo. Você pode salvar a qualquer momento e continuar depois."
                acoes={
                    <>
                        <Botao variante="secundario" onClick={() => salvar('rascunho')} disabled={salvando}>
                            <Save className="h-4 w-4" /> Salvar rascunho
                        </Botao>
                        {podeEnviarOS && (
                            <Botao onClick={() => salvar('enviado')} disabled={salvando}>
                                <Send className="h-4 w-4" /> {salvando ? 'Salvando...' : 'Salvar e enviar'}
                            </Botao>
                        )}
                    </>
                }
            />

            <Erro mensagem={erro} />

            <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
                <span className="text-muted-foreground">Tipo de OS:</span>
                {Object.entries(TIPOS_OS).map(([k, t]) => (
                    <button
                        key={k}
                        type="button"
                        onClick={() => { setForm((f) => ({ ...f, tipo_os: k })); if (aba === 'tecnico') setAba('orcamento'); }}
                        className={`rounded-full border px-3 py-1 text-xs font-medium ${form.tipo_os === k ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground hover:text-foreground'}`}
                    >
                        {t.sigla} · {t.rotulo}
                    </button>
                ))}
            </div>

            <div className="no-print sticky top-[57px] z-20 -mx-4 mb-5 overflow-x-auto border-b border-border bg-background/95 px-4 backdrop-blur lg:top-0 lg:mx-0 lg:px-0">
                <div className="flex min-w-max gap-1">
                    {passos.map((t, i) => (
                        <button
                            key={t.chave}
                            type="button"
                            data-passo={t.chave}
                            onClick={() => irPara(t.chave)}
                            className={`-mb-px flex items-center gap-2 border-b-2 px-3 py-3 text-sm font-medium transition-colors ${aba === t.chave ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
                        >
                            <span className={`grid h-6 w-6 place-items-center rounded-full text-xs font-semibold ${aba === t.chave ? 'bg-primary text-primary-foreground' : t.feito ? 'bg-emerald-500 text-white' : 'bg-muted text-muted-foreground'}`}>
                                {t.feito && aba !== t.chave ? <Check className="h-3.5 w-3.5" /> : i + 1}
                            </span>
                            {t.rotulo}
                        </button>
                    ))}
                </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr] lg:items-start">
                <div className={`space-y-5 ${aba !== 'orcamento' ? 'hidden' : ''}`}>
                    <Cartao>
                        <h2 className="font-display text-base font-semibold">Cliente e local da obra</h2>
                        <div className="mt-4 grid gap-4 sm:grid-cols-2">
                            <Campo rotulo="Cliente" className="sm:col-span-2">
                                <Selecao
                                    value={form.cliente}
                                    onChange={(e) => {
                                        const c = clientes.find((x) => x.id === e.target.value);
                                        setForm((f) => ({
                                            ...f,
                                            cliente: e.target.value,
                                            cidade: f.cidade || c?.cidade || '',
                                            estado: c?.estado || f.estado,
                                            _clienteNome: c?.nome || '',
                                            _clienteWhatsapp: c?.whatsapp || c?.telefone || '',
                                        }));
                                    }}
                                >
                                    <option value="">Selecione o cliente</option>
                                    {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                                </Selecao>
                            </Campo>
                            {form.cliente && (
                                <div className="sm:col-span-2 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                                    WhatsApp do cliente: <span className="font-medium text-foreground">{formatarWhatsapp(form._clienteWhatsapp) || 'Não cadastrado'}</span>
                                    {!form._clienteWhatsapp && (
                                        <span className="ml-2 text-amber-700">· Configure o WhatsApp no cadastro do cliente para habilitar o envio.</span>
                                    )}
                                </div>
                            )}
                            <Campo rotulo="Tipo de poço">
                                <Selecao {...campo('tipo_poco')}>{opcoesAtivas(empresa, 'tipo_poco', TIPOS_POCO, id ? form.tipo_poco : null).map((t) => <option key={t} value={t}>{t}</option>)}</Selecao>
                            </Campo>
                            {form.tipo_os === 'perfuracao' && (
                                <>
                                    <Campo rotulo="Tipo de solo">
                                        <Selecao {...campo('tipo_solo')}>{opcoesAtivas(empresa, 'tipo_solo', TIPOS_SOLO, id ? form.tipo_solo : null).map((t) => <option key={t} value={t}>{t}</option>)}</Selecao>
                                    </Campo>
                                    <Campo rotulo="Profundidade prevista (m)"><Entrada type="number" min="0" {...campo('profundidade')} /></Campo>
                                </>
                            )}
                            <Campo rotulo="Distância / deslocamento (km)"><Entrada type="number" min="0" {...campo('distancia')} /></Campo>
                            <Campo rotulo="Cidade"><Entrada {...campo('cidade')} /></Campo>
                            <Campo rotulo="Estado">
                                <Selecao {...campo('estado')}>{UFS.map((u) => <option key={u} value={u}>{u}</option>)}</Selecao>
                            </Campo>
                            <LocalizacaoPoco latitude={form.latitude} longitude={form.longitude} onChange={(p) => setForm((f) => ({ ...f, ...p }))} />
                        </div>
                    </Cartao>

                    <Cartao>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <h2 className="font-display text-base font-semibold">Bombas, produtos e serviços</h2>
                            <Selecao value="" onChange={(e) => { adicionarItem(e.target.value); e.target.value = ''; }} className="sm:w-72">
                                <option value="">Adicionar item ao orçamento...</option>
                                {itens.map((i) => (
                                    <option key={i.id} value={i.id}>{`${i.tipo === 'bomba' ? 'Bomba' : i.tipo === 'servico' ? 'Serviço' : 'Produto'} · ${i.nome}${podeVerValores ? ` · ${moeda(i.preco)}` : ''}`}</option>
                                ))}
                            </Selecao>
                        </div>

                        {form.linhas.length === 0 ? (
                            <p className="mt-4 text-sm text-muted-foreground">Nenhum item adicionado. Use o seletor acima para incluir bombas, materiais e serviços.</p>
                        ) : (
                            <div className="mt-4 space-y-2">
                                {form.linhas.map((l, i) => (
                                    <div key={`${l.item_id}-${i}`} className="grid grid-cols-2 items-end gap-3 rounded-lg border border-border p-3 sm:grid-cols-[1fr_100px_140px_120px_44px]">
                                        <div className="col-span-2 sm:col-span-1">
                                            <p className="text-sm font-medium">{l.nome}</p>
                                            <p className="text-xs text-muted-foreground">{l.tipo} · {l.unidade || 'un'}</p>
                                        </div>
                                        <Campo rotulo="Qtd"><Entrada type="number" min="0" step="0.01" value={l.quantidade} onChange={(e) => atualizarLinha(i, 'quantidade', e.target.value)} /></Campo>
                                        {podeVerValores && <Campo rotulo="Unitário"><Entrada type="number" min="0" step="0.01" value={l.preco_unitario} disabled={!podeDesconto} onChange={(e) => atualizarLinha(i, 'preco_unitario', e.target.value)} /></Campo>}
                                        {podeVerValores && (
                                            <div>
                                                <p className="text-xs uppercase tracking-wide text-muted-foreground">Total</p>
                                                <p className="font-num mt-2 text-sm">{moeda(Number(l.quantidade || 0) * Number(l.preco_unitario || 0))}</p>
                                            </div>
                                        )}
                                        <button type="button" onClick={() => setForm((f) => ({ ...f, linhas: f.linhas.filter((_, j) => j !== i) }))} className="mb-1 justify-self-start rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-destructive">
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Cartao>

                    {form.tipo_os === 'assistencia' && (
                        <Cartao>
                            <h2 className="font-display text-base font-semibold">Atendimento</h2>
                            <div className="mt-4 grid gap-4 sm:grid-cols-2">
                                <Campo rotulo="Data do atendimento"><Entrada type="date" value={form.assistencia?.data || ''} onChange={(e) => setAssist('data', e.target.value)} /></Campo>
                                <Campo rotulo="Técnico responsável"><Entrada value={form.assistencia?.tecnico ?? (user?.nome || '')} onChange={(e) => setAssist('tecnico', e.target.value)} /></Campo>
                                <Campo rotulo="Equipamento atendido (bomba, quadro, etc.)" className="sm:col-span-2"><Entrada value={form.assistencia?.equipamento || ''} onChange={(e) => setAssist('equipamento', e.target.value)} /></Campo>
                                <Campo rotulo="Problema relatado pelo cliente" className="sm:col-span-2"><AreaTexto value={form.assistencia?.problema || ''} onChange={(e) => setAssist('problema', e.target.value)} /></Campo>
                                <Campo rotulo="Serviço executado" className="sm:col-span-2"><AreaTexto value={form.assistencia?.servico || ''} onChange={(e) => setAssist('servico', e.target.value)} /></Campo>
                                <Campo rotulo="Situação ao final">
                                    <Selecao value={form.assistencia?.situacao || ''} onChange={(e) => setAssist('situacao', e.target.value)}>
                                        <option value="">Selecione</option>
                                        {opcoesAtivas(empresa, 'situacao_atendimento', SITUACOES_ATENDIMENTO, form.assistencia?.situacao).map((s) => <option key={s} value={s}>{s}</option>)}
                                    </Selecao>
                                </Campo>
                            </div>
                        </Cartao>
                    )}


                    <Cartao>
                        <h2 className="font-display text-base font-semibold">Observações</h2>
                        <AreaTexto className="mt-4" {...campo('observacoes')} placeholder="Condições de acesso, prazos, detalhes técnicos do poço..." />
                    </Cartao>
                </div>

                {aba === 'assinatura' && (
                    <div className="space-y-5">
                        <AssinaturaCliente valor={form.assinatura_cliente} onChange={(v) => setForm((f) => ({ ...f, assinatura_cliente: v }))} />
                    </div>
                )}

                {aba === 'fotos' && (
                    <div className="space-y-5">
                        <FotosPoco fotos={form.fotos} onChange={(fotos) => setForm((f) => ({ ...f, fotos }))} />
                    </div>
                )}

                {aba === 'tecnico' && podeModoTecnico && form.tipo_os === 'perfuracao' && (
                    <div className="space-y-5">
                        <Cartao>
                            <h2 className="font-display text-base font-semibold">Dados técnicos do poço</h2>
                            <p className="mt-1 text-sm text-muted-foreground">Somente os campos preenchidos serão exibidos no PDF Técnico Profissional.</p>
                            <div className="mt-4">
                                <CamposTecnicos
                                    valores={form.tecnico || {}}
                                    onChange={(tecnico) => setForm((f) => ({ ...f, tecnico }))}
                                />
                            </div>
                        </Cartao>

                        <Cartao>
                            <h2 className="font-display text-base font-semibold">Itens organizados por categoria</h2>
                            <p className="mt-1 mb-4 text-sm text-muted-foreground">Crie categorias como Perfuração, Revestimento ou Bombas, reordene e distribua os itens — o subtotal de cada categoria é calculado automaticamente.</p>
                            <OrganizadorCategorias
                                categorias={form.categorias || []}
                                linhas={form.linhas}
                                itens={itens}
                                onCategorias={(categorias) => setForm((f) => ({ ...f, categorias }))}
                                onLinhas={(linhas) => setForm((f) => ({ ...f, linhas }))}
                            />
                        </Cartao>
                    </div>
                )}

                <Cartao className="lg:sticky lg:top-6">
                    {podeVerValores ? (<>
                    <h2 className="font-display text-base font-semibold">Resumo financeiro</h2>

                    <label className="mt-4 flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={form.usar_regras} disabled={!podeDesconto} onChange={(e) => setForm((f) => ({ ...f, usar_regras: e.target.checked }))} className="h-4 w-4 rounded border-input" />
                        Aplicar regras de preço da empresa
                    </label>
                    {!regras && <p className="mt-2 text-xs text-amber-700">Nenhuma regra de preço configurada. Defina em Configurações › Regras de preço.</p>}

                    {calculo.detalhes.length > 0 && (
                        <ul className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
                            {calculo.detalhes.map((d) => (
                                <li key={d.rotulo} className="flex justify-between gap-3 text-muted-foreground">
                                    <span>{d.rotulo}</span>
                                    <span className="font-num text-foreground">{moeda(d.valor)}</span>
                                </li>
                            ))}
                        </ul>
                    )}

                    <div className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
                        <Campo rotulo="Desconto (%)"><Entrada type="number" min="0" step="0.01" disabled={!podeDesconto} {...campo('desconto_pct')} /></Campo>
                        <Campo rotulo="Imposto (%)"><Entrada type="number" min="0" step="0.01" disabled={!podeDesconto} {...campo('imposto_pct')} /></Campo>
                    </div>

                    <dl className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
                        <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd className="font-num">{moeda(calculo.subtotal)}</dd></div>
                        <div className="flex justify-between"><dt className="text-muted-foreground">Descontos</dt><dd className="font-num text-destructive">- {moeda(calculo.desconto)}</dd></div>
                        <div className="flex justify-between"><dt className="text-muted-foreground">Impostos</dt><dd className="font-num">{moeda(calculo.imposto)}</dd></div>
                        <div className="mt-2 flex items-baseline justify-between border-t border-border pt-3">
                            <dt className="font-display font-semibold">Total</dt>
                            <dd className="font-num text-xl font-medium text-primary">{moeda(calculo.total)}</dd>
                        </div>
                    </dl>
                    </>) : (
                        <p className="text-sm text-muted-foreground">Os valores desta OS são preenchidos pelo escritório.</p>
                    )}

                    <div className="mt-5 flex flex-col gap-2">
                        {podeEnviarOS && <Botao onClick={() => salvar('enviado')} disabled={salvando}><Send className="h-4 w-4" /> Salvar e enviar</Botao>}
                        <Botao variante="secundario" onClick={() => salvar('rascunho')} disabled={salvando}><Plus className="h-4 w-4" /> Salvar como rascunho</Botao>
                    </div>
                </Cartao>
            </div>
            <div className="no-print mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
                {indicePasso > 0 ? (
                    <Botao variante="secundario" onClick={() => irPara(passos[indicePasso - 1].chave)}><ArrowLeft className="h-4 w-4" /> Voltar</Botao>
                ) : <span />}
                {indicePasso < passos.length - 1 ? (
                    <Botao onClick={() => irPara(passos[indicePasso + 1].chave)}>Próximo: {passos[indicePasso + 1].rotulo} <ArrowRight className="h-4 w-4" /></Botao>
                ) : (
                    <Botao onClick={() => salvar('rascunho')} disabled={salvando}><Save className="h-4 w-4" /> {salvando ? 'Salvando...' : 'Salvar OS'}</Botao>
                )}
            </div>
        </AppShell>
    );
};

export default OrcamentoFormPage;
