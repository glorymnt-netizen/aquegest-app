import React, { useEffect, useRef, useState } from 'react';
import { Helmet } from 'react-helmet';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, CloudDownload, DatabaseBackup, Download, FileUp, HardDrive, Share2 } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import { useAuth } from '@/contexts/AuthContext';
import AppShell from '@/components/AppShell';
import { Botao, Cartao, Erro, TituloPagina } from '@/components/painel/Ui';
import { exportarTudo, substituirTudo } from '@/lib/localDb';
import { dataHoraBR } from '@/lib/orcamentos';
import { ImportarSiteForm } from '@/pages/ConfigurarPage';

const CHAVE_ULTIMO = 'aquegest_ultimo_backup';

const lerUltimo = () => {
    try { return localStorage.getItem(CHAVE_ULTIMO) || ''; } catch (_) { return ''; }
};

const BackupPage = () => {
    const { recarregarEmpresa, podeGerenciar } = useAuth();
    const navigate = useNavigate();
    const [ultimo, setUltimo] = useState(lerUltimo());
    const [erro, setErro] = useState('');
    const [aviso, setAviso] = useState('');
    const [espaco, setEspaco] = useState(null);
    const [mostrarSite, setMostrarSite] = useState(false);
    const arquivoRef = useRef(null);

    useEffect(() => {
        navigator.storage?.estimate?.().then((e) => setEspaco(e)).catch(() => {});
    }, []);

    const gerarArquivo = async () => {
        const dados = await exportarTudo();
        const nome = `aquegest-backup-${new Date().toISOString().slice(0, 10)}.json`;
        return new File([JSON.stringify(dados)], nome, { type: 'application/json' });
    };

    const marcar = () => {
        const agora = new Date().toISOString();
        try { localStorage.setItem(CHAVE_ULTIMO, agora); } catch (_) { /* */ }
        setUltimo(agora);
    };

    const baixar = async () => {
        setErro('');
        try {
            const arquivo = await gerarArquivo();
            const url = URL.createObjectURL(arquivo);
            const a = document.createElement('a');
            a.href = url;
            a.download = arquivo.name;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 2000);
            marcar();
            setAviso('Backup salvo na pasta de downloads do aparelho.');
        } catch (_) {
            setErro('Não foi possível gerar o backup.');
        }
    };

    const compartilhar = async () => {
        setErro('');
        try {
            const arquivo = await gerarArquivo();
            if (navigator.canShare?.({ files: [arquivo] })) {
                await navigator.share({ files: [arquivo], title: 'Backup AquaGest' });
                marcar();
                setAviso('Backup compartilhado.');
            } else {
                await baixar();
            }
        } catch (err) {
            if (err?.name !== 'AbortError') setErro('Não foi possível compartilhar o backup.');
        }
    };

    const restaurar = async (arquivo) => {
        setErro('');
        if (!window.confirm('Restaurar este backup vai SUBSTITUIR todos os dados atuais deste aparelho pelos dados do arquivo. Continuar?')) return;
        try {
            const json = JSON.parse(await arquivo.text());
            await substituirTudo(json);
            pb.authStore.clear();
            navigate('/entrar', { replace: true });
        } catch (_) {
            setErro('Este arquivo não é um backup válido do AquaGest.');
        }
    };

    const mb = (b) => `${(Number(b || 0) / 1024 / 1024).toFixed(1)} MB`;

    return (
        <AppShell>
            <Helmet>
                <title>Backup e dados | AquaGest</title>
            </Helmet>
            <TituloPagina
                titulo="Backup e dados"
                descricao="Os dados ficam guardados só neste aparelho. Faça backup com frequência para não perder nada se o aparelho quebrar ou for trocado."
            />

            <Erro mensagem={erro} />
            {aviso && (
                <div className="mb-5 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                    <CheckCircle2 className="h-4 w-4" /> {aviso}
                </div>
            )}

            <div className="grid gap-5 lg:grid-cols-2">
                <Cartao>
                    <p className="flex items-center gap-2 font-display text-base font-semibold"><DatabaseBackup className="h-5 w-5 text-primary" /> Fazer backup</p>
                    <p className="mt-2 text-sm text-muted-foreground">
                        Gera um arquivo com tudo: empresa, clientes, orçamentos, produtos, funcionários e configurações.
                        Guarde no Google Drive ou envie para o seu WhatsApp ou e-mail.
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">Último backup neste aparelho: {ultimo ? dataHoraBR(ultimo) : 'nunca'}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                        <Botao onClick={compartilhar}><Share2 className="h-4 w-4" /> Salvar / compartilhar backup</Botao>
                        <Botao variante="secundario" onClick={baixar}><Download className="h-4 w-4" /> Baixar arquivo</Botao>
                    </div>
                </Cartao>

                {podeGerenciar && (
                    <Cartao>
                        <p className="flex items-center gap-2 font-display text-base font-semibold"><FileUp className="h-5 w-5 text-primary" /> Restaurar backup</p>
                        <p className="mt-2 text-sm text-muted-foreground">
                            Carrega um arquivo de backup (deste ou de outro aparelho). Use para passar os dados para um celular ou computador novo.
                            Os dados atuais deste aparelho serão substituídos.
                        </p>
                        <div className="mt-4">
                            <Botao variante="secundario" onClick={() => arquivoRef.current?.click()}><FileUp className="h-4 w-4" /> Escolher arquivo de backup</Botao>
                            <input ref={arquivoRef} type="file" accept=".json,application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) restaurar(f); e.target.value = ''; }} />
                        </div>
                    </Cartao>
                )}

                {podeGerenciar && (
                    <Cartao>
                        <p className="flex items-center gap-2 font-display text-base font-semibold"><CloudDownload className="h-5 w-5 text-primary" /> Trazer dados do site</p>
                        <p className="mt-2 text-sm text-muted-foreground">
                            Copia os dados da sua conta no aquegest.com para este aparelho (precisa de internet só nesta hora).
                            Registros que já existem aqui com o mesmo código são atualizados.
                        </p>
                        {mostrarSite ? (
                            <div className="mt-4">
                                <ImportarSiteForm
                                    textoBotao="Trazer dados agora"
                                    onConcluido={async (r) => {
                                        setMostrarSite(false);
                                        await recarregarEmpresa();
                                        setAviso(`Dados trazidos do site: ${r.clientes} clientes, ${r.orcamentos} orçamentos, ${r.itens} itens e ${r.funcionarios} funcionários.`);
                                    }}
                                />
                            </div>
                        ) : (
                            <div className="mt-4"><Botao variante="secundario" onClick={() => setMostrarSite(true)}><CloudDownload className="h-4 w-4" /> Conectar ao site</Botao></div>
                        )}
                    </Cartao>
                )}

                <Cartao>
                    <p className="flex items-center gap-2 font-display text-base font-semibold"><HardDrive className="h-5 w-5 text-primary" /> Armazenamento</p>
                    <p className="mt-2 text-sm text-muted-foreground">
                        {espaco ? `Usando ${mb(espaco.usage)} de ${mb(espaco.quota)} disponíveis para o app.` : 'Informação de espaço indisponível neste navegador.'}
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">
                        Importante: não use "Limpar dados do site/app" nas configurações do navegador, pois isso apaga os dados do AquaGest deste aparelho.
                    </p>
                </Cartao>
            </div>
        </AppShell>
    );
};

export default BackupPage;
