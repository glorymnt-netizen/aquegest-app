import { CATALOGO_PADRAO } from '@/lib/configuracaoInicial';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Download, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import { useAuth } from '@/contexts/AuthContext';
import { SemPermissao } from '@/components/painel/Ui';
import AppShell from '@/components/AppShell';
import { AreaTexto, Botao, Campo, Entrada, Erro, Esqueleto, Etiqueta, Modal, Selecao, Tabela, TituloPagina, Vazio } from '@/components/painel/Ui';
import { baixarArquivo, lerCSV, moeda, numeroCSV, paraCSV, registrarLog } from '@/lib/orcamentos';

const ROTULOS = { produto: 'Produto', bomba: 'Bomba', servico: 'Serviço' };

const ItensPage = ({ tipos, titulo, descricao }) => {
    const { empresa, user, temPermissao } = useAuth();
    const empresaId = empresa?.id || user?.empresa || null;
    const moduloPerm = (tipos || []).includes('bomba') ? 'bombas' : 'produtos';
    const podeVisualizar = temPermissao(`${moduloPerm}.visualizar`);
    const podeCriar = temPermissao(`${moduloPerm}.criar`);
    const podeEditar = temPermissao(`${moduloPerm}.editar`);
    const podeExcluir = temPermissao(`${moduloPerm}.excluir`);
    const podePreco = temPermissao(`${moduloPerm}.preco`);
    const podeVerPreco = podePreco || temPermissao('orcamentos.valores');
    const podeImportar = temPermissao('catalogo.importar') && podeCriar;
    const podeExportar = temPermissao('catalogo.exportar');
    const [lista, setLista] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState('');
    const arquivoRef = useRef(null);
    const [busca, setBusca] = useState('');
    const [filtroTipo, setFiltroTipo] = useState('todos');
    const [form, setForm] = useState(null);
    const [salvando, setSalvando] = useState(false);

    const filtroTipos = tipos.map((t) => `tipo = "${t}"`).join(' || ');

    const carregar = useCallback(async () => {
        if (!empresaId) return;
        setCarregando(true);
        try {
            const dados = await pb.collection('itens').getFullList({
                filter: `empresa = "${empresaId}" && (${filtroTipos})`,
                sort: 'nome',
            });
            setLista(dados);
        } catch (_) {
            setErro('Não foi possível carregar os itens.');
        } finally {
            setCarregando(false);
        }
    }, [empresaId, filtroTipos]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    const filtrados = useMemo(() => {
        const t = busca.trim().toLowerCase();
        return lista.filter((i) => {
            const casa = !t || [i.nome, i.codigo, i.categoria].some((v) => (v || '').toLowerCase().includes(t));
            return casa && (filtroTipo === 'todos' || i.tipo === filtroTipo);
        });
    }, [lista, busca, filtroTipo]);

    const novo = () => setForm({ tipo: tipos[0], nome: '', categoria: '', codigo: '', preco: '', unidade: 'un', descricao: '', imagem_url: '', ativo: true });

    const salvar = async (e) => {
        e.preventDefault();
        setSalvando(true);
        setErro('');
        try {
            const dados = {
                empresa: empresaId,
                tipo: form.tipo,
                nome: form.nome,
                categoria: form.categoria,
                codigo: form.codigo,
                preco: Number(form.preco || 0),
                unidade: form.unidade,
                descricao: form.descricao,
                imagem_url: form.imagem_url,
                ativo: !!form.ativo,
            };
            if (form.id) await pb.collection('itens').update(form.id, dados);
            else await pb.collection('itens').create(dados);
            await registrarLog(empresaId, form.id ? 'item_atualizado' : 'item_criado', form.nome);
            setForm(null);
            await carregar();
        } catch (_) {
            setErro('Erro ao salvar o item.');
        } finally {
            setSalvando(false);
        }
    };

    const excluir = async (item) => {
        if (!window.confirm(`Excluir "${item.nome}"?`)) return;
        try {
            await pb.collection('itens').delete(item.id);
            await registrarLog(empresaId, 'item_excluido', item.nome);
            await carregar();
        } catch (_) {
            setErro('Não foi possível excluir o item.');
        }
    };

    const exportar = () =>
        baixarArquivo(
            `${(tipos || []).includes('bomba') ? 'bombas' : 'produtos-servicos'}.csv`,
            paraCSV(
                [
                    { titulo: 'tipo', valor: (i) => i.tipo },
                    { titulo: 'nome', valor: (i) => i.nome },
                    { titulo: 'categoria', valor: (i) => i.categoria },
                    { titulo: 'codigo', valor: (i) => i.codigo },
                    { titulo: 'unidade', valor: (i) => i.unidade },
                    { titulo: 'preco', valor: (i) => Number(i.preco || 0).toFixed(2).replace('.', ',') },
                    { titulo: 'descricao', valor: (i) => i.descricao },
                    { titulo: 'ativo', valor: (i) => (i.ativo ? 'sim' : 'nao') },
                ],
                filtrados,
            ),
        );

    const adicionarCatalogo = async () => {
        setErro('');
        try {
            const todos = await pb.collection('itens').getFullList({ filter: pb.filter('empresa = {:e}', { e: empresaId }) });
            const existentes = new Set(todos.map((i) => String(i.nome || '').trim().toLowerCase()));
            const faltando = CATALOGO_PADRAO.filter((i) => tipos.includes(i.tipo) && !existentes.has(i.nome.toLowerCase()));
            if (!faltando.length) { window.alert('Todos os itens do catálogo básico já estão cadastrados.'); return; }
            if (!window.confirm(`Adicionar ${faltando.length} itens do catálogo básico (${faltando.slice(0, 3).map((i) => i.nome).join(', ')}...)? Os preços são de exemplo e podem ser editados depois. Nada do que já existe é alterado.`)) return;
            for (const item of faltando) {
                // eslint-disable-next-line no-await-in-loop
                await pb.collection('itens').create({ ...item, empresa: empresaId, codigo: '', imagem_url: '', ativo: true });
            }
            await registrarLog(empresaId, 'itens_importados', `${faltando.length} itens do catálogo básico`);
            await carregar();
        } catch (_) {
            setErro('Não foi possível adicionar o catálogo básico.');
        }
    };

    const importar = async (arquivo) => {
        setErro('');
        try {
            const linhas = lerCSV(await arquivo.text());
            if (!linhas.length) { setErro('Arquivo CSV vazio ou sem dados.'); return; }
            let criados = 0;
            for (const l of linhas) {
                if (!l.nome) continue;
                const tipoLido = String(l.tipo || '').toLowerCase().replace('ç', 'c');
                const tipo = tipos.includes(tipoLido) ? tipoLido : tipos[0];
                // eslint-disable-next-line no-await-in-loop
                await pb.collection('itens').create({
                    empresa: empresaId,
                    tipo,
                    nome: l.nome,
                    categoria: l.categoria || '',
                    codigo: l.codigo || '',
                    preco: numeroCSV(l.preco || l.valor_venda || l.valor),
                    unidade: l.unidade || 'un',
                    descricao: l.descricao || l.especificacoes || '',
                    imagem_url: '',
                    ativo: !/^(nao|não|0|false|inativo)$/i.test(l.ativo || l.status || ''),
                });
                criados += 1;
            }
            await registrarLog(empresaId, 'itens_importados', `${criados} itens`);
            window.alert(`${criados} itens importados com sucesso.`);
            await carregar();
        } catch (_) {
            setErro('Não foi possível importar o arquivo. Use um CSV com cabeçalho (tipo, nome, categoria, unidade, preco...).');
        }
    };

    const campo = (chave) => ({
        value: form?.[chave] ?? '',
        onChange: (e) => setForm((f) => ({ ...f, [chave]: e.target.value })),
    });

    if (!podeVisualizar) return (<AppShell><TituloPagina titulo={titulo} /><SemPermissao /></AppShell>);
    return (
        <AppShell>
            <Helmet>
                <title>{titulo} | AquaGest</title>
                <meta name="description" content={descricao} />
            </Helmet>

            <TituloPagina
                titulo={titulo}
                descricao={descricao}
                acoes={
                    <>
                        {podeExportar && <Botao variante="secundario" onClick={exportar}><Download className="h-4 w-4" /> Exportar CSV</Botao>}
                        {podeImportar && <Botao variante="secundario" onClick={() => arquivoRef.current?.click()}><Upload className="h-4 w-4" /> Importar CSV</Botao>}
                        {podeImportar && <Botao variante="secundario" onClick={adicionarCatalogo}><Plus className="h-4 w-4" /> Catálogo básico</Botao>}
                        <input ref={arquivoRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importar(f); e.target.value = ''; }} />
                        {podeCriar && <Botao onClick={novo}><Plus className="h-4 w-4" /> Novo cadastro</Botao>}
                    </>
                }
            />

            <Erro mensagem={erro} />

            <div className="mb-5 flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Entrada value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome, código ou categoria" className="pl-9" />
                </div>
                {tipos.length > 1 && (
                    <Selecao value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value)} className="sm:w-48">
                        <option value="todos">Todos os tipos</option>
                        {tipos.map((t) => <option key={t} value={t}>{ROTULOS[t]}</option>)}
                    </Selecao>
                )}
            </div>

            {carregando ? (
                <Esqueleto linhas={6} />
            ) : filtrados.length === 0 ? (
                <Vazio titulo="Nenhum registro encontrado" descricao="Cadastre itens para utilizá-los nos orçamentos." acao={podeCriar ? <Botao onClick={novo}><Plus className="h-4 w-4" /> Novo cadastro</Botao> : null} />
            ) : (
                <Tabela cabecalho={['Item', 'Tipo', 'Categoria', 'Preço', 'Unidade', 'Situação', 'Ações']}>
                    {filtrados.map((i) => (
                        <tr key={i.id} className="hover:bg-muted/40">
                            <td className="px-4 py-3">
                                <div className="flex items-center gap-3">
                                    {i.imagem_url ? (
                                        <img src={i.imagem_url} alt={i.nome} className="h-10 w-10 rounded-md object-cover" />
                                    ) : (
                                        <span className="grid h-10 w-10 place-items-center rounded-md bg-muted text-xs text-muted-foreground">{(i.nome || '?').slice(0, 2).toUpperCase()}</span>
                                    )}
                                    <div>
                                        <p className="font-medium text-foreground">{i.nome}</p>
                                        <p className="text-xs text-muted-foreground">{i.codigo || '—'}</p>
                                    </div>
                                </div>
                            </td>
                            <td className="px-4 py-3 text-muted-foreground">{ROTULOS[i.tipo]}</td>
                            <td className="px-4 py-3 text-muted-foreground">{i.categoria || '—'}</td>
                            <td className="px-4 py-3 font-num">{podeVerPreco ? moeda(i.preco) : '***'}</td>
                            <td className="px-4 py-3 text-muted-foreground">{i.unidade || '—'}</td>
                            <td className="px-4 py-3">
                                <Etiqueta classe={i.ativo ? 'bg-emerald-100 text-emerald-800' : 'bg-muted text-muted-foreground'}>{i.ativo ? 'Ativo' : 'Inativo'}</Etiqueta>
                            </td>
                            <td className="px-4 py-3">
                                <div className="flex items-center gap-1">
                                    {podeEditar && <button type="button" onClick={() => setForm({ ...i, preco: i.preco })} title="Editar" className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-primary">
                                        <Pencil className="h-4 w-4" />
                                    </button>}
                                    {podeExcluir && <button type="button" onClick={() => excluir(i)} title="Excluir" className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-destructive">
                                        <Trash2 className="h-4 w-4" />
                                    </button>}
                                </div>
                            </td>
                        </tr>
                    ))}
                </Tabela>
            )}

            <Modal aberto={!!form} titulo={form?.id ? 'Editar cadastro' : 'Novo cadastro'} onFechar={() => setForm(null)}>
                <form onSubmit={salvar} className="grid gap-4 sm:grid-cols-2">
                    <Campo rotulo="Tipo">
                        <Selecao {...campo('tipo')}>
                            {tipos.map((t) => <option key={t} value={t}>{ROTULOS[t]}</option>)}
                        </Selecao>
                    </Campo>
                    <Campo rotulo="Código"><Entrada {...campo('codigo')} /></Campo>
                    <Campo rotulo="Nome" className="sm:col-span-2"><Entrada required {...campo('nome')} /></Campo>
                    <Campo rotulo="Categoria"><Entrada {...campo('categoria')} /></Campo>
                    <Campo rotulo="Unidade" dica="m, un, sc, h..."><Entrada {...campo('unidade')} /></Campo>
                    <Campo rotulo="Preço (R$)" dica={podePreco ? undefined : 'Sem permissão para alterar preços'}><Entrada type="number" step="0.01" min="0" disabled={!podePreco} {...campo('preco')} /></Campo>
                    <Campo rotulo="URL da imagem"><Entrada {...campo('imagem_url')} placeholder="https://" /></Campo>
                    <Campo rotulo="Descrição" className="sm:col-span-2"><AreaTexto {...campo('descricao')} /></Campo>
                    <label className="flex items-center gap-2 text-sm sm:col-span-2">
                        <input type="checkbox" checked={!!form?.ativo} onChange={(e) => setForm((f) => ({ ...f, ativo: e.target.checked }))} className="h-4 w-4 rounded border-input" />
                        Item ativo e disponível para orçamentos
                    </label>
                    <div className="flex justify-end gap-2 sm:col-span-2">
                        <Botao variante="secundario" onClick={() => setForm(null)}>Cancelar</Botao>
                        <Botao type="submit" disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar'}</Botao>
                    </div>
                </form>
            </Modal>
        </AppShell>
    );
};

export default ItensPage;
