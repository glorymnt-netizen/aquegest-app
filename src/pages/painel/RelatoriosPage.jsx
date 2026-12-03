import React, { useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Download, FileSpreadsheet } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import { useAuth } from '@/contexts/AuthContext';
import { SemPermissao } from '@/components/painel/Ui';
import AppShell from '@/components/AppShell';
import { Botao, Campo, Cartao, Entrada, Erro, Esqueleto, Estatistica, Tabela, TituloPagina } from '@/components/painel/Ui';
import { STATUS, baixarArquivo, dataBR, moeda, paraCSV } from '@/lib/orcamentos';

const hoje = new Date();
const inicioAno = new Date(hoje.getFullYear(), 0, 1);
const iso = (d) => d.toISOString().slice(0, 10);

const agrupar = (lista, chave) => {
    const mapa = {};
    lista.forEach((o) => {
        const k = chave(o) || '—';
        mapa[k] = mapa[k] || { nome: k, qtd: 0, valor: 0, aprovados: 0 };
        mapa[k].qtd += 1;
        mapa[k].valor += Number(o.total || 0);
        if (o.status === 'aprovado') mapa[k].aprovados += 1;
    });
    return Object.values(mapa).sort((a, b) => b.valor - a.valor);
};

const RelatoriosPage = () => {
    const { empresa, user, temPermissao } = useAuth();
    const empresaId = empresa?.id || user?.empresa || null;
    const podeVisualizar = temPermissao('relatorios.visualizar');
    const podeFinanceiro = temPermissao('relatorios.financeiro');
    const podeExportarRel = temPermissao('relatorios.exportar');
    const din = (v) => (podeFinanceiro ? moeda(v) : '***');
    const [orcamentos, setOrcamentos] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState('');
    const [de, setDe] = useState(iso(inicioAno));
    const [ate, setAte] = useState(iso(hoje));

    useEffect(() => {
        if (!empresaId) return;
        (async () => {
            setCarregando(true);
            try {
                setOrcamentos(await pb.collection('orcamentos').getFullList({ filter: `empresa = "${empresaId}"`, sort: '-created', expand: 'cliente' }));
            } catch (_) {
                setErro('Não foi possível carregar os relatórios.');
            } finally {
                setCarregando(false);
            }
        })();
    }, [empresaId]);

    const periodo = useMemo(
        () => orcamentos.filter((o) => {
            const d = o.created.slice(0, 10);
            return d >= de && d <= ate;
        }),
        [orcamentos, de, ate],
    );

    const resumo = useMemo(() => {
        const total = periodo.reduce((s, o) => s + Number(o.total || 0), 0);
        const aprovados = periodo.filter((o) => o.status === 'aprovado');
        return {
            total,
            aprovado: aprovados.reduce((s, o) => s + Number(o.total || 0), 0),
            conversao: periodo.length ? (aprovados.length / periodo.length) * 100 : 0,
        };
    }, [periodo]);

    const porCidade = useMemo(() => agrupar(periodo, (o) => o.cidade), [periodo]);
    const porFuncionario = useMemo(() => agrupar(periodo, (o) => o.criado_por), [periodo]);
    const porCliente = useMemo(() => agrupar(periodo, (o) => o.expand?.cliente?.nome || o.snapshot?.cliente?.nome), [periodo]);
    const porItem = useMemo(() => {
        const mapa = {};
        periodo.forEach((o) => {
            (Array.isArray(o.linhas) ? o.linhas : []).forEach((l) => {
                const k = `${l.nome} (${l.tipo})`;
                mapa[k] = mapa[k] || { nome: k, qtd: 0, valor: 0, aprovados: 0 };
                mapa[k].qtd += Number(l.quantidade || 0);
                mapa[k].valor += Number(l.total || 0);
            });
        });
        return Object.values(mapa).sort((a, b) => b.valor - a.valor);
    }, [periodo]);

    const exportarTabela = (nome, dados) =>
        baixarArquivo(
            `${nome}.csv`,
            paraCSV(
                [
                    { titulo: 'Descrição', valor: (l) => l.nome },
                    { titulo: 'Quantidade', valor: (l) => l.qtd },
                    { titulo: 'Aprovados', valor: (l) => l.aprovados },
                    { titulo: 'Valor', valor: (l) => Number(l.valor).toFixed(2).replace('.', ',') },
                ],
                dados,
            ),
        );

    const blocos = [
        { titulo: 'Orçamentos por cidade', dados: porCidade, arquivo: 'relatorio-cidades' },
        { titulo: 'Desempenho por funcionário', dados: porFuncionario, arquivo: 'relatorio-funcionarios' },
        { titulo: 'Orçamentos por cliente', dados: porCliente, arquivo: 'relatorio-clientes' },
        { titulo: 'Produtos, bombas e serviços', dados: porItem, arquivo: 'relatorio-itens' },
    ];

    if (!podeVisualizar) return (<AppShell><TituloPagina titulo="Relatórios" /><SemPermissao /></AppShell>);
    return (
        <AppShell>
            <Helmet>
                <title>Relatórios | AquaGest</title>
                <meta name="description" content="Relatórios de orçamentos por período, cidade, cliente, funcionário, produtos e taxa de conversão." />
            </Helmet>

            <TituloPagina
                titulo="Relatórios"
                descricao="Analise conversão, valores e desempenho por período."
                acoes={podeExportarRel ? (
                    <Botao variante="secundario" onClick={() => exportarTabela('relatorio-periodo', porCidade)}>
                        <FileSpreadsheet className="h-4 w-4" /> Exportar período
                    </Botao>
                ) : null}
            />

            <Erro mensagem={erro} />

            <Cartao className="mb-6">
                <div className="grid gap-4 sm:grid-cols-3">
                    <Campo rotulo="De"><Entrada type="date" value={de} onChange={(e) => setDe(e.target.value)} /></Campo>
                    <Campo rotulo="Até"><Entrada type="date" value={ate} onChange={(e) => setAte(e.target.value)} /></Campo>
                    <div className="flex items-end">
                        <p className="text-sm text-muted-foreground">{periodo.length} orçamento(s) no período selecionado.</p>
                    </div>
                </div>
            </Cartao>

            {carregando ? (
                <Esqueleto linhas={8} />
            ) : (
                <>
                    <div className="grid gap-4 sm:grid-cols-3">
                        <Estatistica rotulo="Valor orçado" valor={din(resumo.total)} />
                        <Estatistica rotulo="Valor aprovado" valor={din(resumo.aprovado)} destaque />
                        <Estatistica rotulo="Conversão" valor={`${resumo.conversao.toFixed(1)}%`} />
                    </div>

                    {blocos.map((b) => (
                        <div key={b.titulo} className="mt-8">
                            <div className="mb-3 flex items-center justify-between">
                                <h2 className="font-display text-base font-semibold">{b.titulo}</h2>
                                {podeExportarRel && (
                                    <Botao variante="secundario" onClick={() => exportarTabela(b.arquivo, b.dados)}>
                                        <Download className="h-4 w-4" /> CSV / Excel
                                    </Botao>
                                )}
                            </div>
                            {b.dados.length === 0 ? (
                                <p className="text-sm text-muted-foreground">Sem dados no período.</p>
                            ) : (
                                <Tabela cabecalho={['Descrição', 'Quantidade', 'Aprovados', 'Valor']}>
                                    {b.dados.slice(0, 12).map((l) => (
                                        <tr key={l.nome} className="hover:bg-muted/40">
                                            <td className="px-4 py-3">{l.nome}</td>
                                            <td className="px-4 py-3 font-num text-muted-foreground">{l.qtd}</td>
                                            <td className="px-4 py-3 font-num text-muted-foreground">{l.aprovados}</td>
                                            <td className="px-4 py-3 font-num">{din(l.valor)}</td>
                                        </tr>
                                    ))}
                                </Tabela>
                            )}
                        </div>
                    ))}

                    <div className="mt-8">
                        <h2 className="mb-3 font-display text-base font-semibold">Orçamentos do período</h2>
                        <Tabela cabecalho={['Número', 'Cliente', 'Cidade', 'Situação', 'Total', 'Data']}>
                            {periodo.slice(0, 25).map((o) => (
                                <tr key={o.id} className="hover:bg-muted/40">
                                    <td className="px-4 py-3">{o.numero}</td>
                                    <td className="px-4 py-3 text-muted-foreground">{o.expand?.cliente?.nome || '—'}</td>
                                    <td className="px-4 py-3 text-muted-foreground">{o.cidade || '—'}</td>
                                    <td className="px-4 py-3 text-muted-foreground">{STATUS[o.status]?.label}</td>
                                    <td className="px-4 py-3 font-num">{din(o.total)}</td>
                                    <td className="px-4 py-3 text-muted-foreground">{dataBR(o.created)}</td>
                                </tr>
                            ))}
                        </Tabela>
                    </div>
                </>
            )}
        </AppShell>
    );
};

export default RelatoriosPage;
