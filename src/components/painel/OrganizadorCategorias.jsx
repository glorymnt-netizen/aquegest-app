import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Botao, Campo, Entrada, Selecao } from '@/components/painel/Ui';
import { moeda } from '@/lib/orcamentos';

export const subtotalCategoria = (linhas, nome) =>
    linhas
        .filter((l) => (l.categoria || '') === (nome || ''))
        .reduce((s, l) => s + Number(l.quantidade || 0) * Number(l.preco_unitario || 0), 0);

/**
 * Organiza os itens do orçamento por categorias.
 * categorias: [{ nome, ordem }]  ·  linhas: itens com o campo `categoria`
 */
const OrganizadorCategorias = ({ categorias = [], linhas = [], itens = [], onCategorias, onLinhas }) => {
    const [nova, setNova] = useState('');

    const ordenadas = [...categorias].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
    const semCategoria = linhas.filter((l) => !l.categoria);

    const adicionarCategoria = () => {
        const nome = nova.trim();
        if (!nome || categorias.some((c) => c.nome.toLowerCase() === nome.toLowerCase())) return;
        onCategorias([...categorias, { nome, ordem: categorias.length }]);
        setNova('');
    };

    const removerCategoria = (nome) => {
        onCategorias(categorias.filter((c) => c.nome !== nome).map((c, i) => ({ ...c, ordem: i })));
        onLinhas(linhas.map((l) => (l.categoria === nome ? { ...l, categoria: '' } : l)));
    };

    const mover = (nome, delta) => {
        const lista = [...ordenadas];
        const i = lista.findIndex((c) => c.nome === nome);
        const j = i + delta;
        if (i < 0 || j < 0 || j >= lista.length) return;
        [lista[i], lista[j]] = [lista[j], lista[i]];
        onCategorias(lista.map((c, k) => ({ ...c, ordem: k })));
    };

    const adicionarItem = (categoria, itemId) => {
        const item = itens.find((i) => i.id === itemId);
        if (!item) return;
        onLinhas([
            ...linhas,
            {
                item_id: item.id,
                tipo: item.tipo,
                codigo: item.codigo || '',
                nome: item.nome,
                unidade: item.unidade || 'un',
                quantidade: 1,
                preco_unitario: Number(item.preco || 0),
                categoria,
            },
        ]);
    };

    const atualizar = (linha, chave, valor) =>
        onLinhas(linhas.map((l) => (l === linha ? { ...l, [chave]: valor } : l)));

    const remover = (linha) => onLinhas(linhas.filter((l) => l !== linha));

    const mudarCategoriaLinha = (linha, categoria) => atualizar(linha, 'categoria', categoria);

    const Grupo = ({ nome, titulo, acoes }) => {
        const doGrupo = linhas.filter((l) => (l.categoria || '') === (nome || ''));
        return (
            <div className="rounded-xl border border-border bg-card/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-semibold uppercase tracking-wide">{titulo}</h3>
                    <div className="flex items-center gap-2">
                        <span className="font-num text-sm text-primary">{moeda(subtotalCategoria(linhas, nome))}</span>
                        {acoes}
                    </div>
                </div>

                <div className="mt-3 space-y-2">
                    {doGrupo.length === 0 && <p className="text-xs text-muted-foreground">Nenhum item nesta categoria.</p>}
                    {doGrupo.map((l, i) => (
                        <div key={`${l.item_id}-${i}`} className="grid grid-cols-2 items-end gap-3 rounded-lg border border-border bg-background p-3 sm:grid-cols-[1fr_90px_130px_140px_44px]">
                            <div className="col-span-2 sm:col-span-1">
                                <p className="text-sm font-medium">{l.nome}</p>
                                <p className="text-xs text-muted-foreground">{l.codigo ? `${l.codigo} · ` : ''}{l.tipo} · {l.unidade || 'un'}</p>
                            </div>
                            <Campo rotulo="Qtd">
                                <Entrada type="number" min="0" step="0.01" value={l.quantidade} onChange={(e) => atualizar(l, 'quantidade', e.target.value)} />
                            </Campo>
                            <Campo rotulo="Unitário">
                                <Entrada type="number" min="0" step="0.01" value={l.preco_unitario} onChange={(e) => atualizar(l, 'preco_unitario', e.target.value)} />
                            </Campo>
                            <Campo rotulo="Categoria">
                                <Selecao value={l.categoria || ''} onChange={(e) => mudarCategoriaLinha(l, e.target.value)}>
                                    <option value="">Sem categoria</option>
                                    {ordenadas.map((c) => <option key={c.nome} value={c.nome}>{c.nome}</option>)}
                                </Selecao>
                            </Campo>
                            <button type="button" onClick={() => remover(l)} className="mb-1 justify-self-start rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-destructive">
                                <Trash2 className="h-4 w-4" />
                            </button>
                        </div>
                    ))}
                </div>

                {nome !== null && (
                    <Selecao
                        className="mt-3"
                        value=""
                        onChange={(e) => { adicionarItem(nome, e.target.value); e.target.value = ''; }}
                    >
                        <option value="">Adicionar item nesta categoria...</option>
                        {itens.map((i) => (
                            <option key={i.id} value={i.id}>{`${i.tipo} · ${i.nome} · ${moeda(i.preco)}`}</option>
                        ))}
                    </Selecao>
                )}
            </div>
        );
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row">
                <Entrada
                    value={nova}
                    onChange={(e) => setNova(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); adicionarCategoria(); } }}
                    placeholder="Nome da categoria (ex: Perfuração, Revestimento)"
                    className="flex-1"
                />
                <Botao onClick={adicionarCategoria}><Plus className="h-4 w-4" /> Adicionar categoria</Botao>
            </div>

            {ordenadas.length === 0 && (
                <p className="text-sm text-muted-foreground">
                    Nenhuma categoria criada. Crie categorias como Perfuração, Revestimento, Bombas ou Mão de obra para organizar o orçamento.
                </p>
            )}

            {ordenadas.map((c) => (
                <Grupo
                    key={c.nome}
                    nome={c.nome}
                    titulo={c.nome}
                    acoes={
                        <>
                            <button type="button" onClick={() => mover(c.nome, -1)} title="Subir" className="rounded-md p-1.5 text-muted-foreground hover:bg-muted">
                                <ArrowUp className="h-4 w-4" />
                            </button>
                            <button type="button" onClick={() => mover(c.nome, 1)} title="Descer" className="rounded-md p-1.5 text-muted-foreground hover:bg-muted">
                                <ArrowDown className="h-4 w-4" />
                            </button>
                            <button type="button" onClick={() => removerCategoria(c.nome)} title="Remover categoria" className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive">
                                <Trash2 className="h-4 w-4" />
                            </button>
                        </>
                    }
                />
            ))}

            {semCategoria.length > 0 && <Grupo nome="" titulo="Sem categoria" />}
        </div>
    );
};

export default OrganizadorCategorias;
