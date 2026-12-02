// Sincronização com o site (aquegest.com).
// O app trabalha sempre com os dados do aparelho; quando há internet e uma sessão
// do site, envia as alterações pendentes e recebe as novidades dos outros aparelhos.
import PocketBase, { LocalAuthStore } from 'pocketbase';
import pb from '@/lib/pocketbaseClient';
import { ClientResponseError, SINCRONIZADAS, hashSenha, interno, novoId } from '@/lib/localDb';

const URL_PADRAO = 'https://aquegest.com/hcgi/platform';
// Endereço alternativo só para testes (localStorage "aquegest_url_site").
const urlTeste = (() => {
    try { return localStorage.getItem('aquegest_url_site') || ''; } catch (_) { return ''; }
})();
export const URL_SITE = urlTeste || URL_PADRAO;
const CHAVE_ESTADO = 'aquegest_sync_estado';
const PAPEIS = ['admin', 'gerente', 'funcionario', 'cliente'];

export const remoto = new PocketBase(URL_SITE, new LocalAuthStore('aquegest_sync_sessao'));
remoto.autoCancellation(false);

// ------------------------------------------------------------ estado (para a tela)

const lerEstado = () => {
    try { return JSON.parse(localStorage.getItem(CHAVE_ESTADO) || '{}'); } catch (_) { return {}; }
};
let estado = { ultimo: '', marcas: {}, empresa: '', campoFotos: null, ...lerEstado() };
let situacao = { sincronizando: false, erro: '', pendentes: 0 };
const ouvintes = new Set();

const salvarEstado = () => {
    try { localStorage.setItem(CHAVE_ESTADO, JSON.stringify(estado)); } catch (_) { /* */ }
};

const contarPendentes = () =>
    SINCRONIZADAS.reduce((n, col) => n + interno.lista(col).filter((r) => r._pendente).length, 0) + interno.lista('_exclusoes').length;

const publicar = () => {
    situacao = { ...situacao, pendentes: contarPendentes() };
    const info = obterSituacao();
    ouvintes.forEach((cb) => { try { cb(info); } catch (_) { /* */ } });
};

export const obterSituacao = () => ({
    ...situacao,
    ativa: syncAtiva(),
    ultimo: estado.ultimo,
    online: typeof navigator === 'undefined' ? true : navigator.onLine,
    precisaEntrar: SINCRONIZACAO_HABILITADA && Boolean(estado.empresa) && !remoto.authStore.isValid,
});

export const aoMudarSituacao = (cb) => {
    ouvintes.add(cb);
    cb(obterSituacao());
    return () => ouvintes.delete(cb);
};

// Liga/desliga a sincronização com o site para todo o app.
export const SINCRONIZACAO_HABILITADA = false;

export const syncAtiva = () => SINCRONIZACAO_HABILITADA && Boolean(estado.empresa && remoto.authStore.isValid);

// ------------------------------------------------------------ utilidades

const ehErroDeRede = (err) => !err?.status || err.status === 0;

const paraEnvio = (col, rec) => {
    const d = {};
    Object.keys(rec).forEach((k) => {
        if (k.startsWith('_') || ['collectionId', 'collectionName', 'expand', 'created', 'updated'].includes(k)) return;
        d[k] = rec[k];
    });
    if (col === 'orcamentos' && Array.isArray(rec.fotos)) {
        // Se o site ainda não tem o campo "fotos", as fotos vão dentro do "snapshot".
        if (estado.campoFotos === false) {
            d.snapshot = { ...(rec.snapshot || {}), fotos: rec.fotos };
            delete d.fotos;
        }
    }
    return d;
};

export const deRemoto = (col, r, local) => {
    const rec = { ...r };
    delete rec.collectionId;
    delete rec.collectionName;
    delete rec.expand;
    if (col === 'orcamentos') {
        const fotos = Array.isArray(r.fotos) && r.fotos.length ? r.fotos : r.snapshot?.fotos;
        if (Array.isArray(fotos)) rec.fotos = fotos;
        if (rec.snapshot?.fotos) {
            rec.snapshot = { ...rec.snapshot };
            delete rec.snapshot.fotos;
        }
    }
    if (col === 'users') {
        rec.email = String(rec.email || local?.email || '').toLowerCase();
        if (local?._senha) {
            rec._senha = local._senha;
            rec._sal = local._sal;
        }
        if (rec.papel === 'superadmin') {
            rec.papel = 'admin';
            rec.empresa = estado.empresa;
        } else if (!PAPEIS.includes(rec.papel)) {
            rec.papel = local?.papel || 'funcionario';
        }
    }
    return rec;
};

const filtroDe = (col, empresa) => {
    if (col === 'empresas') return remoto.filter('id = {:e}', { e: empresa });
    if (col === 'orcamento_categorias') return remoto.filter('orcamento.empresa = {:e}', { e: empresa });
    return remoto.filter('empresa = {:e}', { e: empresa });
};

// ------------------------------------------------------------ envio

async function enviarRegistro(col, rec) {
    const dados = paraEnvio(col, rec);
    let salvo;
    if (col === 'logs' || col === 'notificacoes') {
        // registros que só são criados (o site não permite editar)
        try {
            salvo = await remoto.collection(col).create({ ...dados, id: rec.id });
        } catch (err) {
            if (err?.status !== 400) throw err;
            salvo = rec; // já existe no site
        }
    } else {
        try {
            salvo = await remoto.collection(col).update(rec.id, dados);
        } catch (err) {
            if (err?.status !== 404) throw err;
            salvo = await remoto.collection(col).create({ ...dados, id: rec.id });
        }
    }
    if (col === 'orcamentos' && Array.isArray(rec.fotos) && rec.fotos.length && estado.campoFotos !== false) {
        if (!Array.isArray(salvo.fotos)) {
            // O site não guardou as fotos: passa a mandá-las dentro do snapshot.
            estado.campoFotos = false;
            salvarEstado();
            await remoto.collection(col).update(rec.id, paraEnvio(col, rec));
        } else {
            estado.campoFotos = true;
        }
    }
    const atual = interno.obter(col, rec.id);
    if (atual && atual.updated === rec.updated) {
        const limpo = { ...atual };
        delete limpo._pendente;
        delete limpo._erroSync;
        await interno.salvar(col, limpo);
    }
}

async function enviarPendentes() {
    for (const col of SINCRONIZADAS) {
        const pendentes = interno.lista(col).filter((r) => r._pendente);
        for (const rec of pendentes) {
            try {
                // eslint-disable-next-line no-await-in-loop
                await enviarRegistro(col, rec);
            } catch (err) {
                if (ehErroDeRede(err) || err?.status === 401) throw err;
                // Recusado pelo site (permissão ou dado inválido): guarda o motivo e não tenta de novo.
                // eslint-disable-next-line no-await-in-loop
                await interno.salvar(col, { ...rec, _pendente: false, _erroSync: err?.message || 'recusado' });
                console.warn('[AquaGest] Site recusou', col, rec.id, err?.response || err);
            }
        }
    }
    for (const ex of interno.lista('_exclusoes')) {
        try {
            // eslint-disable-next-line no-await-in-loop
            await remoto.collection(ex.col).delete(ex.rid);
        } catch (err) {
            if (ehErroDeRede(err) || err?.status === 401) throw err;
        }
        // eslint-disable-next-line no-await-in-loop
        await interno.remover('_exclusoes', ex.id);
    }
}

// ------------------------------------------------------------ recebimento

const RECEBER = ['empresas', 'users', 'clientes', 'itens', 'regras_preco', 'orcamentos', 'orcamento_categorias', 'notificacoes', 'logs'];
const RECONCILIAR = ['users', 'clientes', 'itens', 'regras_preco', 'orcamentos', 'orcamento_categorias'];

async function receber() {
    const empresa = estado.empresa;
    let mudou = false;
    for (const col of RECEBER) {
        const marca = estado.marcas[col];
        let filtro = filtroDe(col, empresa);
        if (marca) filtro = `(${filtro}) && updated >= "${marca}"`;
        let lista;
        try {
            // eslint-disable-next-line no-await-in-loop
            lista = await remoto.collection(col).getFullList({ batch: 200, filter: filtro, sort: 'updated' });
        } catch (err) {
            if (ehErroDeRede(err) || err?.status === 401) throw err;
            continue; // coleção sem permissão para este usuário
        }
        for (const r of lista) {
            const local = interno.obter(col, r.id);
            if (local?._pendente) continue;
            if (local && local.updated === r.updated) continue;
            // eslint-disable-next-line no-await-in-loop
            await interno.salvar(col, deRemoto(col, r, local));
            mudou = true;
        }
        if (lista.length) estado.marcas[col] = lista[lista.length - 1].updated;
    }

    // Registros apagados no site (ou em outro aparelho) somem daqui também.
    for (const col of RECONCILIAR) {
        let ids;
        try {
            // eslint-disable-next-line no-await-in-loop
            ids = new Set((await remoto.collection(col).getFullList({ batch: 500, filter: filtroDe(col, empresa), fields: 'id' })).map((r) => r.id));
        } catch (err) {
            if (ehErroDeRede(err) || err?.status === 401) throw err;
            continue;
        }
        const locais = interno.lista(col).filter((r) => {
            if (r._pendente) return false;
            if (col === 'orcamento_categorias') return interno.obter('orcamentos', r.orcamento)?.empresa === empresa;
            return r.empresa === empresa;
        });
        for (const r of locais) {
            if (ids.has(r.id)) continue;
            if (col === 'users' && r.id === pb.authStore.record?.id) continue;
            // eslint-disable-next-line no-await-in-loop
            await interno.remover(col, r.id);
            mudou = true;
        }
    }
    return mudou;
}

// ------------------------------------------------------------ ciclo

let emAndamento = null;
let deNovo = false;

export function sincronizar() {
    if (!syncAtiva()) {
        publicar();
        return Promise.resolve(false);
    }
    if (emAndamento) {
        deNovo = true;
        return emAndamento;
    }
    emAndamento = (async () => {
        situacao = { ...situacao, sincronizando: true, erro: '' };
        publicar();
        let mudou = false;
        try {
            await interno.iniciar();
            if (!navigator.onLine) throw Object.assign(new Error('offline'), { status: 0 });
            await enviarPendentes();
            mudou = await receber();
            estado.ultimo = new Date().toISOString();
            salvarEstado();
            situacao = { ...situacao, erro: '' };
            if (mudou) interno.avisar('*', 'sync', null);
        } catch (err) {
            if (err?.status === 401) {
                remoto.authStore.clear();
                situacao = { ...situacao, erro: 'Entre de novo com internet para voltar a sincronizar.' };
            } else if (ehErroDeRede(err)) {
                situacao = { ...situacao, erro: '' };
            } else {
                situacao = { ...situacao, erro: err?.message || 'Falha ao sincronizar.' };
            }
        } finally {
            situacao = { ...situacao, sincronizando: false };
            emAndamento = null;
            publicar();
        }
        if (deNovo) {
            deNovo = false;
            return sincronizar();
        }
        return mudou;
    })();
    return emAndamento;
}

let timerAlteracao = null;
let iniciado = false;

export function iniciarSincronizacao() {
    if (iniciado || typeof window === 'undefined') return;
    iniciado = true;
    pb.ganchoUsuarios = ganchoUsuarios;
    interno.iniciar().then(() => {
        publicar();
        sincronizar();
    });
    window.addEventListener('online', () => sincronizar());
    window.addEventListener('offline', () => publicar());
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') sincronizar();
    });
    setInterval(() => sincronizar(), 2 * 60 * 1000);
    import('@/lib/localDb').then(({ aoAlterarDados }) =>
        aoAlterarDados((col, acao) => {
            if (acao === 'sync' || acao === 'reset') return;
            publicar();
            clearTimeout(timerAlteracao);
            timerAlteracao = setTimeout(() => sincronizar(), 2500);
        }),
    );
    // Renova a sessão do site enquanto houver internet, para ela não vencer.
    if (remoto.authStore.isValid && navigator.onLine) {
        remoto.collection('users').authRefresh().catch(() => {});
    }
}

// ------------------------------------------------------------ login e sessão

export function ativarSessao(token, record, empresa) {
    if (!SINCRONIZACAO_HABILITADA) return;
    remoto.authStore.save(token, record);
    if (estado.empresa !== empresa) {
        estado = { ultimo: '', marcas: {}, empresa, campoFotos: estado.campoFotos ?? null };
    }
    salvarEstado();
    publicar();
}

export function desativarSincronizacao() {
    remoto.authStore.clear();
    estado = { ultimo: '', marcas: {}, empresa: '', campoFotos: null };
    salvarEstado();
    publicar();
}

// Entra no app: com internet, confere a senha no site e atualiza a cópia local;
// sem internet (ou site fora do ar), confere a senha guardada no aparelho.
export async function entrar(email, senha) {
    const e = String(email || '').trim().toLowerCase();
    await interno.iniciar();
    if (SINCRONIZACAO_HABILITADA && navigator.onLine) {
        let auth = null;
        try {
            auth = await remoto.collection('users').authWithPassword(e, senha);
        } catch (err) {
            if (err?.status === 400) {
                // Usuário só existe neste aparelho (ex.: "começar do zero"): tenta a senha local.
                const local = interno.lista('users').find((u) => u.email === e);
                if (local && !estado.empresa) return pb.collection('users').authWithPassword(e, senha);
                throw new ClientResponseError(400, 'Failed to authenticate.');
            }
            auth = null; // site fora do alcance: segue offline
        }
        if (auth) {
            const r = auth.record;
            const local = interno.lista('users').find((u) => u.id === r.id || u.email === e);
            let empresa = r.empresa || local?.empresa || estado.empresa || '';
            if (!empresa) {
                const empresas = await remoto.collection('empresas').getFullList({ fields: 'id,nome' }).catch(() => []);
                if (empresas.length === 1) empresa = empresas[0].id;
                else {
                    remoto.authStore.clear();
                    throw new ClientResponseError(400, 'Esta conta administra várias empresas. Use "Trazer meus dados do site" na tela inicial para escolher qual.');
                }
            }
            const sal = novoId();
            const rec = deRemoto('users', { ...r, empresa: r.empresa || empresa }, local);
            if (r.papel === 'superadmin') rec.papel = 'admin';
            rec.empresa = empresa;
            rec._sal = sal;
            rec._senha = await hashSenha(senha, sal);
            if (local && local.id !== r.id) await interno.remover('users', local.id);
            await interno.salvar('users', rec);
            ativarSessao(remoto.authStore.token, r, empresa);
            const res = await pb.collection('users').authWithPassword(e, senha);
            await sincronizar();
            return res;
        }
    }
    return pb.collection('users').authWithPassword(e, senha);
}

// Cadastro e alteração de funcionários precisam passar pelo site quando a sincronização está ativa,
// porque é o site que guarda as senhas de acesso de cada um.
async function ganchoUsuarios(op, id, dados) {
    if (!syncAtiva()) return null;
    if (!navigator.onLine) {
        throw new ClientResponseError(0, 'Para cadastrar ou alterar funcionários e senhas é preciso estar com internet.');
    }
    try {
        if (op === 'create') {
            const d = { ...dados, empresa: dados.empresa || estado.empresa, emailVisibility: true };
            return await remoto.collection('users').create(d);
        }
        if (op === 'update') {
            const d = { ...dados };
            if (!d.password) {
                delete d.password;
                delete d.passwordConfirm;
            }
            delete d.email; // o site exige confirmação por e-mail para trocar o e-mail
            const meuId = remoto.authStore.record?.id;
            const r = await remoto.collection('users').update(id, d);
            if (id === meuId && dados.password) {
                await remoto.collection('users').authWithPassword(remoto.authStore.record.email, dados.password).catch(() => {});
            }
            return r;
        }
        if (op === 'delete') {
            await remoto.collection('users').delete(id);
            return null;
        }
    } catch (err) {
        if (err?.status === 404 && op !== 'create') return null;
        const msg = err?.response?.data && Object.values(err.response.data)[0]?.message;
        throw new ClientResponseError(err?.status || 400, msg || err?.message || 'O site recusou a alteração.', err?.response?.data || {});
    }
    return null;
}
