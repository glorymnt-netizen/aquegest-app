import { entrarComRecuperacao } from '@/lib/login';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import pb from '@/lib/pocketbaseClient';
import { temPermissao as _temPermissao } from '@/lib/permissoes';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(pb.authStore.record);
    const [empresa, setEmpresa] = useState(null);
    const [carregandoEmpresa, setCarregandoEmpresa] = useState(false);
    const [erroEmpresa, setErroEmpresa] = useState('');

    useEffect(() => pb.authStore.onChange((_token, record) => setUser(record)), []);

    const carregarEmpresa = useCallback(async () => {
        const id = pb.authStore.record?.empresa;
        if (!id) {
            setEmpresa(null);
            return null;
        }
        setCarregandoEmpresa(true);
        setErroEmpresa('');
        try {
            const rec = await pb.collection('empresas').getOne(id);
            setEmpresa(rec);
            return rec;
        } catch (err) {
            console.error('[AquaGest] Falha ao carregar empresa vinculada', {
                empresaId: id,
                status: err?.status,
                mensagem: err?.message,
                resposta: err?.response,
            });
            setEmpresa(null);
            if (err?.status === 404) {
                // Company was deleted — the session is invalid; force logout so the
                // user sees a clean login page instead of a broken dashboard.
                console.warn('[AquaGest] Empresa vinculada não existe mais. Encerrando sessão.');
                pb.authStore.clear();
                return null;
            }
            setErroEmpresa(
                err?.status === 403
                    ? 'Sem permissão para acessar os dados da empresa vinculada.'
                    : 'Falha de conexão ao carregar a empresa. Tente novamente.',
            );
            return null;
        } finally {
            setCarregandoEmpresa(false);
        }
    }, []);

    useEffect(() => {
        carregarEmpresa();
    }, [user?.id, user?.empresa, carregarEmpresa]);

    const papel = user?.papel || null;

    const value = useMemo(
        () => ({
            user,
            empresa,
            papel,
            carregandoEmpresa,
            erroEmpresa,
            isAuthed: pb.authStore.isValid,
            isSuper: papel === 'superadmin',
            podeGerenciar: ['superadmin', 'admin', 'gerente'].includes(papel),
            temPermissao: (chave) => {
                if (!chave || typeof chave !== 'string') return false;
                try {
                    return _temPermissao(pb.authStore.record, chave);
                } catch (err) {
                    console.error('[AquaGest] Falha ao avaliar permissão', chave, err);
                    return false;
                }
            },
            recarregarEmpresa: carregarEmpresa,
            login: (email, password) => entrarComRecuperacao(email, password),
            signup: async (email, password, extraFields = {}) => {
                await pb.collection('users').create({ email, password, passwordConfirm: password, ...extraFields });

                return pb.collection('users').authWithPassword(email, password);
            },
            logout: () => pb.authStore.clear(),
        }),
        [user, empresa, papel, carregandoEmpresa, erroEmpresa, carregarEmpresa],
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

export default AuthContext;
