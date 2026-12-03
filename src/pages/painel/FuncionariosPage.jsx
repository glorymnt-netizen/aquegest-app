import React, { useCallback, useEffect, useState } from 'react';
import { Helmet } from 'react-helmet';
import { ChevronDown, ChevronRight, Pencil, Plus } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import { useAuth } from '@/contexts/AuthContext';
import AppShell from '@/components/AppShell';
import { Botao, Campo, Entrada, Erro, Esqueleto, Etiqueta, Modal, Selecao, SemPermissao, Tabela, TituloPagina, Vazio } from '@/components/painel/Ui';
import { GRUPOS_PERMISSAO, PERMISSOES_COMPLETAS, PERMISSOES_FUNCIONARIO_PADRAO } from '@/lib/permissoes';
import { dataBR, notificar, registrarLog } from '@/lib/orcamentos';

const PAPEIS = [
    { valor: 'admin', rotulo: 'Administrador da empresa' },
    { valor: 'gerente', rotulo: 'Gerente' },
    { valor: 'funcionario', rotulo: 'Funcionário' },
];

const padraoFuncionario = () => JSON.parse(JSON.stringify(PERMISSOES_FUNCIONARIO_PADRAO));
const temAlgumAcesso = (perm) => !!perm && typeof perm === 'object'
    && Object.values(perm).some((m) => m === true || (m && typeof m === 'object' && Object.values(m).some((v) => v === true)));

const GrupoPermissao = ({ grupo, permissoes, onChange, disabled }) => {
    const [aberto, setAberto] = useState(true);
    const mod = permissoes[grupo.modulo] || {};
    const totalAcoes = grupo.acoes.length;
    const marcadas = grupo.acoes.filter((a) => !!mod[a.chave]).length;

    const marcarTodos = (val) => {
        const novo = { ...mod };
        grupo.acoes.forEach((a) => { novo[a.chave] = val; });
        onChange(grupo.modulo, novo);
    };

    return (
        <div className="rounded-lg border border-border">
            <button
                type="button"
                className="flex w-full items-center justify-between px-4 py-3 text-sm font-medium"
                onClick={() => setAberto((v) => !v)}
            >
                <span className="flex items-center gap-2">
                    {aberto ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                    {grupo.titulo}
                </span>
                <span className="text-xs text-muted-foreground">{marcadas}/{totalAcoes}</span>
            </button>
            {aberto && (
                <div className="border-t border-border px-4 pb-4 pt-3">
                    <div className="mb-2 flex gap-3">
                        <button type="button" className="text-xs text-primary hover:underline" onClick={() => marcarTodos(true)} disabled={disabled}>Marcar todos</button>
                        <button type="button" className="text-xs text-muted-foreground hover:underline" onClick={() => marcarTodos(false)} disabled={disabled}>Desmarcar todos</button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                        {grupo.acoes.map((acao) => (
                            <label key={acao.chave} className="flex items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    className="h-4 w-4 rounded border-input"
                                    checked={!!mod[acao.chave]}
                                    disabled={disabled}
                                    onChange={(e) => {
                                        onChange(grupo.modulo, { ...mod, [acao.chave]: e.target.checked });
                                    }}
                                />
                                {acao.rotulo}
                            </label>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

const FuncionariosPage = () => {
    const { empresa, user, podeGerenciar, temPermissao } = useAuth();
    const empresaId = empresa?.id || user?.empresa || null;
    const [lista, setLista] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState('');
    const [form, setForm] = useState(null);
    const [salvando, setSalvando] = useState(false);

    const podeVisualizar = temPermissao('funcionarios.visualizar');
    const podeCriar = temPermissao('funcionarios.criar');
    const podeEditar = temPermissao('funcionarios.editar');
    const podeAlterarPermissoes = temPermissao('funcionarios.permissoes');

    const carregar = useCallback(async () => {
        if (!empresaId) return;
        setCarregando(true);
        try {
            setLista(await pb.collection('users').getFullList({ filter: `empresa = "${empresaId}"`, sort: 'nome' }));
        } catch (_) {
            setErro('Não foi possível carregar os usuários da empresa.');
        } finally {
            setCarregando(false);
        }
    }, [empresaId]);

    useEffect(() => { carregar(); }, [carregar]);

    const novo = () =>
        setForm({
            nome: '', email: '', telefone: '', cargo: '', papel: 'funcionario',
            ativo: true, senha: '', foto_url: '',
            permissoes: padraoFuncionario(),
        });

    const salvar = async (e) => {
        e.preventDefault();
        setSalvando(true);
        setErro('');
        try {
            const base = {
                nome: form.nome,
                telefone: form.telefone,
                cargo: form.cargo,
                papel: form.papel,
                ativo: !!form.ativo,
                foto_url: form.foto_url,
                permissoes: form.papel === 'admin' || form.papel === 'gerente' ? PERMISSOES_COMPLETAS : (form.permissoes || {}),
                empresa: empresaId,
            };
            if (form.id) {
                if (!podeEditar) { setErro('Você não possui permissão para realizar esta ação.'); setSalvando(false); return; }
                const extra = {};
                if (form.senha) {
                    if (form.senha.length < 8) {
                        setErro('A nova senha precisa ter no mínimo 8 caracteres.');
                        setSalvando(false);
                        return;
                    }
                    Object.assign(extra, { password: form.senha, passwordConfirm: form.senha, troca_senha: true });
                }
                await pb.collection('users').update(form.id, { ...base, ...extra });
            } else {
                if (!podeCriar) { setErro('Você não possui permissão para realizar esta ação.'); setSalvando(false); return; }
                if ((form.senha || '').length < 8) {
                    setErro('Defina uma senha inicial com no mínimo 8 caracteres.');
                    setSalvando(false);
                    return;
                }
                await pb.collection('users').create({
                    ...base,
                    email: form.email,
                    emailVisibility: true,
                    verified: true,
                    password: form.senha,
                    passwordConfirm: form.senha,
                    troca_senha: true,
                });
                await notificar(empresaId, 'novo_usuario', 'Novo usuário cadastrado', `${form.nome} (${form.email}) foi adicionado à equipe.`);
            }
            await registrarLog(empresaId, form.id ? 'usuario_atualizado' : 'usuario_criado', form.nome);
            setForm(null);
            await carregar();
        } catch (err) {
            setErro(err?.response?.message || 'Erro ao salvar o usuário. O e-mail pode já estar em uso.');
        } finally {
            setSalvando(false);
        }
    };

    const campo = (chave) => ({
        value: form?.[chave] ?? '',
        onChange: (e) => setForm((f) => ({ ...f, [chave]: e.target.value })),
    });

    if (!podeVisualizar) {
        return (
            <AppShell>
                <TituloPagina titulo="Funcionários" />
                <SemPermissao />
            </AppShell>
        );
    }

    return (
        <AppShell>
            <Helmet>
                <title>Funcionários | AquaGest</title>
                <meta name="description" content="Cadastro de funcionários, cargos e permissões da empresa de perfuração de poços." />
            </Helmet>

            <TituloPagina
                titulo="Funcionários"
                descricao="Defina cargos, permissões e acesso da equipe ao painel da empresa."
                acoes={podeCriar ? <Botao onClick={novo}><Plus className="h-4 w-4" /> Novo funcionário</Botao> : null}
            />

            <Erro mensagem={erro} />

            {carregando ? (
                <Esqueleto linhas={5} />
            ) : lista.length === 0 ? (
                <Vazio titulo="Nenhum funcionário cadastrado" descricao="Adicione integrantes da equipe para que possam emitir orçamentos." />
            ) : (
                <Tabela cabecalho={['Funcionário', 'Cargo', 'Perfil', 'Contato', 'Situação', 'Desde', 'Ações']}>
                    {lista.map((u) => (
                        <tr key={u.id} className="hover:bg-muted/40">
                            <td className="px-4 py-3">
                                <div className="flex items-center gap-3">
                                    {u.foto_url ? (
                                        <img src={u.foto_url} alt={u.nome || u.email} className="h-9 w-9 rounded-full object-cover" />
                                    ) : (
                                        <span className="grid h-9 w-9 place-items-center rounded-full bg-primary/10 text-xs font-medium text-primary">
                                            {(u.nome || u.email || '?').slice(0, 2).toUpperCase()}
                                        </span>
                                    )}
                                    <div>
                                        <p className="font-medium text-foreground">{u.nome || '—'}</p>
                                        <p className="text-xs text-muted-foreground">{u.email}</p>
                                    </div>
                                </div>
                            </td>
                            <td className="px-4 py-3 text-muted-foreground">{u.cargo || '—'}</td>
                            <td className="px-4 py-3 text-muted-foreground">{PAPEIS.find((p) => p.valor === u.papel)?.rotulo || u.papel}</td>
                            <td className="px-4 py-3 text-muted-foreground">{u.telefone || '—'}</td>
                            <td className="px-4 py-3">
                                <Etiqueta classe={u.ativo ? 'bg-emerald-100 text-emerald-800' : 'bg-muted text-muted-foreground'}>{u.ativo ? 'Ativo' : 'Inativo'}</Etiqueta>
                            </td>
                            <td className="px-4 py-3 text-muted-foreground">{dataBR(u.created)}</td>
                            <td className="px-4 py-3">
                                {podeEditar && (
                                    <button type="button" onClick={() => setForm({ ...u, papel: PAPEIS.some((p) => p.valor === u.papel) ? u.papel : 'funcionario', permissoes: u.papel === 'funcionario' && temAlgumAcesso(u.permissoes) ? u.permissoes : padraoFuncionario() })} title="Editar" className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-primary">
                                        <Pencil className="h-4 w-4" />
                                    </button>
                                )}
                            </td>
                        </tr>
                    ))}
                </Tabela>
            )}

            <Modal aberto={!!form} titulo={form?.id ? 'Editar funcionário' : 'Novo funcionário'} onFechar={() => setForm(null)}>
                <form onSubmit={salvar} className="space-y-6">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Campo rotulo="Nome completo" className="sm:col-span-2"><Entrada required {...campo('nome')} /></Campo>
                        <Campo rotulo="E-mail de acesso">
                            <Entrada type="email" required disabled={!!form?.id} {...campo('email')} />
                        </Campo>
                        <Campo
                            rotulo={form?.id ? 'Nova senha (opcional)' : 'Senha inicial'}
                            dica={form?.id ? 'Preencha só se quiser redefinir a senha deste usuário' : 'Mínimo de 8 caracteres — o usuário deverá trocar no 1º acesso'}
                        >
                            <Entrada type="password" autoComplete="new-password" value={form?.senha || ''} onChange={(e) => setForm((f) => ({ ...f, senha: e.target.value }))} />
                        </Campo>
                        <Campo rotulo="Telefone"><Entrada {...campo('telefone')} /></Campo>
                        <Campo rotulo="Cargo"><Entrada {...campo('cargo')} /></Campo>
                        <Campo rotulo="Perfil de acesso">
                            <Selecao
                                value={form?.papel || 'funcionario'}
                                onChange={(e) => {
                                    const papel = e.target.value;
                                    // Ao escolher Funcionário, já vem marcado o que um funcionário costuma usar
                                    setForm((f) => ({ ...f, papel, permissoes: papel === 'funcionario' ? padraoFuncionario() : f.permissoes }));
                                }}
                            >
                                {PAPEIS.map((p) => <option key={p.valor} value={p.valor}>{p.rotulo}</option>)}
                            </Selecao>
                        </Campo>
                        <Campo rotulo="URL da foto"><Entrada {...campo('foto_url')} placeholder="https://" /></Campo>
                        <label className="flex items-center gap-2 text-sm sm:col-span-2">
                            <input type="checkbox" checked={!!form?.ativo} onChange={(e) => setForm((f) => ({ ...f, ativo: e.target.checked }))} className="h-4 w-4 rounded border-input" />
                            Usuário ativo
                        </label>
                    </div>

                    {/* Permissões detalhadas — apenas para funcionários */}
                    {form?.papel === 'funcionario' && (
                        <div>
                            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                Permissões detalhadas
                                {podeAlterarPermissoes && (
                                    <button type="button" onClick={() => setForm((f) => ({ ...f, permissoes: padraoFuncionario() }))} className="ml-2 normal-case tracking-normal text-primary underline">
                                        voltar ao padrão de funcionário
                                    </button>
                                )}
                                {!podeAlterarPermissoes && <span className="ml-2 text-destructive">(você não pode alterar permissões)</span>}
                            </p>
                            <div className="space-y-2">
                                {GRUPOS_PERMISSAO.map((grupo) => (
                                    <GrupoPermissao
                                        key={grupo.modulo}
                                        grupo={grupo}
                                        permissoes={form?.permissoes || {}}
                                        disabled={!podeAlterarPermissoes}
                                        onChange={(modulo, novasPerm) =>
                                            setForm((f) => ({ ...f, permissoes: { ...f.permissoes, [modulo]: novasPerm } }))
                                        }
                                    />
                                ))}
                            </div>
                        </div>
                    )}

                    {form?.papel === 'admin' && (
                        <p className="rounded-lg bg-primary/5 px-4 py-3 text-sm text-primary">
                            Administradores possuem acesso completo à empresa automaticamente.
                        </p>
                    )}
                    {form?.papel === 'gerente' && (
                        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
                            Gerentes possuem quase todas as permissões, exceto excluir funcionários, alterar permissões e regras de preço.
                        </p>
                    )}

                    <div className="flex justify-end gap-2">
                        <Botao variante="secundario" onClick={() => setForm(null)}>Cancelar</Botao>
                        <Botao type="submit" disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar'}</Botao>
                    </div>
                </form>
            </Modal>
        </AppShell>
    );
};

export default FuncionariosPage;
