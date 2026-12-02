import React, { useState } from 'react';
import { Helmet } from 'react-helmet';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Droplets, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import { useAuth } from '@/contexts/AuthContext';
import { Botao, Campo, Entrada, Erro } from '@/components/painel/Ui';

const validarSenha = (s) => {
    if (s.length < 8) return 'A senha deve possuir no mínimo 8 caracteres.';
    if (!/[a-zA-Z]/.test(s)) return 'A senha deve conter pelo menos uma letra.';
    if (!/[0-9]/.test(s)) return 'A senha deve conter pelo menos um número.';
    return '';
};

const TrocaSenhaForm = ({ userId, onConcluido }) => {
    const [nova, setNova] = useState('');
    const [confirmar, setConfirmar] = useState('');
    const [erro, setErro] = useState('');
    const [salvando, setSalvando] = useState(false);

    const salvar = async (e) => {
        e.preventDefault();
        setErro('');
        const erroVal = validarSenha(nova);
        if (erroVal) { setErro(erroVal); return; }
        if (nova !== confirmar) { setErro('As senhas não coincidem.'); return; }
        setSalvando(true);
        try {
            await pb.collection('users').update(userId, {
                password: nova,
                passwordConfirm: confirmar,
                troca_senha: false,
            });
            // Re-authenticate with new password
            const record = pb.authStore.record;
            await pb.collection('users').authWithPassword(record.email, nova);
            onConcluido();
        } catch (_) {
            setErro('Não foi possível alterar a senha. Tente novamente.');
        } finally {
            setSalvando(false);
        }
    };

    return (
        <div className="flex flex-col items-start">
            <span className="mb-6 grid h-12 w-12 place-items-center rounded-xl bg-primary/10 text-primary">
                <KeyRound className="h-6 w-6" />
            </span>
            <h1 className="font-display text-2xl font-semibold tracking-tight">Troca de senha obrigatória</h1>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">
                Por segurança, você precisa definir uma nova senha antes de continuar. A senha temporária não pode ser mantida.
            </p>
            <form onSubmit={salvar} className="mt-8 w-full max-w-md space-y-5">
                <Erro mensagem={erro} />
                <Campo rotulo="Nova senha" dica="Mínimo 8 caracteres, pelo menos uma letra e um número">
                    <Entrada type="password" value={nova} onChange={(e) => setNova(e.target.value)} required autoComplete="new-password" placeholder="••••••••" />
                </Campo>
                <Campo rotulo="Confirmar nova senha">
                    <Entrada type="password" value={confirmar} onChange={(e) => setConfirmar(e.target.value)} required autoComplete="new-password" placeholder="••••••••" />
                </Campo>
                <Botao type="submit" disabled={salvando} className="w-full">
                    {salvando && <Loader2 className="h-4 w-4 animate-spin" />}
                    {salvando ? 'Salvando...' : 'Definir nova senha e entrar'}
                </Botao>
            </form>
        </div>
    );
};

const LoginPage = () => {
    const { login, isAuthed, isSuper, user } = useAuth();
    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');
    const [erro, setErro] = useState('');
    const [motivo, setMotivo] = useState('');
    const [carregando, setCarregando] = useState(false);
    const [trocaSenha, setTrocaSenha] = useState(false);
    const navigate = useNavigate();

    // Already authenticated and doesn't need password change
    if (isAuthed && !trocaSenha && !user?.troca_senha) {
        return <Navigate to={isSuper ? '/superadmin' : '/painel'} replace />;
    }

    const enviar = async (e) => {
        e.preventDefault();
        setErro('');
        setCarregando(true);
        try {
            const dados = await login(email.trim(), senha);
            if (dados?.record?.troca_senha) {
                setTrocaSenha(true);
            } else {
                navigate(dados?.record?.papel === 'superadmin' ? '/superadmin' : '/painel', { replace: true });
            }
        } catch (err) {
            setMotivo(err?.motivo || 'senha');
            setErro({
                sem_conta: 'Este e-mail não está cadastrado NESTE aparelho. Cada celular guarda as próprias contas: traga os dados para este aparelho (botão abaixo) ou confira se digitou o e-mail certo.',
                sem_senha: 'Esta conta veio de outro aparelho sem senha. Toque em "Esqueci minha senha" para criar uma senha neste aparelho.',
                inativo: 'Esta conta está desativada. Peça ao administrador para reativar em Funcionários.',
            }[err?.motivo] || 'Senha incorreta para este aparelho. Se você trocou a senha em outro aparelho, a troca não vale aqui: use "Esqueci minha senha".');
        } finally {
            setCarregando(false);
        }
    };

    const concluirTrocaSenha = () => {
        const record = pb.authStore.record;
        navigate(record?.papel === 'superadmin' ? '/superadmin' : '/painel', { replace: true });
    };

    const mostrarTroca = trocaSenha || (isAuthed && user?.troca_senha);

    return (
        <div className="grid min-h-[100dvh] lg:grid-cols-2">
            <Helmet>
                <title>Entrar | AquaGest</title>
                <meta name="description" content="Acesse o painel AquaGest para gerenciar orçamentos de perfuração e manutenção de poços artesianos." />
            </Helmet>

            <div className="flex flex-col justify-center px-6 py-14 sm:px-12 lg:px-20">
                <div className="mb-10 flex items-center gap-2.5">
                    <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary text-primary-foreground">
                        <Droplets className="h-5 w-5" />
                    </span>
                    <span className="font-display text-lg font-semibold tracking-tight">AquaGest</span>
                </div>

                {mostrarTroca ? (
                    <TrocaSenhaForm userId={pb.authStore.record?.id} onConcluido={concluirTrocaSenha} />
                ) : (
                    <>
                        <h1 className="font-display text-3xl font-semibold tracking-tight">Entrar no sistema</h1>
                        <p className="mt-2 max-w-md text-sm text-muted-foreground">
                            Use o e-mail e a senha cadastrados neste aparelho.
                        </p>

                        <form onSubmit={enviar} className="mt-8 max-w-md space-y-5">
                            <Erro mensagem={erro} />
                            <Campo rotulo="E-mail">
                                <Entrada type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" placeholder="seu@email.com.br" />
                            </Campo>
                            <Campo rotulo="Senha">
                                <Entrada type="password" value={senha} onChange={(e) => setSenha(e.target.value)} required autoComplete="current-password" placeholder="••••••••" />
                            </Campo>
                            <Botao type="submit" disabled={carregando} className="w-full">
                                {carregando && <Loader2 className="h-4 w-4 animate-spin" />}
                                {carregando ? 'Entrando...' : 'Entrar'}
                            </Botao>
                            <div className="text-center">
                                <Link to="/esqueci-senha" className="text-sm text-muted-foreground hover:text-primary">
                                    Esqueci minha senha
                                </Link>
                            </div>
                            <div className={`rounded-lg border px-4 py-3 text-sm ${motivo === 'sem_conta' ? 'border-amber-300 bg-amber-50' : 'border-border'}`}>
                                <p className="text-muted-foreground">Celular ou computador novo, ou a sua conta não aparece aqui?</p>
                                <Link to="/configurar" className="mt-1 inline-block font-medium text-primary">Trazer os dados para este aparelho (do site, de um backup ou da conta da empresa)</Link>
                            </div>
                        </form>
                    </>
                )}
            </div>

            <div className="relative hidden lg:block">
                <div className="absolute inset-0 bg-gradient-to-br from-[#0E7490] via-[#0b4f63] to-[#04222c]" />
                <div className="absolute bottom-12 left-12 right-12 text-white">
                    {mostrarTroca ? (
                        <>
                            <ShieldCheck className="mb-3 h-8 w-8 text-white/60" />
                            <p className="font-display text-2xl font-semibold leading-snug">
                                Segurança em primeiro lugar.
                            </p>
                            <p className="mt-3 max-w-md text-sm text-white/75">
                                Senhas temporárias devem ser trocadas no primeiro acesso para garantir a proteção da sua conta.
                            </p>
                        </>
                    ) : (
                        <>
                            <p className="font-display text-2xl font-semibold leading-snug">
                                Orçamentos precisos, aprovados no campo.
                            </p>
                            <p className="mt-3 max-w-md text-sm text-white/75">
                                Regras de preço por faixa de profundidade, deslocamento, materiais e impostos calculados automaticamente.
                            </p>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default LoginPage;
