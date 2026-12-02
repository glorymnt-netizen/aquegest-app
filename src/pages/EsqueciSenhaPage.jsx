import React, { useState } from 'react';
import { Helmet } from 'react-helmet';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Droplets, Loader2 } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import { usuarioPorEmail } from '@/lib/localDb';
import { enviarEmailNovaSenha, syncAtiva } from '@/lib/sync';
import { Botao, Campo, Entrada, Erro } from '@/components/painel/Ui';

const normalizar = (s) =>
    String(s || '')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .trim()
        .toLowerCase();

const validarSenha = (s) => {
    if (s.length < 8) return 'A senha deve possuir no mínimo 8 caracteres.';
    if (!/[a-zA-Z]/.test(s)) return 'A senha deve conter pelo menos uma letra.';
    if (!/[0-9]/.test(s)) return 'A senha deve conter pelo menos um número.';
    return '';
};

// No modo offline não existe envio de e-mail. A senha é redefinida aqui mesmo,
// confirmando o e-mail de acesso e o nome da empresa cadastrada no aparelho.
const EsqueciSenhaPage = () => {
    const navigate = useNavigate();
    const [email, setEmail] = useState('');
    const [empresaNome, setEmpresaNome] = useState('');
    const [nova, setNova] = useState('');
    const [confirmar, setConfirmar] = useState('');
    const [carregando, setCarregando] = useState(false);
    const [erro, setErro] = useState('');

    const [linkEnviado, setLinkEnviado] = useState(false);
    const pedirLink = async () => {
        setErro('');
        if (!email.trim()) { setErro('Digite o seu e-mail de acesso primeiro.'); return; }
        try {
            await enviarEmailNovaSenha(email);
            setLinkEnviado(true);
        } catch (_) {
            setErro('Não foi possível enviar o link. Verifique a internet e o e-mail digitado.');
        }
    };

    const enviar = async (e) => {
        e.preventDefault();
        setErro('');
        const ev = validarSenha(nova);
        if (ev) { setErro(ev); return; }
        if (nova !== confirmar) { setErro('As senhas não coincidem.'); return; }
        setCarregando(true);
        try {
            const u = await usuarioPorEmail(email);
            let empresa = null;
            if (u?.empresa) {
                try { empresa = await pb.collection('empresas').getOne(u.empresa); } catch (_) { empresa = null; }
            }
            if (!u || !empresa || normalizar(empresa.nome) !== normalizar(empresaNome)) {
                setErro('Os dados não conferem. Confira o e-mail e o nome da empresa exatamente como foram cadastrados.');
                return;
            }
            await pb.collection('users').update(u.id, { password: nova, passwordConfirm: confirmar, troca_senha: false });
            await pb.collection('users').authWithPassword(u.email, nova);
            navigate('/painel', { replace: true });
        } catch (_) {
            setErro('Não foi possível redefinir a senha.');
        } finally {
            setCarregando(false);
        }
    };

    return (
        <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4">
            <Helmet>
                <title>Recuperar senha | AquaGest</title>
            </Helmet>

            <div className="w-full max-w-md space-y-8">
                <div className="flex flex-col items-center gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary text-primary-foreground">
                        <Droplets className="h-5 w-5" />
                    </span>
                    <span className="font-display text-xl font-semibold tracking-tight">AquaGest</span>
                </div>

                <div className="rounded-2xl border border-border bg-card p-8 shadow-sm">
                    <h1 className="font-display text-2xl font-semibold">Criar nova senha</h1>
                    <p className="mt-2 text-sm text-muted-foreground">
                        Confirme o seu e-mail de acesso e o nome da empresa cadastrada neste aparelho e escolha uma nova senha.
                    </p>

                    {syncAtiva() && (
                        <div className="mt-4 rounded-lg border border-border bg-muted/40 p-4 text-sm">
                            {linkEnviado ? (
                                <p>Enviamos um link para <strong>{email}</strong>. Crie a nova senha por ele e depois entre no app com internet.</p>
                            ) : (
                                <>
                                    <p className="text-muted-foreground">Com internet, você pode receber um link por e-mail para criar uma nova senha (vale em todos os aparelhos).</p>
                                    <Botao variante="secundario" className="mt-3" onClick={pedirLink}>Enviar link para o meu e-mail</Botao>
                                </>
                            )}
                        </div>
                    )}
                    <form onSubmit={enviar} className="mt-6 space-y-5">
                        <Erro mensagem={erro} />
                        <Campo rotulo="E-mail de acesso">
                            <Entrada type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
                        </Campo>
                        <Campo rotulo="Nome da empresa">
                            <Entrada value={empresaNome} onChange={(e) => setEmpresaNome(e.target.value)} required />
                        </Campo>
                        <Campo rotulo="Nova senha" dica="Mínimo 8 caracteres, com letra e número">
                            <Entrada type="password" value={nova} onChange={(e) => setNova(e.target.value)} required autoComplete="new-password" />
                        </Campo>
                        <Campo rotulo="Confirmar nova senha">
                            <Entrada type="password" value={confirmar} onChange={(e) => setConfirmar(e.target.value)} required autoComplete="new-password" />
                        </Campo>
                        <Botao type="submit" disabled={carregando} className="w-full">
                            {carregando && <Loader2 className="h-4 w-4 animate-spin" />}
                            {carregando ? 'Salvando...' : 'Salvar nova senha e entrar'}
                        </Botao>
                    </form>

                    <div className="mt-6 flex justify-center">
                        <Link to="/entrar" className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
                            <ArrowLeft className="h-4 w-4" /> Voltar para o login
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default EsqueciSenhaPage;
