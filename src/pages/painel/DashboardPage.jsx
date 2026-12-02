import React, { useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { BadgeCheck, FileText, Plus, TrendingUp, UserSquare2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import pb from '@/lib/pocketbaseClient';
import { useAuth } from '@/contexts/AuthContext';
import AppShell from '@/components/AppShell';
import MapaOperacao from '@/components/painel/MapaOperacao';
import { Cartao, Erro, Esqueleto, Estatistica, Etiqueta, TituloPagina, Vazio } from '@/components/painel/Ui';
import { STATUS, dataHoraBR, moeda } from '@/lib/orcamentos';

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

const DashboardPage = () => {
    const { empresa, user, carregandoEmpresa, erroEmpresa } = useAuth();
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
                <title>Dashboard da empresa | AquaGest</title>
                <meta name="description" content="Indicadores de orçamentos, clientes e valores aprovados da sua empresa de poços artesianos." />
            </Helmet>

            <TituloPagina
                titulo={`Olá, ${(user?.nome || user?.email || '').split(' ')[0]}`}
                descricao={empresa ? `${empresa.nome} · plano ${empresa.plano || 'não definido'} · status ${empresa.status || '—'}` : carregandoEmpresa ? 'Carregando dados da empresa...' : 'Nenhuma empresa vinculada ao seu usuário.'}
                acoes={
                    <Link
                        to="/painel/orcamentos/novo"
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-transform active:scale-[0.98]"
                    >
                        <Plus className="h-4 w-4" /> Criar OS
                    </Link>
                }
            />

            <Erro mensagem={erro || erroEmpresa} />

            {!empresaId && !carregandoEmpresa && (
                <Vazio titulo="Usuário sem empresa" descricao="Solicite ao superadministrador que vincule seu usuário a uma empresa." />
            )}

            {!empresaId && carregandoEmpresa && <Esqueleto linhas={6} />}

            {empresaId && (carregando ? (
                <Esqueleto linhas={8} />
            ) : (
                <>
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <Estatistica rotulo="Clientes cadastrados" valor={clientes} icone={UserSquare2} />
                        <Estatistica rotulo="Orçamentos" valor={orcamentos.length} icone={FileText} />
                        <Estatistica rotulo="Valor total orçado" valor={moeda(resumo.total)} icone={TrendingUp} />
                        <Estatistica rotulo="Valor aprovado" valor={moeda(resumo.aprovado)} detalhe={`Conversão de ${resumo.conversao.toFixed(1)}%`} icone={BadgeCheck} destaque />
                    </div>

                    <div className="mt-6 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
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
                    </div>

                    <div className="mt-6"><MapaOperacao orcamentos={orcamentos} /></div>

                    <Cartao className="mt-6">
                        <h2 className="font-display text-base font-semibold">Atividades recentes</h2>
                        {orcamentos.length === 0 ? (
                            <p className="mt-4 text-sm text-muted-foreground">Nenhum orçamento criado ainda.</p>
                        ) : (
                            <ul className="mt-4 divide-y divide-border">
                                {orcamentos.slice(0, 8).map((o) => (
                                    <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                                        <div>
                                            <Link to={`/painel/orcamentos/${o.id}`} className="text-sm font-medium text-foreground hover:text-primary">
                                                Orçamento {o.numero}
                                            </Link>
                                            <p className="text-xs text-muted-foreground">
                                                {o.cidade || '—'} · {dataHoraBR(o.created)} · {o.criado_por || '—'}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <span className="font-num text-sm">{moeda(o.total)}</span>
                                            <Etiqueta classe={STATUS[o.status]?.classe}>{STATUS[o.status]?.label || o.status}</Etiqueta>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Cartao>
                </>
            ))}
        </AppShell>
    );
};

export default DashboardPage;
