import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Helmet } from 'react-helmet';
import { useSearchParams } from 'react-router-dom';
import { Download, History, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import { useAuth } from '@/contexts/AuthContext';
import AppShell from '@/components/AppShell';
import { AreaTexto, Botao, Campo, Entrada, Erro, Esqueleto, Modal, Selecao, Tabela, TituloPagina, Vazio } from '@/components/painel/Ui';
import { baixarArquivo, dataBR, lerCSV, moeda, paraCSV, registrarLog } from '@/lib/orcamentos';
import { SemPermissao } from '@/components/painel/Ui';

const UFS = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];

const vazio = {
    nome: '', documento: '', telefone: '', whatsapp: '', email: '',
    cep: '', endereco: '', cidade: '', estado: 'GO', observacoes: '',
};

const ClientesPage = () => {
    const { empresa, user, temPermissao } = useAuth();
    const empresaId = empresa?.id || user?.empresa || null;
    const arquivoRef = useRef(null);
    const podeVisualizar = temPermissao('clientes.visualizar');
    const podeCriar = temPermissao('clientes.criar');
    const podeEditar = temPermissao('clientes.editar');
    const podeExcluir = temPermissao('clientes.excluir');
    const podeExportar = temPermissao('clientes.exportar');
    const [lista, setLista] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState('');
    const [busca, setBusca] = useState('');
    const [filtroUF, setFiltroUF] = useState('todos');
    const [parametros] = useSearchParams();
    const [form, setForm] = useState(() => (parametros.get('novo') === '1' ? { ...vazio } : null));
    const [salvando, setSalvando] = useState(false);
    const [historico, setHistorico] = useState(null);

    const carregar = useCallback(async () => {
        if (!empresaId) {
            setCarregando(false);
            setErro('Seu usuário não está vinculado a nenhuma empresa. Peça ao administrador para vincular sua conta a uma empresa.');
            return;
        }
        setCarregando(true);
        try {
            const dados = await pb.collection('clientes').getFullList({
                filter: `empresa = "${empresaId}" && excluido != true`,
                sort: 'nome',
            });
            setLista(dados);
        } catch (err) {
            if (err?.status === 0) return;
            setErro('Não foi possível carregar os clientes.');
        } finally {
            setCarregando(false);
        }
    }, [empresaId]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    const filtrados = useMemo(() => {
        const t = busca.trim().toLowerCase();
        return lista.filter((c) => {
            const casaBusca = !t || [c.nome, c.documento, c.telefone, c.email, c.cidade].some((v) => (v || '').toLowerCase().includes(t));
            const casaUF = filtroUF === 'todos' || c.estado === filtroUF;
            return casaBusca && casaUF;
        });
    }, [lista, busca, filtroUF]);

    const salvar = async (e) => {
        e.preventDefault();
        if (salvando) return;
        if (!empresaId) {
            setErro('Não é possível salvar: seu usuário não está vinculado a nenhuma empresa.');
            return;
        }
        if (!pb.authStore.isValid) {
            setErro('Sua sessão expirou. Entre novamente para salvar o cliente.');
            return;
        }
        setSalvando(true);
        setErro('');
        try {
            const CAMPOS = ['nome','documento','telefone','whatsapp','email','cep','endereco','cidade','estado','observacoes'];
            const dados = { empresa: empresaId, excluido: false };
            CAMPOS.forEach((c) => { dados[c] = form[c] ?? ''; });
            if (form.id) {
                await pb.collection('clientes').update(form.id, dados, { requestKey: `update-cliente-${form.id}` });
                await registrarLog(empresaId, 'cliente_atualizado', form.nome);
            } else {
                await pb.collection('clientes').create(dados, { requestKey: `create-cliente-${Date.now()}` });
                await registrarLog(empresaId, 'cliente_criado', form.nome);
            }
            setForm(null);
            await carregar();
        } catch (err) {
            if (err?.status === 0) return; // requisição cancelada (auto-cancel SDK), ignorar
            if (err?.status === 400 && err?.response?.data) {
                const campos = Object.entries(err.response.data)
                    .map(([k, v]) => `${k}: ${v?.message || v}`)
                    .join('; ');
                setErro(`Erro de validação — ${campos}`);
            } else if (err?.status === 403) {
                setErro('Permissão negada pelo servidor para criar clientes nesta empresa.');
            } else if (err?.status === 401) {
                setErro('Sessão expirada. Faça login novamente.');
            } else {
                setErro(`Não foi possível salvar o cliente — ${err?.message || 'erro desconhecido'}${err?.status ? ` (HTTP ${err.status})` : ''}.`);
            }
        } finally {
            setSalvando(false);
        }
    };

    const excluir = async (cliente) => {
        if (!window.confirm(`Excluir o cliente ${cliente.nome}? O registro fica arquivado no histórico.`)) return;
        try {
            await pb.collection('clientes').update(cliente.id, { excluido: true });
            await registrarLog(empresaId, 'cliente_excluido', cliente.nome);
            await carregar();
        } catch (_) {
            setErro('Não foi possível excluir o cliente.');
        }
    };

    const verHistorico = async (cliente) => {
        setHistorico({ cliente, orcamentos: null });
        try {
            const orc = await pb.collection('orcamentos').getFullList({
                filter: `empresa = "${empresaId}" && cliente = "${cliente.id}"`,
                sort: '-created',
            });
            setHistorico({ cliente, orcamentos: orc });
        } catch (_) {
            setHistorico({ cliente, orcamentos: [] });
        }
    };

    const importar = async (arquivo) => {
        setErro('');
        try {
            const linhas = lerCSV(await arquivo.text());
            if (!linhas.length) { setErro('Arquivo CSV vazio ou sem dados.'); return; }
            let criados = 0;
            for (const r of linhas) {
                const nome = r.nome || r.cliente;
                if (!nome) continue;
                // eslint-disable-next-line no-await-in-loop
                await pb.collection('clientes').create({
                    empresa: empresaId,
                    nome,
                    documento: r.cpf_cnpj || r.documento || r.cpf || r.cnpj || '',
                    telefone: r.telefone || '',
                    whatsapp: r.whatsapp || '',
                    email: r.e_mail || r.email || '',
                    cep: r.cep || '',
                    endereco: r.endereco || '',
                    cidade: r.cidade || '',
                    estado: (r.uf || r.estado || '').toUpperCase().slice(0, 2),
                    observacoes: r.observacoes || '',
                    excluido: false,
                });
                criados += 1;
            }
            await registrarLog(empresaId, 'clientes_importados', `${criados} clientes`);
            window.alert(`${criados} clientes importados com sucesso.`);
            await carregar();
        } catch (_) {
            setErro('Não foi possível importar o arquivo. Use um CSV com cabeçalho (Nome, CPF/CNPJ, Telefone, WhatsApp, E-mail, Cidade, UF).');
        }
    };

    const exportar = () => {
        const csv = paraCSV(
            [
                { titulo: 'Nome', valor: (c) => c.nome },
                { titulo: 'CPF/CNPJ', valor: (c) => c.documento },
                { titulo: 'Telefone', valor: (c) => c.telefone },
                { titulo: 'WhatsApp', valor: (c) => c.whatsapp },
                { titulo: 'E-mail', valor: (c) => c.email },
                { titulo: 'Cidade', valor: (c) => c.cidade },
                { titulo: 'UF', valor: (c) => c.estado },
            ],
            filtrados,
        );
        baixarArquivo('clientes.csv', csv);
    };

    const campo = (chave) => ({
        value: form?.[chave] ?? '',
        onChange: (e) => setForm((f) => ({ ...f, [chave]: e.target.value })),
    });

    if (!podeVisualizar) {
        return (
            <AppShell>
                <TituloPagina titulo="Clientes" />
                <SemPermissao />
            </AppShell>
        );
    }

    return (
        <AppShell>
            <Helmet>
                <title>Clientes | AquaGest</title>
                <meta name="description" content="Cadastro, busca, histórico e exportação de clientes da sua empresa de poços artesianos." />
            </Helmet>

            <TituloPagina
                titulo="Clientes"
                descricao="Cadastre proprietários, fazendas e condomínios atendidos pela empresa."
                acoes={
                    <>
                        {podeCriar && podeExportar && (
                            <>
                                <Botao variante="secundario" onClick={() => arquivoRef.current?.click()}><Upload className="h-4 w-4" /> Importar CSV</Botao>
                                <input ref={arquivoRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importar(f); e.target.value = ''; }} />
                            </>
                        )}
                        {podeExportar && <Botao variante="secundario" onClick={exportar}><Download className="h-4 w-4" /> Exportar CSV</Botao>}
                        {podeCriar && <Botao onClick={() => setForm({ ...vazio })}><Plus className="h-4 w-4" /> Novo cliente</Botao>}
                    </>
                }
            />

            <Erro mensagem={erro} />

            <div className="mb-5 flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Entrada value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome, documento, telefone ou cidade" className="pl-9" />
                </div>
                <Selecao value={filtroUF} onChange={(e) => setFiltroUF(e.target.value)} className="sm:w-40">
                    <option value="todos">Todos os estados</option>
                    {UFS.map((uf) => (
                        <option key={uf} value={uf}>{uf}</option>
                    ))}
                </Selecao>
            </div>

            {carregando ? (
                <Esqueleto linhas={6} />
            ) : filtrados.length === 0 ? (
                <Vazio
                    titulo="Nenhum cliente encontrado"
                    descricao="Cadastre o primeiro cliente para começar a emitir orçamentos."
                    acao={<Botao onClick={() => setForm({ ...vazio })}><Plus className="h-4 w-4" /> Novo cliente</Botao>}
                />
            ) : (
                <Tabela cabecalho={['Cliente', 'Contato', 'Cidade/UF', 'Cadastro', 'Ações']}>
                    {filtrados.map((c) => (
                        <tr key={c.id} className="hover:bg-muted/40">
                            <td className="px-4 py-3">
                                <p className="font-medium text-foreground">{c.nome}</p>
                                <p className="text-xs text-muted-foreground">{c.documento || '—'}</p>
                            </td>
                            <td className="px-4 py-3 text-muted-foreground">
                                <p>{c.telefone || '—'}</p>
                                <p className="text-xs">{c.email || '—'}</p>
                            </td>
                            <td className="px-4 py-3 text-muted-foreground">{c.cidade || '—'}{c.estado ? ` / ${c.estado}` : ''}</td>
                            <td className="px-4 py-3 text-muted-foreground">{dataBR(c.created)}</td>
                            <td className="px-4 py-3">
                                <div className="flex items-center gap-1">
                                    <button type="button" onClick={() => verHistorico(c)} title="Histórico" className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-primary">
                                        <History className="h-4 w-4" />
                                    </button>
                                    {podeEditar && <button type="button" onClick={() => setForm({ ...c })} title="Editar" className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-primary">
                                        <Pencil className="h-4 w-4" />
                                    </button>}
                                    {podeExcluir && <button type="button" onClick={() => excluir(c)} title="Excluir" className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-destructive">
                                        <Trash2 className="h-4 w-4" />
                                    </button>}
                                </div>
                            </td>
                        </tr>
                    ))}
                </Tabela>
            )}

            <Modal aberto={!!form} titulo={form?.id ? 'Editar cliente' : 'Novo cliente'} onFechar={() => setForm(null)}>
                <form onSubmit={salvar} className="grid gap-4 sm:grid-cols-2">
                    <Campo rotulo="Nome / Razão social" className="sm:col-span-2">
                        <Entrada required {...campo('nome')} />
                    </Campo>
                    <Campo rotulo="CPF / CNPJ"><Entrada {...campo('documento')} /></Campo>
                    <Campo rotulo="Telefone"><Entrada {...campo('telefone')} /></Campo>
                    <Campo rotulo="WhatsApp" dica="Somente números com DDI e DDD"><Entrada {...campo('whatsapp')} placeholder="5562999999999" /></Campo>
                    <Campo rotulo="E-mail"><Entrada type="email" {...campo('email')} /></Campo>
                    <Campo rotulo="CEP"><Entrada {...campo('cep')} /></Campo>
                    <Campo rotulo="Endereço"><Entrada {...campo('endereco')} /></Campo>
                    <Campo rotulo="Cidade"><Entrada {...campo('cidade')} /></Campo>
                    <Campo rotulo="Estado">
                        <Selecao {...campo('estado')}>
                            {UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
                        </Selecao>
                    </Campo>
                    <Campo rotulo="Observações" className="sm:col-span-2"><AreaTexto {...campo('observacoes')} /></Campo>
                    <div className="flex justify-end gap-2 sm:col-span-2">
                        <Botao variante="secundario" onClick={() => setForm(null)}>Cancelar</Botao>
                        <Botao type="submit" disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar cliente'}</Botao>
                    </div>
                </form>
            </Modal>

            <Modal aberto={!!historico} titulo={`Histórico · ${historico?.cliente?.nome || ''}`} onFechar={() => setHistorico(null)}>
                {!historico?.orcamentos ? (
                    <Esqueleto linhas={3} />
                ) : historico.orcamentos.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Este cliente ainda não possui orçamentos.</p>
                ) : (
                    <ul className="divide-y divide-border">
                        {historico.orcamentos.map((o) => (
                            <li key={o.id} className="flex items-center justify-between py-3 text-sm">
                                <span>
                                    <span className="font-medium">{o.numero}</span>
                                    <span className="ml-2 text-muted-foreground">{dataBR(o.created)}</span>
                                </span>
                                <span className="font-num">{moeda(o.total)}</span>
                            </li>
                        ))}
                    </ul>
                )}
            </Modal>
        </AppShell>
    );
};

export default ClientesPage;
