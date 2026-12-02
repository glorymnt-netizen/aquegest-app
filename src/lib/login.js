// Entrada no app com recuperação automática:
// 1) senha do aparelho (e da sincronização, se ligada);
// 2) se falhar e houver internet, tenta a mesma senha na conta do site (aquegest.com).
//    Se o site aceitar, a senha deste aparelho passa a ser essa, e se a conta ainda não
//    existir aqui os dados da empresa são trazidos do site.
// 3) se nada der certo, o erro diz o motivo (conta não existe neste aparelho, conta sem senha
//    neste aparelho ou senha errada).
import pb from '@/lib/pocketbaseClient';
import { hashSenha, interno, novoId, usuarioPorEmail } from '@/lib/localDb';
import { entrar } from '@/lib/sync';
import { conectarSite, importarDoSite } from '@/lib/configuracaoInicial';

const comPrazo = (promessa, ms) =>
    Promise.race([promessa, new Promise((_, rej) => setTimeout(() => rej(new Error('tempo')), ms))]);

async function entrarPeloSite(email, senha) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;
    let con;
    try {
        let url;
        try { url = localStorage.getItem('aquegest_url_site') || undefined; } catch (_) { /* */ }
        con = await comPrazo(conectarSite({ url, email, senha }), 12000);
    } catch (_) {
        return null;
    }
    const local = await usuarioPorEmail(email);
    if (local) {
        const sal = novoId();
        await interno.salvar('users', { ...local, ativo: true, _sal: sal, _senha: await hashSenha(senha, sal) });
        return pb.collection('users').authWithPassword(email, senha);
    }
    const empresaId = con.usuario?.empresa || con.empresas?.[0]?.id;
    if (!empresaId) return null;
    await importarDoSite({ remoto: con.remoto, empresaId, email, senha });
    return { record: pb.authStore.record, token: pb.authStore.token, trouxeDoSite: true };
}

export async function entrarComRecuperacao(email, senha) {
    const e = String(email || '').trim().toLowerCase();
    try {
        return await entrar(e, senha);
    } catch (erro) {
        const peloSite = await entrarPeloSite(e, senha).catch(() => null);
        if (peloSite) return peloSite;
        const u = await usuarioPorEmail(e);
        erro.motivo = !u ? 'sem_conta' : !u._senha ? 'sem_senha' : u.ativo === false ? 'inativo' : 'senha';
        throw erro;
    }
}
