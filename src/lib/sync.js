// Sincronização entre aparelhos usando o Firebase (Google), sem depender do site antigo.
//
// O app trabalha sempre com os dados guardados no aparelho. Quando há internet,
// envia o que foi alterado aqui e recebe o que mudou nos outros aparelhos da empresa.
//
// Estrutura no Firestore:
//   usuarios/{uid}                         -> { empresa }
//   empresas/{empresa}                     -> { nome, dono }
//   empresas/{empresa}/membros/{uid}       -> { papel, ativo, email }
//   empresas/{empresa}/{colecao}/{id}      -> registros (clientes, orcamentos, ...)
//   empresas/{empresa}/fotos/{id}          -> fotos das OS (uma por documento)
import { initializeApp, deleteApp } from 'firebase/app';
import {
    EmailAuthProvider,
    createUserWithEmailAndPassword,
    connectAuthEmulator,
    getAuth,
    reauthenticateWithCredential,
    sendPasswordResetEmail,
    signInWithEmailAndPassword,
    signOut,
    updatePassword,
} from 'firebase/auth';
import {
    Timestamp,
    collection,
    connectFirestoreEmulator,
    doc,
    getDoc,
    getDocs,
    getFirestore,
    query,
    serverTimestamp,
    setDoc,
    where,
    writeBatch,
} from 'firebase/firestore';
import pb from '@/lib/pocketbaseClient';
import { PERMISSOES_FUNCIONARIO_PADRAO } from '@/lib/permissoes';
import { ClientResponseError, SINCRONIZADAS, hashSenha, interno, novoId, substituirTudo } from '@/lib/localDb';
import { firebaseConfig as configProducao } from '@/lib/firebaseConfig';

// Só para testes: com localStorage "aquegest_emulador" o app usa o emulador local do Firebase.
const usarEmulador = (() => {
    try { return localStorage.getItem('aquegest_emulador') === '1'; } catch (_) { return false; }
})();
const firebaseConfig = usarEmulador ? { apiKey: 'demo-key', projectId: 'demo-aquegest', authDomain: 'demo-aquegest.firebaseapp.com' } : configProducao;

export const SINCRONIZACAO_DISPONIVEL = Boolean(firebaseConfig);

const CHAVE_ESTADO = 'aquegest_sync_estado';
const COLECOES_REMOTAS = SINCRONIZADAS;
const PAPEIS = ['admin', 'gerente', 'funcionario'];

// Permissões que valem para a pessoa (usadas também pelas regras do Firestore)
const permissoesEfetivas = (u) => {
    const p = u?.permissoes;
    if (p && typeof p === 'object' && Object.keys(p).length) return JSON.parse(JSON.stringify(p));
    return PERMISSOES_FUNCIONARIO_PADRAO;
};

let app = null;
let auth = null;
let db = null;
if (SINCRONIZACAO_DISPONIVEL) {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    if (usarEmulador) {
        connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
        connectFirestoreEmulator(db, '127.0.0.1', 8080);
    }
}

// ------------------------------------------------------------ estado

const lerEstado = () => {
    try { return JSON.parse(localStorage.getItem(CHAVE_ESTADO) || '{}'); } catch (_) { return {}; }
};
let estado = { ultimo: '', marcas: {}, empresa: '', fotosEnviadas: {}, ...lerEstado() };
let situacao = { sincronizando: false, erro: '' };
const ouvintes = new Set();
let authPronto = false;

const salvarEstado = () => {
    try { localStorage.setItem(CHAVE_ESTADO, JSON.stringify(estado)); } catch (_) { /* */ }
};

const contarPendentes = () =>
    COLECOES_REMOTAS.reduce((n, col) => n + interno.lista(col).filter((r) => r._pendente).length, 0) + interno.lista('_exclusoes').length;

export const syncAtiva = () => SINCRONIZACAO_DISPONIVEL && Boolean(estado.empresa);
const conectado = () => Boolean(auth?.currentUser);

export const obterSituacao = () => ({
    ...situacao,
    disponivel: SINCRONIZACAO_DISPONIVEL,
    ativa: syncAtiva(),
    pendentes: syncAtiva() ? contarPendentes() : 0,
    recusados: syncAtiva() ? contarRecusados() : 0,
    ultimo: estado.ultimo,
    online: typeof navigator === 'undefined' ? true : navigator.onLine,
    precisaEntrar: syncAtiva() && authPronto && !conectado(),
});

const publicar = () => {
    const info = obterSituacao();
    ouvintes.forEach((cb) => { try { cb(info); } catch (_) { /* */ } });
};

export const aoMudarSituacao = (cb) => {
    ouvintes.add(cb);
    cb(obterSituacao());
    return () => ouvintes.delete(cb);
};

// ------------------------------------------------------------ utilidades

// Uma operação na nuvem que não responde em 45 s é tratada como internet ruim:
// o ciclo termina, o indicador para de girar e tentamos de novo depois.
const PRAZO_MS = 45000;
const comPrazo = (fn, ...args) => {
    let timer;
    const prazo = new Promise((_, rej) => {
        timer = setTimeout(() => rej(Object.assign(new Error('prazo'), { code: 'deadline-exceeded' })), PRAZO_MS);
    });
    return Promise.race([fn(...args), prazo]).finally(() => clearTimeout(timer));
};
const contarRecusados = () => COLECOES_REMOTAS.reduce((n, col) => n + interno.lista(col).filter((r) => r._erroSync).length, 0);

// Tenta enviar de novo o que a nuvem recusou antes.
export async function tentarRecusadosDeNovo() {
    for (const col of COLECOES_REMOTAS) {
        for (const r of interno.lista(col).filter((x) => x._erroSync)) {
            const novo = { ...r, _pendente: true };
            delete novo._erroSync;
            // eslint-disable-next-line no-await-in-loop
            await interno.salvar(col, novo);
        }
    }
    return sincronizar();
}

const ehErroDeRede = (err) =>
    ['unavailable', 'auth/network-request-failed', 'deadline-exceeded'].includes(err?.code) || !navigator.onLine;

const traduzirErroAuth = (err) => {
    const c = err?.code || '';
    if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email'].includes(c)) return 'E-mail ou senha incorretos.';
    if (c === 'auth/email-already-in-use') return 'Este e-mail já tem uma conta de acesso.';
    if (c === 'auth/weak-password') return 'A senha precisa ter pelo menos 6 caracteres.';
    if (c === 'auth/too-many-requests') return 'Muitas tentativas. Aguarde alguns minutos e tente de novo.';
    if (c === 'auth/network-request-failed') return 'Sem internet. Tente de novo quando tiver sinal.';
    if (c === 'auth/requires-recent-login') return 'Por segurança, saia e entre de novo antes de trocar a senha.';
    return err?.message || 'Não foi possível concluir.';
};

const refCol = (col) => collection(db, 'empresas', estado.empresa, col);
const refDoc = (col, id) => doc(db, 'empresas', estado.empresa, col, id);

const limparParaEnvio = (col, rec) => {
    const d = {};
    Object.keys(rec).forEach((k) => {
        if (k.startsWith('_') || ['collectionId', 'collectionName', 'expand'].includes(k)) return;
        if (rec[k] === undefined) return;
        d[k] = rec[k];
    });
    if (col === 'orcamentos' && Array.isArray(rec.fotos)) {
        // As fotos vão em documentos próprios; no orçamento fica só a lista (sem a imagem).
        d.fotos = rec.fotos.map((f) => ({ id: f.id, legenda: f.legenda || '', criado: f.criado || '' }));
    }
    return JSON.parse(JSON.stringify(d));
};

// ------------------------------------------------------------ envio

async function enviarFotos(rec) {
    const enviadas = estado.fotosEnviadas[rec.id] || [];
    for (const f of rec.fotos || []) {
        if (!f?.data || enviadas.includes(f.id)) continue;
        // eslint-disable-next-line no-await-in-loop
        await comPrazo(setDoc, refDoc('fotos', f.id), { orcamento: rec.id, data: f.data, criado: f.criado || '', _srv: serverTimestamp() });
        enviadas.push(f.id);
        estado.fotosEnviadas[rec.id] = enviadas;
        salvarEstado();
    }
}

async function enviarPendentes() {
    for (const col of COLECOES_REMOTAS) {
        const pendentes = interno.lista(col).filter((r) => r._pendente);
        for (const rec of pendentes) {
            if (col === 'users' && rec.empresa !== estado.empresa) continue;
            if (col !== 'users' && col !== 'empresas' && rec.empresa && rec.empresa !== estado.empresa) continue;
            try {
                if (col === 'orcamentos') await enviarFotos(rec);
                if (col === 'empresas') {
                    // eslint-disable-next-line no-await-in-loop
                    await comPrazo(setDoc, doc(db, 'empresas', estado.empresa), { ...limparParaEnvio(col, rec), _srv: serverTimestamp() }, { merge: true });
                } else if (col === 'users' && !PAPEIS.includes(rec.papel)) {
                    // perfil vazio/inválido neste aparelho: não apaga o perfil que está na empresa
                    const dados = { ...limparParaEnvio(col, rec), _excluido: false, _srv: serverTimestamp() };
                    delete dados.papel;
                    // eslint-disable-next-line no-await-in-loop
                    await comPrazo(setDoc, refDoc(col, rec.id), dados, { merge: true });
                } else {
                    // eslint-disable-next-line no-await-in-loop
                    await comPrazo(setDoc, refDoc(col, rec.id), { ...limparParaEnvio(col, rec), _excluido: false, _srv: serverTimestamp() });
                }
                if (col === 'users' && rec.uid && PAPEIS.includes(rec.papel) && ['admin', 'gerente'].includes(pb.authStore.record?.papel)) {
                    // eslint-disable-next-line no-await-in-loop
                    await comPrazo(setDoc, refDoc('membros', rec.uid), { papel: PAPEIS.includes(rec.papel) ? rec.papel : 'funcionario', ativo: rec.ativo !== false, email: rec.email, usuario: rec.id, permissoes: permissoesEfetivas(rec) });
                }
                const atual = interno.obter(col, rec.id);
                if (atual && atual.updated === rec.updated) {
                    const limpo = { ...atual };
                    delete limpo._pendente;
                    delete limpo._erroSync;
                    // eslint-disable-next-line no-await-in-loop
                    await interno.salvar(col, limpo);
                }
            } catch (err) {
                if (ehErroDeRede(err) || err?.code === 'unauthenticated') throw err;
                // eslint-disable-next-line no-await-in-loop
                await interno.salvar(col, { ...rec, _pendente: false, _erroSync: err?.code || err?.message || 'recusado' });
                console.warn('[AquaGest] Sincronização recusou', col, rec.id, err);
            }
        }
    }
    for (const ex of interno.lista('_exclusoes')) {
        if (COLECOES_REMOTAS.includes(ex.col) && ex.col !== 'empresas') {
            try {
                // eslint-disable-next-line no-await-in-loop
                await comPrazo(setDoc, refDoc(ex.col, ex.rid), { id: ex.rid, _excluido: true, _srv: serverTimestamp() });
            } catch (err) {
                if (ehErroDeRede(err)) throw err;
            }
        }
        // eslint-disable-next-line no-await-in-loop
        await interno.remover('_exclusoes', ex.id);
    }
}

// ------------------------------------------------------------ recebimento

const tsParaTexto = (ts) => (ts?.toMillis ? String(ts.toMillis()) : '');

async function receberColecao(col) {
    const marca = estado.marcas[col];
    const base = col === 'empresas' ? null : refCol(col);
    let docs;
    if (col === 'empresas') {
        const d = await comPrazo(getDoc, doc(db, 'empresas', estado.empresa));
        docs = d.exists() ? [d] : [];
    } else {
        const q = marca ? query(base, where('_srv', '>', Timestamp.fromMillis(Number(marca)))) : base;
        docs = (await comPrazo(getDocs, q)).docs;
    }
    let mudou = false;
    let maior = Number(marca || 0);
    for (const d of docs) {
        const r = d.data();
        const ms = r._srv?.toMillis ? r._srv.toMillis() : 0;
        if (ms > maior) maior = ms;
        // a empresa vem sempre inteira: só conta como novidade se mudou desde a última vez
        if (col === 'empresas' && marca && ms && ms <= Number(marca)) continue;
        const id = col === 'empresas' ? estado.empresa : d.id;
        const local = interno.obter(col, id);
        if (local?._pendente) continue;
        // é a mesma versão que já está no aparelho (por exemplo, o que este aparelho acabou de enviar)
        if (local && !r._excluido && r.updated && local.updated === r.updated && col !== 'users') continue;
        if (r._excluido) {
            if (local) {
                // eslint-disable-next-line no-await-in-loop
                await interno.remover(col, id);
                mudou = true;
            }
            continue;
        }
        const rec = { ...r, id };
        delete rec._srv;
        delete rec._excluido;
        delete rec.dono;
        if (col === 'users') {
            if (local?._senha) {
                rec._senha = local._senha;
                rec._sal = local._sal;
            }
            if (!PAPEIS.includes(rec.papel) && rec.papel !== 'cliente') rec.papel = local?.papel || 'funcionario';
        }
        if (col === 'orcamentos' && Array.isArray(r.fotos)) {
            const fotosLocais = new Map((local?.fotos || []).map((f) => [f.id, f]));
            const fotos = [];
            for (const meta of r.fotos) {
                let data = fotosLocais.get(meta.id)?.data;
                if (!data) {
                    // eslint-disable-next-line no-await-in-loop
                    const fd = await comPrazo(getDoc, refDoc('fotos', meta.id));
                    data = fd.exists() ? fd.data().data : '';
                }
                if (data) fotos.push({ ...meta, data });
            }
            rec.fotos = fotos;
            estado.fotosEnviadas[id] = fotos.map((f) => f.id);
        }
        // eslint-disable-next-line no-await-in-loop
        await interno.salvar(col, rec);
        // perfil/permissões da pessoa que está usando o aparelho mudaram: vale na hora
        if (col === 'users' && pb.authStore.record?.id === id) {
            pb.authStore.save(pb.authStore.token, interno.publico('users', interno.obter('users', id)));
        }
        mudou = true;
    }
    if (maior) estado.marcas[col] = String(maior);
    return mudou;
}

async function receber() {
    let mudou = false;
    for (const col of COLECOES_REMOTAS) {
        try {
            // eslint-disable-next-line no-await-in-loop
            if (await receberColecao(col)) mudou = true;
        } catch (err) {
            if (ehErroDeRede(err)) throw err;
            console.warn('[AquaGest] Falha ao receber', col, err);
        }
    }
    return mudou;
}

// ------------------------------------------------------------ ciclo

let emAndamento = null;
let deNovo = false;

export function sincronizar() {
    if (!syncAtiva() || !conectado() || !navigator.onLine) {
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
            await enviarPendentes();
            mudou = await receber();
            estado.ultimo = new Date().toISOString();
            salvarEstado();
            situacao = { ...situacao, erro: '' };
            if (mudou) interno.avisar('*', 'sync', null);
        } catch (err) {
            situacao = {
                ...situacao,
                erro: err?.code === 'deadline-exceeded' ? 'Internet lenta. Tentaremos de novo.' : ehErroDeRede(err) ? '' : 'Falha ao sincronizar. Tentaremos de novo.',
            };
            if (!ehErroDeRede(err)) console.warn('[AquaGest] Falha na sincronização', err);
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
    if (!SINCRONIZACAO_DISPONIVEL) return;
    pb.ganchoUsuarios = ganchoUsuarios;
    auth.onAuthStateChanged(() => {
        authPronto = true;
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
        aoAlterarDados((_col, acao) => {
            if (acao === 'sync' || acao === 'reset') return;
            publicar();
            clearTimeout(timerAlteracao);
            timerAlteracao = setTimeout(() => sincronizar(), 2500);
        }),
    );
}

// ------------------------------------------------------------ ativar (administrador)

// Liga a sincronização para a empresa deste aparelho e envia todos os dados.
export async function ativarSincronizacao(senha) {
    if (!SINCRONIZACAO_DISPONIVEL) throw new Error('Sincronização ainda não configurada.');
    if (!navigator.onLine) throw new Error('É preciso estar com internet para ativar.');
    const eu = pb.authStore.record;
    const local = interno.obter('users', eu.id);
    if (!local || (await hashSenha(senha, local._sal)) !== local._senha) throw new Error('Senha incorreta.');
    let cred;
    try {
        cred = await createUserWithEmailAndPassword(auth, eu.email, senha);
    } catch (err) {
        if (err?.code !== 'auth/email-already-in-use') throw new Error(traduzirErroAuth(err));
        try {
            cred = await signInWithEmailAndPassword(auth, eu.email, senha);
        } catch (e2) {
            throw new Error('Este e-mail já tem conta na sincronização com outra senha. Use a senha de lá.');
        }
    }
    const uid = cred.user.uid;
    const empresaId = eu.empresa;
    const emp = interno.obter('empresas', empresaId);
    const ref = doc(db, 'empresas', empresaId);
    const existente = await getDoc(ref).catch(() => null);
    if (!existente?.exists()) {
        await setDoc(ref, { ...limparParaEnvio('empresas', emp || { nome: '' }), dono: uid, _srv: serverTimestamp() });
    }
    await setDoc(doc(db, 'empresas', empresaId, 'membros', uid), { papel: 'admin', ativo: true, email: eu.email, usuario: eu.id });
    await setDoc(doc(db, 'usuarios', uid), { empresa: empresaId });

    estado = { ultimo: '', marcas: {}, empresa: empresaId, fotosEnviadas: {}, versao: 2 };
    salvarEstado();
    // Marca tudo desta empresa para envio.
    for (const col of COLECOES_REMOTAS) {
        for (const r of interno.lista(col)) {
            const daEmpresa =
                col === 'empresas' ? r.id === empresaId
                    : col === 'orcamento_categorias' ? interno.obter('orcamentos', r.orcamento)?.empresa === empresaId
                        : r.empresa === empresaId;
            if (!daEmpresa) continue;
            const extra = col === 'users' && r.id === eu.id ? { uid } : {};
            // eslint-disable-next-line no-await-in-loop
            await interno.salvar(col, { ...r, ...extra, _pendente: true });
        }
    }
    publicar();
    await sincronizar();
}

// Novo aparelho: entra com a conta da empresa e baixa todos os dados.
export async function entrarEmNovoAparelho(email, senha, aoProgresso = () => {}) {
    if (!SINCRONIZACAO_DISPONIVEL) throw new Error('Sincronização ainda não configurada.');
    const e = String(email || '').trim().toLowerCase();
    let cred;
    try {
        cred = await signInWithEmailAndPassword(auth, e, senha);
    } catch (err) {
        throw new Error(traduzirErroAuth(err));
    }
    aoProgresso('Procurando a sua empresa...');
    const u = await getDoc(doc(db, 'usuarios', cred.user.uid));
    if (!u.exists()) {
        await signOut(auth);
        throw new Error('Esta conta não está ligada a nenhuma empresa. Peça ao administrador para cadastrar você.');
    }
    const anterior = estado;
    const empresaConta = u.data().empresa;
    await interno.iniciar();
    // Aparelho entrando na conta da empresa: o que havia nele antes (de outra configuração)
    // não pode passar por cima dos dados da empresa. Só mantém se este aparelho já estava
    // sincronizando com esta mesma empresa.
    if (!(anterior?.empresa === empresaConta && anterior?.versao === 2)) {
        aoProgresso('Preparando o aparelho...');
        await substituirTudo({ dados: {} });
    }
    estado = { ultimo: '', marcas: {}, empresa: empresaConta, fotosEnviadas: {}, versao: 2 };
    salvarEstado();
    aoProgresso('Baixando os dados da empresa...');
    await receber();
    estado.ultimo = new Date().toISOString();
    salvarEstado();
    await guardarSenhaLocal(cred.user.uid, e, senha);
    publicar();
    return pb.collection('users').authWithPassword(e, senha);
}

async function guardarSenhaLocal(uid, email, senha) {
    let local = interno.lista('users').find((x) => x.uid === uid) || interno.lista('users').find((x) => String(x.email || '').toLowerCase() === email);
    const sal = novoId();
    const h = await hashSenha(senha, sal);
    // O perfil (administrador, gerente, funcionário) que vale é o cadastrado na empresa.
    const m = await getDoc(doc(db, 'empresas', estado.empresa, 'membros', uid)).catch(() => null);
    const papelEmpresa = PAPEIS.includes(m?.data()?.papel) ? m.data().papel : null;
    if (!local) {
        local = { id: uid, uid, email, nome: email, papel: papelEmpresa || 'funcionario', ativo: true, empresa: estado.empresa, created: '', updated: '' };
    }
    const papel = papelEmpresa || (PAPEIS.includes(local.papel) ? local.papel : 'funcionario');
    await interno.salvar('users', { ...local, uid, email, papel, empresa: estado.empresa || local.empresa, ativo: true, troca_senha: false, _sal: sal, _senha: h });
}

// ------------------------------------------------------------ login

// Com a sincronização ligada e internet, a senha é conferida na conta da empresa
// (assim uma senha trocada em outro aparelho vale aqui também). Sem internet, vale a do aparelho.
export async function entrar(email, senha) {
    const e = String(email || '').trim().toLowerCase();
    await interno.iniciar();
    if (syncAtiva() && navigator.onLine) {
        const local = interno.lista('users').find((u) => String(u.email || '').trim().toLowerCase() === e);
        {
            try {
                const cred = await signInWithEmailAndPassword(auth, e, senha);
                await guardarSenhaLocal(cred.user.uid, e, senha);
                const res = await pb.collection('users').authWithPassword(e, senha);
                sincronizar();
                return res;
            } catch (err) {
                if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found'].includes(err?.code) && local?.uid) {
                    throw new ClientResponseError(400, 'Failed to authenticate.');
                }
                // sem conta na sincronização ou sem rede: segue com a senha do aparelho
            }
        }
    }
    return pb.collection('users').authWithPassword(e, senha);
}

export async function sairDaConta() {
    if (auth?.currentUser) await signOut(auth).catch(() => {});
    publicar();
}

export async function enviarEmailNovaSenha(email) {
    if (!SINCRONIZACAO_DISPONIVEL) throw new Error('indisponível');
    await sendPasswordResetEmail(auth, String(email || '').trim().toLowerCase());
}

// ------------------------------------------------------------ funcionários

// Com a sincronização ligada, criar acesso ou trocar senha de alguém também
// cria/atualiza a conta dessa pessoa na sincronização (precisa de internet).
async function ganchoUsuarios(op, id, dados) {
    if (!syncAtiva() || !conectado()) return null;
    const temSenha = Boolean(dados?.password);
    if (op === 'delete') {
        // Bloqueia o acesso da pessoa removida aos dados da empresa.
        const alvoEx = interno.obter('users', id);
        if (!alvoEx?.uid) return null;
        if (!navigator.onLine) throw new ClientResponseError(0, 'Para remover o acesso de alguém é preciso estar com internet.');
        await setDoc(doc(db, 'empresas', estado.empresa, 'membros', alvoEx.uid), { ativo: false }, { merge: true });
        return null;
    }
    if (!temSenha) return null;
    if (!navigator.onLine) throw new ClientResponseError(0, 'Para criar acesso ou trocar senha é preciso estar com internet.');
    const meuId = pb.authStore.record?.id;
    const alvo = op === 'update' ? interno.obter('users', id) : null;
    try {
        if (op === 'update' && id === meuId && auth.currentUser) {
            if (dados.oldPassword) {
                await reauthenticateWithCredential(auth.currentUser, EmailAuthProvider.credential(auth.currentUser.email, dados.oldPassword));
            }
            await updatePassword(auth.currentUser, dados.password);
            return null;
        }
        if (op === 'update' && alvo?.uid) {
            throw new ClientResponseError(400, 'Esta pessoa já tem acesso. Para trocar a senha dela, use "Esqueci minha senha" na tela de entrada do app dela.');
        }
        // Cria a conta numa instância separada, para não desconectar quem está usando o app.
        const nome = `aux-${novoId()}`;
        const appAux = initializeApp(firebaseConfig, nome);
        try {
            const authAux = getAuth(appAux);
            if (usarEmulador) connectAuthEmulator(authAux, 'http://127.0.0.1:9099', { disableWarnings: true });
            const email = String(dados.email || alvo?.email || '').trim().toLowerCase();
            const cred = await createUserWithEmailAndPassword(authAux, email, dados.password);
            const uid = cred.user.uid;
            const papel = PAPEIS.includes(dados.papel || alvo?.papel) ? dados.papel || alvo?.papel : 'funcionario';
            const lote = writeBatch(db);
            lote.set(doc(db, 'empresas', estado.empresa, 'membros', uid), { papel, ativo: true, email, usuario: alvo?.id || uid, permissoes: permissoesEfetivas({ ...(alvo || {}), ...(dados || {}), papel }) });
            lote.set(doc(db, 'usuarios', uid), { empresa: estado.empresa });
            await lote.commit();
            await signOut(authAux).catch(() => {});
            if (op === 'create') return { id: uid, uid };
            await interno.salvar('users', { ...alvo, uid, _pendente: true });
            dados.uid = uid;
            return { id, uid };
        } finally {
            deleteApp(appAux).catch(() => {});
        }
    } catch (err) {
        if (err instanceof ClientResponseError) throw err;
        throw new ClientResponseError(400, traduzirErroAuth(err));
    }
}
