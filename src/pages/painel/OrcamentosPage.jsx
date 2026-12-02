import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { Download, Eye, Plus, Search, Trash2 } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import { useAuth } from '@/contexts/AuthContext';
import AppShell from '@/components/AppShell';
import { Botao, Entrada, Erro, Esqueleto, Etiqueta, Selecao, Tabela, TituloPagina, Vazio } from '@/components/painel/Ui';
import { STATUS, baixarArquivo, dataBR, moeda, paraCSV, registrarLog } from '@/lib/orcamentos';
import { SemPermissao } from '@/components/painel/Ui';

const OrcamentosPage = () => {
    const { empresa, user, temPermissao } = useAuth();
    const empresaId = empresa?.id || user?.empresa || null;
    const podeVisualizar = temPermissao('orcamentos.visualizar');
    const podeCriar = temPermissao('orcamentos.criar');
    const podeExcluir = temPermissao('orcamentos.excluir');
    const podeExportar = temPermissao('orcamentos.exportar');
    const podeVerValores = temPermissao('orcamentos.valores');
    const [lista, setLista] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState('');
    const [busca, setBusca] = useState('');
    const [status, setStatus] = useState('todos');

    const carregar = useCallback(async () => {
        if (!empresaId) return;
        setCarregando(true);
        try {
            setLista(
                await pb.collection('orcamentos').getFullList({
                    filter: `empresa = "${empresaId}"`,
                    sort: '-created',
                    expand: 'cliente',
                }),
            );
        } catch (_) {
            setErro('Não foi possível carregar os orçamentos.');
        } finally {
            setCarregando(false);
        }
    }, [empresaId]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    const filtrados = useMemo(() => {
        const t = busca.trim().toLowerCase();
        return lista.filter((o) => {
            const nomeCliente = o.expand?.cliente?.nome || o.snapshot?.cliente?.nome || '';
            const casa = !t || [o.numero, nomeCliente, o.cidade].some((v) => (v || '').toLowerCase().includes(t));
            return casa && (status === 'todos' || o.status === status);
        });
    }, [lista, busca, status]);

    const excluir = async (o) => {
        if (!window.confirm(`Excluir o orçamento ${o.numero}?`)) return;
        try {
            await pb.collection('orcamentos').delete(o.id);
            await registrarLog(empresaId, 'orcamento_excluido', o.numero);
            await carregar();
        } catch (_) {
            setErro('Não foi possível excluir o orçamento.');
        }
    };

    const exportar = () => {
        const csv = paraCSV(
            [
                { titulo: 'Número', valor: (o) => o.numero },
                { titulo: 'Cliente', valor: (o) => o.expand?.cliente?.nome || o.snapshot?.cliente?.nome || '' },
                { titulo: 'Cidade', valor: (o) => o.cidade },
                { titulo: 'Profundidade (m)', valor: (o) => o.profundidade },
                { titulo: 'Situação', valor: (o) => STATUS[o.status]?.label || o.status },
                { titulo: 'Total', valor: (o) => Number(o.total || 0).toFixed(2).replace('.', ',') },
                { titulo: 'Criado em', valor: (o) => dataBR(o.created) },
            ],
            filtrados,
        );
        baixarArquivo('orcamentos.csv', csv);
    };

    if (!podeVisualizar) {
        return (
            <AppShell>
                <TituloPagina titulo="Orçamentos" />
                <SemPermissao />
            </AppShell>
        );
    }

    return (
        <AppShell>
            <Helmet>
                <title>Orçamentos | AquaGest</title>
                <meta name="description" content="Lista de orçamentos de perfuração e manutenção de poços artesianos com filtros, situação e exportação." />
            </Helmet>

            <TituloPagina
                titulo="Orçamentos"
                descricao="Rascunhos, enviados, aprovados e recusados em um só lugar."
                acoes={
                    <>
                        {podeExportar && <Botao variante="secundario" onClick={exportar}><Download className="h-4 w-4" /> Exportar CSV</Botao>}
                        {podeCriar && (
                            <Link to="/painel/orcamentos/novo" className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground active:scale-[0.98] sm:min-h-[40px]">
                                <Plus className="h-4 w-4" /> Novo orçamento
                            </Link>
                        )}
                    </>
                }
            />

            <Erro mensagem={erro} />

            <div className="mb-5 flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Entrada value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por número, cliente ou cidade" className="pl-9" />
                </div>
                <Selecao value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-56">
                    <option value="todos">Todas as situações</option>
                    {Object.keys(STATUS).map((k) => <option key={k} value={k}>{STATUS[k].label}</option>)}
                </Selecao>
            </div>

            {carregando ? (
                <Esqueleto linhas={6} />
            ) : filtrados.length === 0 ? (
                <Vazio
                    titulo="Nenhum orçamento encontrado"
                    descricao="Crie o primeiro orçamento com cálculo automático por metro perfurado."
                    acao={<Link to="/painel/orcamentos/novo" className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground"><Plus className="h-4 w-4" /> Novo orçamento</Link>}
                />
            ) : (
                <Tabela cabecalho={['Número', 'Cliente', 'Local', 'Profundidade', 'Situação', 'Total', 'Ações']}>
                    {filtrados.map((o) => (
                        <tr key={o.id} className="hover:bg-muted/40">
                            <td className="px-4 py-3">
                                <Link to={`/painel/orcamentos/${o.id}`} className="font-medium text-foreground hover:text-primary">{o.numero}</Link>
                                <p className="text-xs text-muted-foreground">{dataBR(o.created)}</p>
                            </td>
                            <td className="px-4 py-3 text-muted-foreground">{o.expand?.cliente?.nome || o.snapshot?.cliente?.nome || '—'}</td>
                            <td className="px-4 py-3 text-muted-foreground">{o.cidade || '—'}{o.estado ? ` / ${o.estado}` : ''}</td>
                            <td className="px-4 py-3 font-num text-muted-foreground">{o.profundidade ? `${o.profundidade} m` : '—'}</td>
                            <td className="px-4 py-3"><Etiqueta classe={STATUS[o.status]?.classe}>{STATUS[o.status]?.label || o.status}</Etiqueta></td>
                            <td className="px-4 py-3 font-num">{podeVerValores ? moeda(o.total) : "***"}</td>
                            <td className="px-4 py-3">
                                <div className="flex items-center gap-1">
                                    <Link to={`/painel/orcamentos/${o.id}`} title="Abrir" className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-primary">
                                        <Eye className="h-4 w-4" />
                                    </Link>
                                    {podeExcluir && (
                                        <button type="button" onClick={() => excluir(o)} title="Excluir" className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-destructive">
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    )}
                                </div>
                            </td>
                        </tr>
                    ))}
                </Tabela>
            )}
        </AppShell>
    );
};

export default OrcamentosPage;
