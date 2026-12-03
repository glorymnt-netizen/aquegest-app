import React, { useEffect, useState } from 'react';
import { CloudOff, Loader2, RefreshCw, CheckCircle2, AlertTriangle, KeyRound } from 'lucide-react';
import { aoMudarSituacao, entrar, sincronizar, tentarRecusadosDeNovo } from '@/lib/sync';
import { aoAlterarDados } from '@/lib/localDb';
import { useAuth } from '@/contexts/AuthContext';
import { Botao, Entrada, Erro, Modal } from '@/components/painel/Ui';

const hora = (v) => (v ? new Date(v).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '');

// Indicador de sincronização entre aparelhos, mostrado no menu lateral e no topo (celular).
const StatusSync = ({ compacto = false }) => {
    const { user } = useAuth();
    const [s, setS] = useState(null);
    const [novidades, setNovidades] = useState(false);
    const [pedirSenha, setPedirSenha] = useState(false);
    const [senha, setSenha] = useState('');
    const [erro, setErro] = useState('');
    const [ocupado, setOcupado] = useState(false);

    useEffect(() => aoMudarSituacao(setS), []);
    useEffect(
        () =>
            aoAlterarDados((_col, acao) => {
                if (acao === 'sync') setNovidades(true);
            }),
        [],
    );

    if (!s || (!s.ativa && !s.precisaEntrar)) return null;

    const reconectar = async (e) => {
        e.preventDefault();
        setErro('');
        setOcupado(true);
        try {
            await entrar(user?.email, senha);
            setPedirSenha(false);
            setSenha('');
        } catch (err) {
            setErro(err?.status === 400 ? 'Senha incorreta.' : 'Não foi possível conectar. Verifique a internet.');
        } finally {
            setOcupado(false);
        }
    };

    let icone = <CheckCircle2 className="h-4 w-4 text-emerald-400" />;
    let texto = s.ultimo ? `Sincronizado às ${hora(s.ultimo)}` : 'Sincronização ativa';
    if (s.sincronizando) {
        icone = <Loader2 className="h-4 w-4 animate-spin" />;
        texto = 'Sincronizando...';
    } else if (s.precisaEntrar) {
        icone = <KeyRound className="h-4 w-4 text-amber-400" />;
        texto = 'Toque para entrar de novo';
    } else if (!s.online) {
        icone = <CloudOff className="h-4 w-4 text-amber-400" />;
        texto = s.pendentes ? `Sem internet · ${s.pendentes} para enviar` : 'Sem internet · tudo salvo no aparelho';
    } else if (s.erro) {
        icone = <AlertTriangle className="h-4 w-4 text-amber-400" />;
        texto = s.erro;
    } else if (s.recusados) {
        icone = <AlertTriangle className="h-4 w-4 text-amber-400" />;
        texto = `${s.recusados} alteração(ões) não aceita(s) pela nuvem · tocar para tentar de novo`;
    } else if (s.pendentes) {
        texto = `${s.pendentes} alteração(ões) para enviar`;
    }

    const clicar = () => {
        if (s.precisaEntrar) setPedirSenha(true);
        else if (s.recusados) tentarRecusadosDeNovo();
        else sincronizar();
    };

    return (
        <>
            <div className={compacto ? 'flex items-center gap-2' : 'px-3 pb-2'}>
                <button
                    type="button"
                    onClick={clicar}
                    title="Sincronizar agora"
                    className={
                        compacto
                            ? 'flex items-center gap-1.5 rounded-lg border border-border px-2 py-1.5 text-xs text-muted-foreground'
                            : 'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-sidebar-foreground/75 hover:bg-sidebar-accent/60'
                    }
                >
                    {icone}
                    <span className={compacto ? 'max-w-[9rem] truncate' : 'flex-1'}>{texto}</span>
                    {!compacto && !s.sincronizando && !s.precisaEntrar && <RefreshCw className="h-3.5 w-3.5 opacity-60" />}
                </button>
                {novidades && (
                    <button
                        type="button"
                        onClick={() => window.location.reload()}
                        className={compacto ? 'rounded-lg bg-primary px-2 py-1.5 text-xs text-primary-foreground' : 'mt-1 w-full rounded-lg bg-sidebar-primary px-3 py-2 text-xs font-medium text-sidebar-primary-foreground'}
                    >
                        {compacto ? 'Atualizar' : 'Chegaram novidades · atualizar tela'}
                    </button>
                )}
            </div>
            <Modal aberto={pedirSenha} titulo="Entrar na conta da empresa" onFechar={() => setPedirSenha(false)} largura="max-w-md">
                <form onSubmit={reconectar} className="space-y-4">
                    <p className="text-sm text-muted-foreground">
                        Para voltar a enviar e receber os dados, confirme a sua senha (precisa de internet).
                    </p>
                    <Erro mensagem={erro} />
                    <Entrada type="password" value={senha} onChange={(e) => setSenha(e.target.value)} placeholder="Sua senha" autoComplete="current-password" required />
                    <Botao type="submit" disabled={ocupado} className="w-full">
                        {ocupado && <Loader2 className="h-4 w-4 animate-spin" />} Reconectar
                    </Botao>
                </form>
            </Modal>
        </>
    );
};

export default StatusSync;
