// Entrada no app: senha do aparelho, ou da conta da empresa no Firebase quando a sincronização
// está ligada. Se não der certo, o erro diz o motivo (conta não existe neste aparelho,
// conta sem senha neste aparelho, conta desativada ou senha errada).
import { usuarioPorEmail } from '@/lib/localDb';
import { entrar } from '@/lib/sync';

export async function entrarComRecuperacao(email, senha) {
    const e = String(email || '').trim().toLowerCase();
    try {
        return await entrar(e, senha);
    } catch (erro) {
        const u = await usuarioPorEmail(e);
        erro.motivo = !u ? 'sem_conta' : !u._senha ? 'sem_senha' : u.ativo === false ? 'inativo' : 'senha';
        throw erro;
    }
}
