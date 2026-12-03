import React, { useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { BadgeCheck, ChevronRight, ClipboardList, FileText, Plus, TrendingUp, UserPlus, UserSquare2, Wrench } from 'lucide-react';
import { TIPOS_OS, tipoDaOS } from '@/lib/tiposOS';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import pb from '@/lib/pocketbaseClient';
import { useAuth } from '@/contexts/AuthContext';
import AppShell from '@/components/AppShell';
import MapaOperacao from '@/components/painel/MapaOperacao';
import { Cartao, Erro, Esqueleto, Estatistica, Etiqueta, TituloPagina, Vazio } from '@/components/painel/Ui';
import { STATUS, dataHoraBR, moeda } from '@/lib/orcamentos';

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

const DashboardPage = () => {
    const { empresa, user, carregandoEmpresa, erroEmpresa, temPermissao, papel } = useAuth();
    const gestor = ['admin', 'gerente', 'superadmin'].includes(papel);
    const verValores = temPermissao('dashboard.financeiro');
    const podeVerPainel = temPermissao('dashboard.visualizar');
    const verGraficos = podeVerPainel && temPermissao('dashboard.graficos');
    const verAtividades = podeVerPainel && temPermissao('dashboard.atividades');
    const podeCriarOS = temPermissao('orcamentos.criar');
    const podeVerOS = temPermissao('orcamentos.visualizar');
    const podeCriarCliente = temPermissao('clientes.criar');
    const empresaId = empresa?.id || user?.empresa || null;
    const [orcamentos, setOrcamentos] = useState([]);
    const [clientes, setClientes] = useState(0);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState('');

    useEffect(() => {
        if (!empresaId) return;
        let ativo = true;
        (async () => {
            setCarregando(true);
            try {
                const [orc, cli] = await Promise.all([
                    pb.collection('orcamentos').getFullList({ filter: `empresa = "${empresaId}"`, sort: '-created' }),
                    pb.collection('clientes').getList(1, 1, { filter: `empresa = "${empresaId}"` }),
                ]);
                if (!ativo) return;
                setOrcamentos(orc);
                setClientes(cli.totalItems);
            } catch (e) {
                if (e?.status === 0) return;
                console.error('[AquaGest] Falha ao carregar dados do painel', { status: e?.status, resposta: e?.response, mensagem: e?.message });
                if (ativo) setErro('Não foi possível carregar os dados do painel.');
            } finally {
                if (ativo) setCarregando(false);
            }
        })();
        return () => {
            ativo = false;
        };
    }, [empresaId]);

    const resumo = useMemo(() => {
        const total = orcamentos.reduce((s, o) => s + Number(o.total || 0), 0);
        const aprovados = orcamentos.filter((o) => o.status === 'aprovado');
        const aprovado = aprovados.reduce((s, o) => s + Number(o.total || 0), 0);
        const conversao = orcamentos.length ? (aprovados.length / orcamentos.length) * 100 : 0;
        const porMes = MESES.map((m, i) => ({
            mes: m,
            valor: orcamentos
                .filter((o) => new Date(o.created).getMonth() === i && new Date(o.created).getFullYear() === new Date().getFullYear())
                .reduce((s, o) => s + Number(o.total || 0), 0),
        }));
        const porStatus = Object.keys(STATUS).map((k) => ({
            nome: STATUS[k].label,
            qtd: orcamentos.filter((o) => o.status === k).length,
        }));
        return { total, aprovado, conversao, porMes, porStatus };
    }, [orcamentos]);

    return (
        <AppShell>
            <Helmet>
                <title>Início | AquaGest</title>
                <meta name="description" content="Indicadores de orçamentos, clientes e valores aprovados da sua empresa de poços artesianos." />
            </Helmet>

            <TituloPagina
                titulo={`Olá, ${(user?.nome || user?.email || '').split(' ')[0]}`}
                descricao={empresa ? `${empresa.nome} · O que você quer fazer agora?` : carregandoEmpresa ? 'Carregando dados da empresa...' : 'Nenhuma empresa vinculada ao seu usuário.'}
            />

            <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {podeCriarOS && <Link to="/painel/orcamentos/novo?tipo=perfuracao" className="group flex items-center gap-4 rounded-2xl bg-primary p-5 text-primary-foreground shadow-sm transition active:scale-[0.98]">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/15"><ClipboardList className="h-6 w-6" /></span>
                    <span className="flex-1"><span className="block font-display text-lg font-semibold">Nova OSP</span><span className="text-sm opacity-85">Perfuração de poço novo</span></span>
                    <ChevronRight className="h-5 w-5 opacity-70" />
                </Link>}
                {podeCriarOS && <Link to="/painel/orcamentos/novo?tipo=assistencia" className="group flex items-center gap-4 rounded-2xl bg-amber-500 p-5 text-white shadow-sm transition active:scale-[0.98]">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/20"><Wrench className="h-6 w-6" /></span>
                    <span className="flex-1"><span className="block font-display text-lg font-semibold">Nova OSA</span><span className="text-sm opacity-90">Assistência / manutenção</span></span>
                    <ChevronRight className="h-5 w-5 opacity-70" />
                </Link>}
                {podeVerOS && <Link to="/painel/orcamentos" className="flex items-center gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm transition active:scale-[0.98]">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><FileText className="h-6 w-6" /></span>
                    <span className="flex-1"><span className="block font-display text-lg font-semibold">Ver as OS</span><span className="text-sm text-muted-foreground">Abrir, editar e enviar</span></span>
                    <ChevronRight className="h-5 w-5 text-muted-foreground" />
                </Link>}
                {podeCriarCliente && <Link to="/painel/clientes?novo=1" className="flex items-center gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm transition active:scale-[0.98]">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><UserPlus className="h-6 w-6" /></span>
                    <span className="flex-1"><span className="block font-display text-lg font-semibold">Novo cliente</span><span className="text-sm text-muted-foreground">Cadastrar quem vai ser atendido</span></span>
                    <ChevronRight className="h-5 w-5 text-muted-foreground" />
                </Link>}
            </div>

            <Erro mensagem={erro || erroEmpresa} />

            {!empresaId && !carregandoEmpresa && (
                <Vazio titulo="Usuário sem empresa" descricao="Solicite ao superadministrador que vincule seu usuário a uma empresa." />
            )}

            {!empresaId && carregandoEmpresa && <Esqueleto linhas={6} />}

            {empresaId && (carregando ? (
                <Esqueleto linhas={8} />
            ) : (
                <>
                    {podeVerPainel && (<>
                    {verValores && <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <Estatistica rotulo="Clientes cadastrados" valor={clientes} icone={UserSquare2} />
                        <Estatistica rotulo="Orçamentos" valor={orcamentos.length} icone={FileText} />
                        <Estatistica rotulo="Valor total orçado" valor={moeda(resumo.total)} icone={TrendingUp} />
                        <Estatistica rotulo="Valor aprovado" valor={moeda(resumo.aprovado)} detalhe={`Conversão de ${resumo.conversao.toFixed(1)}%`} icone={BadgeCheck} destaque />
                    </div>}

                    {verGraficos && <div className="mt-6 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
                        <Cartao>
                            <h2 className="font-display text-base font-semibold">Valor orçado por mês ({new Date().getFullYear()})</h2>
                            <div className="mt-4 h-64">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={resumo.porMes}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                                        <XAxis dataKey="mes" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                                        <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" width={70} tickFormatter={(v) => moeda(v).replace('R$ ', '')} />
                                        <Tooltip formatter={(v) => moeda(v)} contentStyle={{ borderRadius: 12, borderColor: 'hsl(var(--border))', fontSize: 12 }} />
                                        <Bar dataKey="valor" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </Cartao>

                        <Cartao>
                            <h2 className="font-display text-base font-semibold">Orçamentos por situação</h2>
                            <div className="mt-4 h-64">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={resumo.porStatus} layout="vertical">
                                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                                        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                                        <YAxis type="category" dataKey="nome" width={110} tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                                        <Tooltip contentStyle={{ borderRadius: 12, borderColor: 'hsl(var(--border))', fontSize: 12 }} />
                                        <Bar dataKey="qtd" radius={[0, 6, 6, 0]}>
                                            {resumo.porStatus.map((_, i) => (
                                                <Cell key={i} fill={i % 2 ? 'hsl(var(--accent))' : 'hsl(var(--primary))'} />
                                            ))}
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </Cartao>
                    </div>}

                    </>)}

                    {verGraficos && <div className="mt-6"><MapaOperacao orcamentos={orcamentos} /></div>}

                    {verAtividades && <Cartao className="mt-6">
                        <h2 className="font-display text-base font-semibold">Últimas OS</h2>
                        {orcamentos.length === 0 ? (
                            <p className="mt-4 text-sm text-muted-foreground">Nenhuma OS criada ainda. Toque em "Nova OSP" ou "Nova OSA" para começar.</p>
                        ) : (
                            <ul className="mt-4 divide-y divide-border">
                                {orcamentos.slice(0, 8).map((o) => (
                                    <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                                        <div>
                                            <Link to={`/painel/orcamentos/${o.id}`} className="text-sm font-medium text-foreground hover:text-primary">
                                                {TIPOS_OS[tipoDaOS(o)].sigla} {o.numero} · {o.snapshot?.cliente?.nome || o.expand?.cliente?.nome || 'Cliente'}
                                            </Link>
                                            <p className="text-xs text-muted-foreground">
                                                {o.cidade || '—'} · {dataHoraBR(o.created)} · {o.criado_por || '—'}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            {verValores && <span className="font-num text-sm">{moeda(o.total)}</span>}
                                            <Etiqueta classe={STATUS[o.status]?.classe}>{STATUS[o.status]?.label || o.status}</Etiqueta>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Cartao>}
                </>
            ))}
        </AppShell>
    );
};

export default DashboardPage;
