import React, { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet';
import { CheckCircle2, Eye, EyeOff, History, LogOut, Mail, ShieldCheck } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import { useAuth } from '@/contexts/AuthContext';
import AppShell from '@/components/AppShell';
import { AreaTexto, Botao, Campo, Cartao, Entrada, Erro, Esqueleto, TituloPagina } from '@/components/painel/Ui';
import { dataHoraBR } from '@/lib/orcamentos';

const forca = (s) => {
    let pts = 0;
    if (s.length >= 8) pts++;
    if (s.length >= 12) pts++;
    if (/[A-Z]/.test(s)) pts++;
    if (/[0-9]/.test(s)) pts++;
    if (/[^a-zA-Z0-9]/.test(s)) pts++;
    if (pts <= 1) return { nivel: 1, rotulo: 'Fraca', cor: 'bg-rose-500' };
    if (pts <= 2) return { nivel: 2, rotulo: 'Razoável', cor: 'bg-amber-500' };
    if (pts <= 3) return { nivel: 3, rotulo: 'Boa', cor: 'bg-yellow-500' };
    return { nivel: 4, rotulo: 'Forte', cor: 'bg-emerald-500' };
};

const validar = (s) => {
    if (s.length < 8) return 'A senha deve ter no mínimo 8 caracteres.';
    if (!/[a-zA-Z]/.test(s)) return 'A senha deve conter pelo menos uma letra.';
    if (!/[0-9]/.test(s)) return 'A senha deve conter pelo menos um número.';
    return '';
};

const SegurancaPage = () => {
    const { user, logout } = useAuth();

    const [mostrar, setMostrar] = useState(false);
    const [senhaAtual, setSenhaAtual] = useState('');
    const [novaSenha, setNovaSenha] = useState('');
    const [confirmar, setConfirmar] = useState('');
    const [erroSenha, setErroSenha] = useState('');
    const [salvoSenha, setSalvoSenha] = useState(false);
    const [salvandoSenha, setSalvandoSenha] = useState(false);

    const [novoEmail, setNovoEmail] = useState(user?.email || '');
    const [senhaEmail, setSenhaEmail] = useState('');
    const [erroEmail, setErroEmail] = useState('');
    const [salvoEmail, setSalvoEmail] = useState(false);
    const [avisoEmail, setAvisoEmail] = useState('');
    const [salvandoEmail, setSalvandoEmail] = useState(false);

    const [historico, setHistorico] = useState([]);
    const [carregandoHist, setCarregandoHist] = useState(true);

    const indicador = novaSenha ? forca(novaSenha) : null;

    useEffect(() => {
        if (!user?.empresa) { setCarregandoHist(false); return; }
        pb.collection('historico_emails')
            .getList(1, 20, {
                filter: pb.filter('empresa = {:e}', { e: user.empresa }),
                sort: '-created',
            })
            .then((r) => setHistorico(r.items))
            .catch(() => setHistorico([]))
            .finally(() => setCarregandoHist(false));
    }, [user?.empresa]);

    const alterarSenha = async (e) => {
        e.preventDefault();
        setErroSenha('');
        setSalvoSenha(false);
        const erroVal = validar(novaSenha);
        if (erroVal) { setErroSenha(erroVal); return; }
        if (novaSenha !== confirmar) { setErroSenha('As senhas não coincidem.'); return; }
        setSalvandoSenha(true);
        try {
            // Verify current password first by attempting auth
            await pb.collection('users').authWithPassword(user.email, senhaAtual);
            await pb.collection('users').update(user.id, {
                password: novaSenha,
                passwordConfirm: confirmar,
                oldPassword: senhaAtual,
            });
            setSenhaAtual('');
            setNovaSenha('');
            setConfirmar('');
            setSalvoSenha(true);
            setTimeout(() => setSalvoSenha(false), 5000);
        } catch (err) {
            const msg = err?.response?.message || '';
            if (err.status === 400 && msg.includes('credentials')) {
                setErroSenha('Senha atual incorreta. Verifique e tente novamente.');
            } else if (err?.status === 0 || (err?.message && !err?.response?.message?.startsWith('Failed'))) {
                setErroSenha(err.message);
            } else {
                setErroSenha('Não foi possível alterar a senha. Tente novamente.');
            }
        } finally {
            setSalvandoSenha(false);
        }
    };

    const alterarEmail = async (e) => {
        e.preventDefault();
        setErroEmail('');
        setSalvoEmail(false);
        if (!novoEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(novoEmail.trim())) {
            setErroEmail('Informe um e-mail válido.');
            return;
        }
        if (!senhaEmail) { setErroEmail('Confirme sua senha para alterar o e-mail.'); return; }
        setSalvandoEmail(true);
        try {
            await pb.collection('users').authWithPassword(user.email, senhaEmail);
            if (user?.uid) {
                throw Object.assign(new Error('sync'), { status: 409 });
            }
            await pb.collection('users').update(user.id, { email: novoEmail.trim().toLowerCase() });
            setAvisoEmail('E-mail de acesso alterado. Use o novo e-mail na próxima vez que entrar.');
            setSalvoEmail(true);
            setSenhaEmail('');
            setTimeout(() => setSalvoEmail(false), 8000);
        } catch (err) {
            if (err.status === 409) {
                setErroEmail('Com a sincronização ligada, o e-mail de acesso não pode ser trocado por aqui. Peça ao administrador para cadastrar um novo acesso.');
            } else if (err.status === 400) {
                setErroEmail('Senha incorreta ou e-mail já em uso.');
            } else {
                setErroEmail('Não foi possível solicitar a alteração de e-mail.');
            }
        } finally {
            setSalvandoEmail(false);
        }
    };

    const encerrarSessoes = () => {
        if (!window.confirm('Encerrar todas as sessões ativas? Você será desconectado agora.')) return;
        pb.collection('users').update(user.id, {}).catch(() => {});
        logout();
    };

    const TIPO_LABELS = {
        boas_vindas: 'Boas-vindas',
        convite: 'Convite',
        recuperacao: 'Recuperação de senha',
        orcamento_enviado: 'Orçamento enviado',
        orcamento_aprovado: 'Orçamento aprovado',
        orcamento_recusado: 'Orçamento recusado',
        alteracao_solicitada: 'Alteração solicitada',
    };

    return (
        <AppShell>
            <Helmet>
                <title>Segurança da conta | AquaGest</title>
                <meta name="description" content="Altere sua senha, e-mail e gerencie a segurança da sua conta no AquaGest." />
            </Helmet>

            <TituloPagina
                titulo="Segurança da conta"
                descricao="Altere sua senha, e-mail e gerencie as sessões ativas."
            />

            <div className="grid gap-6 lg:grid-cols-2">
                {/* Alterar senha */}
                <Cartao>
                    <div className="mb-4 flex items-center gap-2">
                        <ShieldCheck className="h-5 w-5 text-primary" />
                        <h2 className="font-display text-base font-semibold">Alterar senha</h2>
                    </div>

                    {salvoSenha && (
                        <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                            <CheckCircle2 className="h-4 w-4" /> Senha alterada com sucesso!
                        </div>
                    )}

                    <form onSubmit={alterarSenha} className="space-y-4">
                        {erroSenha && <Erro mensagem={erroSenha} />}

                        <Campo rotulo="Senha atual">
                            <div className="relative">
                                <Entrada
                                    type={mostrar ? 'text' : 'password'}
                                    value={senhaAtual}
                                    onChange={(e) => setSenhaAtual(e.target.value)}
                                    required
                                    autoComplete="current-password"
                                    placeholder="••••••••"
                                    className="pr-10"
                                />
                                <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" onClick={() => setMostrar((v) => !v)}>
                                    {mostrar ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                </button>
                            </div>
                        </Campo>

                        <Campo rotulo="Nova senha">
                            <Entrada
                                type={mostrar ? 'text' : 'password'}
                                value={novaSenha}
                                onChange={(e) => setNovaSenha(e.target.value)}
                                required
                                autoComplete="new-password"
                                placeholder="••••••••"
                            />
                            {indicador && (
                                <div className="mt-2 space-y-1">
                                    <div className="flex gap-1">
                                        {[1, 2, 3, 4].map((n) => (
                                            <div key={n} className={`h-1.5 flex-1 rounded-full transition-colors ${n <= indicador.nivel ? indicador.cor : 'bg-muted'}`} />
                                        ))}
                                    </div>
                                    <p className="text-xs text-muted-foreground">Força: <span className="font-medium">{indicador.rotulo}</span></p>
                                </div>
                            )}
                        </Campo>

                        <Campo rotulo="Confirmar nova senha">
                            <Entrada
                                type={mostrar ? 'text' : 'password'}
                                value={confirmar}
                                onChange={(e) => setConfirmar(e.target.value)}
                                required
                                autoComplete="new-password"
                                placeholder="••••••••"
                            />
                        </Campo>

                        <Botao type="submit" disabled={salvandoSenha} className="w-full">
                            {salvandoSenha ? 'Salvando...' : 'Alterar senha'}
                        </Botao>
                    </form>
                </Cartao>

                {/* Alterar e-mail + Encerrar sessões */}
                <div className="space-y-6">
                    <Cartao>
                        <div className="mb-4 flex items-center gap-2">
                            <Mail className="h-5 w-5 text-primary" />
                            <h2 className="font-display text-base font-semibold">Alterar e-mail</h2>
                        </div>

                        {salvoEmail && (
                            <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                                <CheckCircle2 className="h-4 w-4" /> {avisoEmail}
                            </div>
                        )}

                        <form onSubmit={alterarEmail} className="space-y-4">
                            {erroEmail && <Erro mensagem={erroEmail} />}
                            <Campo rotulo="E-mail atual">
                                <Entrada value={user?.email || ''} disabled className="opacity-60" />
                            </Campo>
                            <Campo rotulo="Novo e-mail">
                                <Entrada
                                    type="email"
                                    value={novoEmail}
                                    onChange={(e) => setNovoEmail(e.target.value)}
                                    required
                                    autoComplete="email"
                                    placeholder="novo@email.com.br"
                                />
                            </Campo>
                            <Campo rotulo="Confirme sua senha atual">
                                <Entrada
                                    type="password"
                                    value={senhaEmail}
                                    onChange={(e) => setSenhaEmail(e.target.value)}
                                    required
                                    placeholder="••••••••"
                                />
                            </Campo>
                            <Botao type="submit" disabled={salvandoEmail} variante="secundario" className="w-full">
                                {salvandoEmail ? 'Enviando...' : 'Solicitar alteração de e-mail'}
                            </Botao>
                        </form>
                    </Cartao>

                    <Cartao>
                        <div className="mb-4 flex items-center gap-2">
                            <LogOut className="h-5 w-5 text-destructive" />
                            <h2 className="font-display text-base font-semibold">Sessões ativas</h2>
                        </div>
                        <p className="text-sm text-muted-foreground mb-4">
                            Encerre todas as sessões desta conta. Você será desconectado imediatamente.
                        </p>
                        <Botao variante="perigo" onClick={encerrarSessoes} className="w-full">
                            <LogOut className="h-4 w-4" /> Encerrar todas as sessões
                        </Botao>
                    </Cartao>
                </div>
            </div>

            {/* Histórico de e-mails */}
            <div className="mt-6">
                <div className="mb-4 flex items-center gap-2">
                    <History className="h-5 w-5 text-primary" />
                    <h2 className="font-display text-base font-semibold">Histórico de e-mails enviados</h2>
                </div>

                {carregandoHist ? (
                    <Esqueleto linhas={4} />
                ) : historico.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Nenhum e-mail registrado.</p>
                ) : (
                    <div className="overflow-x-auto rounded-xl border border-border">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-border bg-muted/50">
                                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">Data</th>
                                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">Tipo</th>
                                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">Destinatário</th>
                                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">Assunto</th>
                                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {historico.map((h) => (
                                    <tr key={h.id} className="hover:bg-muted/30">
                                        <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{dataHoraBR(h.created)}</td>
                                        <td className="px-4 py-3">{TIPO_LABELS[h.tipo] || h.tipo}</td>
                                        <td className="px-4 py-3 max-w-[160px] truncate">{h.destinatario}</td>
                                        <td className="px-4 py-3 max-w-[200px] truncate text-muted-foreground">{h.assunto}</td>
                                        <td className="px-4 py-3">
                                            <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${h.status === 'enviado' ? 'bg-emerald-100 text-emerald-800' : h.status === 'falhou' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'}`}>
                                                {h.status || 'pendente'}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </AppShell>
    );
};

export default SegurancaPage;
