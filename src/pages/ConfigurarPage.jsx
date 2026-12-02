import React, { useRef, useState } from 'react';
import { Helmet } from 'react-helmet';
import { useNavigate } from 'react-router-dom';
import { CloudDownload, Droplets, FileUp, Loader2, Smartphone, Sparkles } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Botao, Campo, Entrada, Erro, Selecao } from '@/components/painel/Ui';
import { configurarDoZero, conectarSite, importarDoSite } from '@/lib/configuracaoInicial';
import { substituirTudo } from '@/lib/localDb';
import pb from '@/lib/pocketbaseClient';
import { SINCRONIZACAO_DISPONIVEL, entrarEmNovoAparelho } from '@/lib/sync';

const validarSenha = (s) => {
    if (s.length < 8) return 'A senha deve possuir no mínimo 8 caracteres.';
    if (!/[a-zA-Z]/.test(s)) return 'A senha deve conter pelo menos uma letra.';
    if (!/[0-9]/.test(s)) return 'A senha deve conter pelo menos um número.';
    return '';
};

const Opcao = ({ icone: Icone, titulo, descricao, onClick }) => (
    <button
        type="button"
        onClick={onClick}
        className="flex w-full items-start gap-4 rounded-xl border border-border bg-card p-5 text-left transition hover:border-primary hover:shadow-sm"
    >
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
            <Icone className="h-5 w-5" />
        </span>
        <span>
            <span className="block font-display text-base font-semibold">{titulo}</span>
            <span className="mt-1 block text-sm text-muted-foreground">{descricao}</span>
        </span>
    </button>
);

export const ImportarSiteForm = ({ onConcluido, textoBotao = 'Trazer meus dados' }) => {
    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');
    const [conexao, setConexao] = useState(null);
    const [empresaId, setEmpresaId] = useState('');
    const [progresso, setProgresso] = useState('');
    const [erro, setErro] = useState('');
    const [ocupado, setOcupado] = useState(false);

    const importar = async (con, idEmpresa) => {
        setProgresso('Começando...');
        const r = await importarDoSite({ remoto: con.remoto, empresaId: idEmpresa, email, senha, aoProgresso: setProgresso });
        onConcluido(r);
    };

    const conectar = async (e) => {
        e.preventDefault();
        setErro('');
        if (!navigator.onLine) { setErro('Para trazer os dados do site é preciso estar conectado à internet (só desta vez).'); return; }
        setOcupado(true);
        try {
            const con = await conectarSite({ email, senha });
            const idDireto = con.usuario?.empresa;
            if (idDireto) {
                await importar(con, idDireto);
                return;
            }
            if (!con.empresas.length) throw new Error('Nenhuma empresa encontrada nesta conta do site.');
            if (con.empresas.length === 1) {
                await importar(con, con.empresas[0].id);
                return;
            }
            setConexao(con);
            setEmpresaId(con.empresas[0].id);
        } catch (err) {
            setErro(err?.message || 'Não foi possível trazer os dados do site.');
        } finally {
            setOcupado(false);
            setProgresso('');
        }
    };

    const confirmarEmpresa = async (e) => {
        e.preventDefault();
        setOcupado(true);
        setErro('');
        try {
            await importar(conexao, empresaId);
        } catch (err) {
            setErro(err?.message || 'Não foi possível trazer os dados do site.');
        } finally {
            setOcupado(false);
            setProgresso('');
        }
    };

    if (conexao) {
        return (
            <form onSubmit={confirmarEmpresa} className="space-y-4">
                <Erro mensagem={erro} />
                <Campo rotulo="Qual empresa você quer trazer para este aparelho?">
                    <Selecao value={empresaId} onChange={(e) => setEmpresaId(e.target.value)}>
                        {conexao.empresas.map((emp) => <option key={emp.id} value={emp.id}>{emp.nome}</option>)}
                    </Selecao>
                </Campo>
                <Botao type="submit" disabled={ocupado} className="w-full">
                    {ocupado && <Loader2 className="h-4 w-4 animate-spin" />}
                    {ocupado ? progresso || 'Importando...' : textoBotao}
                </Botao>
            </form>
        );
    }

    return (
        <form onSubmit={conectar} className="space-y-4">
            <Erro mensagem={erro} />
            <p className="text-sm text-muted-foreground">
                Use o mesmo e-mail e senha que você usa no site aquegest.com. Precisa de internet só nesta hora.
                Depois, o app funciona sem internet e a sua senha no app passa a ser esta mesma.
            </p>
            <Campo rotulo="E-mail do site">
                <Entrada type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </Campo>
            <Campo rotulo="Senha do site">
                <Entrada type="password" required value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" />
            </Campo>
            <Botao type="submit" disabled={ocupado} className="w-full">
                {ocupado && <Loader2 className="h-4 w-4 animate-spin" />}
                {ocupado ? progresso || 'Conectando...' : textoBotao}
            </Botao>
        </form>
    );
};

const EntrarContaForm = ({ onConcluido, onVoltar }) => {
    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');
    const [erro, setErro] = useState('');
    const [progresso, setProgresso] = useState('');
    const [ocupado, setOcupado] = useState(false);

    const enviar = async (e) => {
        e.preventDefault();
        setErro('');
        if (!navigator.onLine) { setErro('Para entrar pela primeira vez neste aparelho é preciso internet.'); return; }
        setOcupado(true);
        try {
            await entrarEmNovoAparelho(email, senha, setProgresso);
            await onConcluido();
        } catch (err) {
            setErro(err?.message || 'Não foi possível entrar.');
        } finally {
            setOcupado(false);
            setProgresso('');
        }
    };

    return (
        <form onSubmit={enviar} className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
            <h2 className="font-display text-lg font-semibold">Entrar com a conta da empresa</h2>
            <p className="text-sm text-muted-foreground">Use o e-mail e a senha que o administrador cadastrou para você.</p>
            <Erro mensagem={erro} />
            <Campo rotulo="E-mail"><Entrada type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></Campo>
            <Campo rotulo="Senha"><Entrada type="password" required value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" /></Campo>
            <Botao type="submit" disabled={ocupado} className="w-full">
                {ocupado && <Loader2 className="h-4 w-4 animate-spin" />}
                {ocupado ? progresso || 'Entrando...' : 'Entrar e baixar os dados'}
            </Botao>
            <button type="button" onClick={onVoltar} className="w-full text-center text-sm text-muted-foreground hover:text-foreground">Voltar</button>
        </form>
    );
};

const ConfigurarPage = () => {
    const navigate = useNavigate();
    const { recarregarEmpresa } = useAuth();
    const [modo, setModo] = useState('');
    const [form, setForm] = useState({ nomeEmpresa: '', nomeUsuario: '', email: '', senha: '', confirmar: '' });
    const [erro, setErro] = useState('');
    const [ocupado, setOcupado] = useState(false);
    const arquivoRef = useRef(null);

    const campo = (k) => ({ value: form[k], onChange: (e) => setForm((f) => ({ ...f, [k]: e.target.value })) });

    const entrar = async () => {
        await recarregarEmpresa();
        navigate('/painel', { replace: true });
    };

    const criar = async (e) => {
        e.preventDefault();
        setErro('');
        const ev = validarSenha(form.senha);
        if (ev) { setErro(ev); return; }
        if (form.senha !== form.confirmar) { setErro('As senhas não coincidem.'); return; }
        setOcupado(true);
        try {
            await configurarDoZero({
                nomeEmpresa: form.nomeEmpresa,
                nomeUsuario: form.nomeUsuario,
                email: form.email,
                senha: form.senha,
            });
            await entrar();
        } catch (err) {
            setErro(err?.response?.data?.email?.message || err?.message || 'Não foi possível concluir a configuração.');
        } finally {
            setOcupado(false);
        }
    };

    const restaurar = async (arquivo) => {
        setErro('');
        setOcupado(true);
        try {
            const json = JSON.parse(await arquivo.text());
            await substituirTudo(json);
            pb.authStore.clear();
            navigate('/entrar', { replace: true });
        } catch (_) {
            setErro('Este arquivo não é um backup válido do AquaGest.');
        } finally {
            setOcupado(false);
        }
    };

    return (
        <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4 py-10">
            <Helmet>
                <title>Configurar | AquaGest</title>
            </Helmet>
            <div className="w-full max-w-lg space-y-8">
                <div className="flex flex-col items-center gap-3 text-center">
                    <span className="grid h-12 w-12 place-items-center rounded-xl bg-primary text-primary-foreground">
                        <Droplets className="h-6 w-6" />
                    </span>
                    <h1 className="font-display text-2xl font-semibold tracking-tight">Boas-vindas ao AquaGest</h1>
                    <p className="max-w-sm text-sm text-muted-foreground">
                        Os dados ficam guardados neste aparelho e o app funciona sem internet. Como você quer começar?
                    </p>
                </div>

                <Erro mensagem={erro} />

                {!modo && (
                    <div className="space-y-3">
                        {SINCRONIZACAO_DISPONIVEL && (
                            <Opcao icone={Smartphone} titulo="Entrar com a conta da empresa" descricao="Para funcionários e aparelhos novos: baixa os dados da empresa e mantém tudo sincronizado." onClick={() => setModo('conta')} />
                        )}
                        <Opcao icone={CloudDownload} titulo="Trazer meus dados do site" descricao="Copia clientes, orçamentos, produtos e funcionários do aquegest.com para este aparelho." onClick={() => setModo('site')} />
                        <Opcao icone={FileUp} titulo="Restaurar um backup" descricao="Use um arquivo de backup salvo pelo próprio app (por exemplo, de outro aparelho)." onClick={() => arquivoRef.current?.click()} />
                        <Opcao icone={Sparkles} titulo="Começar do zero" descricao="Cria a sua empresa e o seu acesso. Já vem com um catálogo básico de produtos e serviços." onClick={() => setModo('zero')} />
                        <input ref={arquivoRef} type="file" accept=".json,application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) restaurar(f); e.target.value = ''; }} />
                        {ocupado && <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Restaurando...</p>}
                    </div>
                )}

                {modo === 'conta' && <EntrarContaForm onConcluido={entrar} onVoltar={() => setModo('')} />}

                {modo === 'site' && (
                    <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
                        <h2 className="mb-4 font-display text-lg font-semibold">Trazer dados do site</h2>
                        <ImportarSiteForm onConcluido={entrar} />
                        <button type="button" onClick={() => setModo('')} className="mt-4 w-full text-center text-sm text-muted-foreground hover:text-foreground">Voltar</button>
                    </div>
                )}

                {modo === 'zero' && (
                    <form onSubmit={criar} className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
                        <h2 className="font-display text-lg font-semibold">Sua empresa e seu acesso</h2>
                        <Campo rotulo="Nome da empresa"><Entrada required {...campo('nomeEmpresa')} /></Campo>
                        <Campo rotulo="Seu nome"><Entrada required {...campo('nomeUsuario')} /></Campo>
                        <Campo rotulo="E-mail (para entrar no app)"><Entrada type="email" required {...campo('email')} /></Campo>
                        <Campo rotulo="Senha" dica="Mínimo 8 caracteres, com letra e número"><Entrada type="password" required autoComplete="new-password" {...campo('senha')} /></Campo>
                        <Campo rotulo="Confirmar senha"><Entrada type="password" required autoComplete="new-password" {...campo('confirmar')} /></Campo>
                        <Botao type="submit" disabled={ocupado} className="w-full">
                            {ocupado && <Loader2 className="h-4 w-4 animate-spin" />}
                            {ocupado ? 'Preparando...' : 'Criar e entrar'}
                        </Botao>
                        <button type="button" onClick={() => setModo('')} className="w-full text-center text-sm text-muted-foreground hover:text-foreground">Voltar</button>
                    </form>
                )}
            </div>
        </div>
    );
};

export default ConfigurarPage;
