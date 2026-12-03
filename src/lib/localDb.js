// Banco de dados local (offline) com a mesma interface usada do SDK do PocketBase.
// Todos os dados ficam no próprio aparelho (IndexedDB). Nada é enviado para a internet.

const DB_NAME = 'aquegest-offline';
const STORE = 'records';
const AUTH_KEY = 'aquegest_auth';

// Relações entre coleções (usadas para "expand" e exclusão em cascata)
export const RELACOES = {
    users: { empresa: 'empresas' },
    clientes: { empresa: 'empresas' },
    itens: { empresa: 'empresas' },
    regras_preco: { empresa: 'empresas' },
    orcamentos: { empresa: 'empresas', cliente: 'clientes' },
    orcamento_categorias: { orcamento: 'orcamentos' },
    notificacoes: { empresa: 'empresas' },
    logs: { empresa: 'empresas' },
    historico_emails: { empresa: 'empresas' },
};

const CASCATA = {
    orcamentos: [['orcamento_categorias', 'orcamento']],
    empresas: [
        ['clientes', 'empresa'],
        ['itens', 'empresa'],
        ['regras_preco', 'empresa'],
        ['orcamentos', 'empresa'],
        ['notificacoes', 'empresa'],
        ['logs', 'empresa'],
    ],
};

// Coleções enviadas ao Firebase quando a sincronização está ativa
export const SINCRONIZADAS = ['empresas', 'users', 'clientes', 'itens', 'regras_preco', 'orcamentos', 'orcamento_categorias', 'notificacoes', 'logs'];

export const COLECOES = [
    'empresas',
    'users',
    'clientes',
    'itens',
    'regras_preco',
    'orcamentos',
    'orcamento_categorias',
    'notificacoes',
    'logs',
    'catalogo_mestre',
    'historico_emails',
];

// ---------------------------------------------------------------- erros

export class ClientResponseError extends Error {
    constructor(status, message, data = {}) {
        super(message);
        this.name = 'ClientResponseError';
        this.status = status;
        this.response = { code: status, message, data };
        this.data = this.response;
        this.isAbort = false;
    }
}

// ---------------------------------------------------------------- IndexedDB

let idb = null;
const memoria = new Map(); // nome da coleção -> Map(id -> registro)

const abrirIdb = () =>
    new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });

const tx = (modo, fn) =>
    new Promise((resolve, reject) => {
        const t = idb.transaction(STORE, modo);
        const store = t.objectStore(STORE);
        const resultado = fn(store);
        t.oncomplete = () => resolve(resultado?.result ?? resultado);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error);
    });

const chave = (col, id) => `${col}/${id}`;

const colecao = (nome) => {
    if (!memoria.has(nome)) memoria.set(nome, new Map());
    return memoria.get(nome);
};

const gravar = (col, rec) => tx('readwrite', (s) => s.put(rec, chave(col, rec.id)));
const apagar = (col, id) => tx('readwrite', (s) => s.delete(chave(col, id)));

let iniciado = null;
export function iniciarBanco() {
    if (iniciado) return iniciado;
    iniciado = (async () => {
        idb = await abrirIdb();
        const todos = await new Promise((resolve, reject) => {
            const t = idb.transaction(STORE, 'readonly');
            const req = t.objectStore(STORE).openCursor();
            const lista = [];
            req.onsuccess = () => {
                const c = req.result;
                if (c) {
                    lista.push([String(c.key), c.value]);
                    c.continue();
                } else resolve(lista);
            };
            req.onerror = () => reject(req.error);
        });
        todos.forEach(([k, v]) => {
            const col = k.slice(0, k.indexOf('/'));
            colecao(col).set(v.id, v);
        });
        try {
            if (navigator.storage?.persist) await navigator.storage.persist();
        } catch (_) {
            /* opcional */
        }
    })();
    return iniciado;
}

// ---------------------------------------------------------------- utilidades

const ALFABETO = 'abcdefghijklmnopqrstuvwxyz0123456789';
export const novoId = () => {
    const bytes = crypto.getRandomValues(new Uint8Array(15));
    return Array.from(bytes, (b) => ALFABETO[b % 36]).join('');
};

const agora = () => new Date().toISOString().replace('T', ' ');

const clonar = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

export async function hashSenha(senha, sal) {
    const dados = new TextEncoder().encode(`${sal}:${senha}`);
    if (crypto?.subtle) {
        const buf = await crypto.subtle.digest('SHA-256', dados);
        return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
    }
    // alternativa simples caso o navegador não ofereça crypto.subtle (conexão sem https)
    let h = 5381;
    for (const b of dados) h = ((h << 5) + h + b) >>> 0;
    return `fb${h.toString(16)}`;
}

const publico = (col, rec) => {
    const r = clonar(rec);
    Object.keys(r).forEach((k) => {
        if (k.startsWith('_')) delete r[k];
    });
    r.collectionName = col;
    r.collectionId = col;
    return r;
};

// ---------------------------------------------------------------- filtros

function tokenizar(src) {
    const tokens = [];
    let i = 0;
    while (i < src.length) {
        const c = src[i];
        if (/\s/.test(c)) { i++; continue; }
        if (c === '(' || c === ')') { tokens.push({ t: c }); i++; continue; }
        if (src.startsWith('&&', i)) { tokens.push({ t: '&&' }); i += 2; continue; }
        if (src.startsWith('||', i)) { tokens.push({ t: '||' }); i += 2; continue; }
        const op = ['!=', '>=', '<=', '!~', '?=', '?!=', '=', '>', '<', '~'].find((o) => src.startsWith(o, i));
        if (op) { tokens.push({ t: 'op', v: op.replace('?', '') }); i += op.length; continue; }
        if (c === '"' || c === "'") {
            let j = i + 1;
            let s = '';
            while (j < src.length && src[j] !== c) {
                if (src[j] === '\\' && j + 1 < src.length) { s += src[j + 1]; j += 2; continue; }
                s += src[j++];
            }
            tokens.push({ t: 'val', v: s });
            i = j + 1;
            continue;
        }
        let j = i;
        while (j < src.length && /[\w.@:\-]/.test(src[j])) j++;
        if (j === i) throw new Error(`Filtro inválido: ${src}`);
        const palavra = src.slice(i, j);
        if (palavra === 'true') tokens.push({ t: 'val', v: true });
        else if (palavra === 'false') tokens.push({ t: 'val', v: false });
        else if (palavra === 'null') tokens.push({ t: 'val', v: null });
        else if (/^-?\d+(\.\d+)?$/.test(palavra)) tokens.push({ t: 'val', v: Number(palavra) });
        else tokens.push({ t: 'campo', v: palavra });
        i = j;
    }
    return tokens;
}

function compilarFiltro(src) {
    if (!src || !String(src).trim()) return () => true;
    const tokens = tokenizar(String(src));
    let p = 0;
    const ver = () => tokens[p];

    const termo = () => {
        const tk = tokens[p++];
        if (!tk) throw new Error('Filtro incompleto');
        if (tk.t === 'campo') return (r) => obterCampo(r, tk.v);
        if (tk.t === 'val') return () => tk.v;
        throw new Error('Filtro inválido');
    };

    const comparacao = () => {
        if (ver()?.t === '(') {
            p++;
            const e = ou();
            p++; // ')'
            return e;
        }
        const a = termo();
        const op = tokens[p++];
        const b = termo();
        return (r) => comparar(a(r), op.v, b(r));
    };

    const e = () => {
        let esq = comparacao();
        while (ver()?.t === '&&') {
            p++;
            const l = esq;
            const d = comparacao();
            esq = (r) => l(r) && d(r);
        }
        return esq;
    };

    const ou = () => {
        let esq = e();
        while (ver()?.t === '||') {
            p++;
            const l = esq;
            const d = e();
            esq = (r) => l(r) || d(r);
        }
        return esq;
    };

    return ou();
}

function obterCampo(rec, caminho) {
    const partes = caminho.split('.');
    let atual = rec;
    let col = rec?.__col;
    for (let i = 0; i < partes.length; i++) {
        if (atual == null) return null;
        const nome = partes[i];
        let valor = atual[nome];
        if (i < partes.length - 1 && col && RELACOES[col]?.[nome]) {
            const alvo = RELACOES[col][nome];
            valor = valor ? { ...colecao(alvo).get(valor), __col: alvo } : null;
            col = alvo;
        }
        atual = valor;
    }
    return atual;
}

const normalizar = (v) => (v === undefined || v === null ? '' : v);

function comparar(a, op, b) {
    if (typeof b === 'boolean') a = Boolean(a);
    else if (typeof a === 'boolean' && typeof b !== 'boolean') b = Boolean(b);
    const x = normalizar(a);
    const y = normalizar(b);
    switch (op) {
        case '=': return x === y || String(x) === String(y);
        case '!=': return !(x === y || String(x) === String(y));
        case '>': return x > y;
        case '>=': return x >= y;
        case '<': return x < y;
        case '<=': return x <= y;
        case '~': return String(x).toLowerCase().includes(String(y).toLowerCase().replace(/%/g, ''));
        case '!~': return !String(x).toLowerCase().includes(String(y).toLowerCase().replace(/%/g, ''));
        default: return false;
    }
}

function ordenar(lista, sort) {
    if (!sort) return lista;
    const regras = String(sort)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => (s.startsWith('-') ? [s.slice(1), -1] : [s.replace(/^\+/, ''), 1]));
    return lista.sort((a, b) => {
        for (const [campo, dir] of regras) {
            if (campo === '@random') return Math.random() - 0.5;
            const x = normalizar(a[campo]);
            const y = normalizar(b[campo]);
            if (x === y) continue;
            if (typeof x === 'number' && typeof y === 'number') return (x - y) * dir;
            return String(x).localeCompare(String(y), 'pt-BR', { numeric: true }) * dir;
        }
        return 0;
    });
}

function expandir(col, rec, expand) {
    if (!expand) return rec;
    const campos = String(expand).split(',').map((s) => s.trim()).filter(Boolean);
    const exp = {};
    campos.forEach((campo) => {
        const [primeiro, ...resto] = campo.split('.');
        const alvo = RELACOES[col]?.[primeiro];
        if (!alvo || !rec[primeiro]) return;
        const rel = colecao(alvo).get(rec[primeiro]);
        if (!rel) return;
        exp[primeiro] = expandir(alvo, publico(alvo, rel), resto.join('.'));
    });
    if (Object.keys(exp).length) rec.expand = exp;
    return rec;
}

// ---------------------------------------------------------------- auth store

class AuthStore {
    constructor() {
        this._cbs = new Set();
        this.token = '';
        this.record = null;
        try {
            const salvo = JSON.parse(localStorage.getItem(AUTH_KEY) || 'null');
            if (salvo?.token && salvo?.record) {
                this.token = salvo.token;
                this.record = salvo.record;
            }
        } catch (_) {
            /* sem sessão salva */
        }
    }

    get isValid() {
        return Boolean(this.token && this.record);
    }

    get model() {
        return this.record;
    }

    get isSuperuser() {
        return false;
    }

    save(token, record) {
        this.token = token || '';
        this.record = record || null;
        try {
            if (this.token) localStorage.setItem(AUTH_KEY, JSON.stringify({ token: this.token, record: this.record }));
            else localStorage.removeItem(AUTH_KEY);
        } catch (_) {
            /* ignorar */
        }
        this._cbs.forEach((cb) => {
            try { cb(this.token, this.record); } catch (_) { /* ignorar */ }
        });
    }

    clear() {
        this.save('', null);
    }

    onChange(cb, imediato = false) {
        this._cbs.add(cb);
        if (imediato) cb(this.token, this.record);
        return () => this._cbs.delete(cb);
    }
}

// ---------------------------------------------------------------- coleção

const ouvintes = new Set();
export const aoAlterarDados = (cb) => {
    ouvintes.add(cb);
    return () => ouvintes.delete(cb);
};
const avisar = (col, acao, rec) => ouvintes.forEach((cb) => { try { cb(col, acao, rec); } catch (_) { /* */ } });

class ColecaoLocal {
    constructor(client, nome) {
        this.client = client;
        this.nome = nome;
    }

    _listar(opts = {}) {
        const filtro = compilarFiltro(opts.filter);
        const lista = [];
        colecao(this.nome).forEach((r) => {
            const comCol = { ...r, __col: this.nome };
            if (filtro(comCol)) lista.push(r);
        });
        return ordenar(lista, opts.sort);
    }

    _saida(rec, opts = {}) {
        return expandir(this.nome, publico(this.nome, rec), opts.expand);
    }

    async getList(page = 1, perPage = 30, opts = {}) {
        await iniciarBanco();
        const todos = this._listar(opts);
        const inicio = (page - 1) * perPage;
        const items = todos.slice(inicio, inicio + perPage).map((r) => this._saida(r, opts));
        return {
            page,
            perPage,
            totalItems: todos.length,
            totalPages: Math.max(1, Math.ceil(todos.length / perPage)),
            items,
        };
    }

    async getFullList(a, b) {
        await iniciarBanco();
        const opts = typeof a === 'object' && a !== null ? a : b || {};
        return this._listar(opts).map((r) => this._saida(r, opts));
    }

    async getFirstListItem(filter, opts = {}) {
        await iniciarBanco();
        const r = this._listar({ ...opts, filter })[0];
        if (!r) throw new ClientResponseError(404, "The requested resource wasn't found.");
        return this._saida(r, opts);
    }

    async getOne(id, opts = {}) {
        await iniciarBanco();
        const r = colecao(this.nome).get(id);
        if (!r) throw new ClientResponseError(404, "The requested resource wasn't found.");
        return this._saida(r, opts);
    }

    async _validarUsuario(dados, id) {
        if (dados.email !== undefined) {
            const email = String(dados.email || '').trim().toLowerCase();
            if (!email) throw new ClientResponseError(400, 'Failed to create record.', { email: { code: 'validation_required', message: 'Informe o e-mail.' } });
            const existe = [...colecao('users').values()].find((u) => u.email === email && u.id !== id);
            if (existe) throw new ClientResponseError(400, 'Failed to create record.', { email: { code: 'validation_not_unique', message: 'Este e-mail já está em uso.' } });
            dados.email = email;
        }
        if (dados.password !== undefined && dados.password !== '') {
            if (String(dados.password).length < 8) {
                throw new ClientResponseError(400, 'Failed to create record.', { password: { code: 'validation_length_out_of_range', message: 'A senha deve ter pelo menos 8 caracteres.' } });
            }
            if (dados.passwordConfirm !== undefined && dados.passwordConfirm !== dados.password) {
                throw new ClientResponseError(400, 'Failed to create record.', { passwordConfirm: { code: 'validation_values_mismatch', message: 'As senhas não conferem.' } });
            }
            dados._sal = novoId();
            dados._senha = await hashSenha(dados.password, dados._sal);
        }
        delete dados.password;
        delete dados.passwordConfirm;
        delete dados.oldPassword;
    }

    _limpar(dados) {
        const d = { ...(dados || {}) };
        ['id', 'created', 'updated', 'collectionId', 'collectionName', 'expand'].forEach((k) => delete d[k]);
        Object.keys(d).forEach((k) => {
            if (k.startsWith('_') || d[k] instanceof File || d[k] instanceof Blob) delete d[k];
        });
        return clonar(d);
    }

    async create(dados = {}, opts = {}) {
        await iniciarBanco();
        const d = this._limpar(dados);
        let idRemoto = null;
        if (this.nome === 'users') {
            await this._validarUsuario({ ...d, password: dados.password, passwordConfirm: dados.passwordConfirm });
            const remoto = await this.client.ganchoUsuarios?.('create', null, dados);
            idRemoto = remoto?.id || null;
            if (remoto?.uid) d.uid = remoto.uid;
            await this._validarUsuario(Object.assign(d, { password: dados.password, passwordConfirm: dados.passwordConfirm }));
            if (!d._senha) throw new ClientResponseError(400, 'Failed to create record.', { password: { code: 'validation_required', message: 'Informe a senha.' } });
        }
        const id = idRemoto || (dados.id && !colecao(this.nome).has(dados.id) ? dados.id : novoId());
        const ts = agora();
        const rec = { id, ...d, created: ts, updated: ts };
        if (SINCRONIZADAS.includes(this.nome)) rec._pendente = true;
        colecao(this.nome).set(id, rec);
        await gravar(this.nome, rec);
        avisar(this.nome, 'create', rec);
        return this._saida(rec, opts);
    }

    async update(id, dados = {}, opts = {}) {
        await iniciarBanco();
        const atual = colecao(this.nome).get(id);
        if (!atual) throw new ClientResponseError(404, "The requested resource wasn't found.");
        const d = this._limpar(dados);
        if (this.nome === 'users') {
            if (dados.oldPassword !== undefined) {
                const h = await hashSenha(dados.oldPassword, atual._sal);
                if (h !== atual._senha) throw new ClientResponseError(400, 'Failed to update record.', { oldPassword: { code: 'validation_invalid_old_password', message: 'Senha atual incorreta.' } });
            }
            const remoto = await this.client.ganchoUsuarios?.('update', id, dados);
            if (remoto?.uid) d.uid = remoto.uid;
            await this._validarUsuario(Object.assign(d, { password: dados.password, passwordConfirm: dados.passwordConfirm }), id);
        }
        const rec = { ...atual, ...d, id, created: atual.created, updated: agora() };
        if (SINCRONIZADAS.includes(this.nome)) rec._pendente = true;
        colecao(this.nome).set(id, rec);
        await gravar(this.nome, rec);
        if (this.nome === 'users' && this.client.authStore.record?.id === id) {
            this.client.authStore.save(this.client.authStore.token, publico('users', rec));
        }
        avisar(this.nome, 'update', rec);
        return this._saida(rec, opts);
    }

    async delete(id) {
        await iniciarBanco();
        if (!colecao(this.nome).has(id)) throw new ClientResponseError(404, "The requested resource wasn't found.");
        for (const [filha, campo] of CASCATA[this.nome] || []) {
            const ids = [...colecao(filha).values()].filter((r) => r[campo] === id).map((r) => r.id);
            for (const fid of ids) await this.client.collection(filha).delete(fid);
        }
        if (this.nome === 'users') await this.client.ganchoUsuarios?.('delete', id, null);
        colecao(this.nome).delete(id);
        await apagar(this.nome, id);
        if (SINCRONIZADAS.includes(this.nome)) {
            const ex = { id: `${this.nome}.${id}`, col: this.nome, rid: id, created: agora() };
            colecao('_exclusoes').set(ex.id, ex);
            await gravar('_exclusoes', ex);
        }
        avisar(this.nome, 'delete', { id });
        return true;
    }

    // ---- autenticação (apenas coleção users)

    async authWithPassword(email, senha) {
        await iniciarBanco();
        const e = String(email || '').trim().toLowerCase();
        const u = [...colecao('users').values()].find((x) => String(x.email || '').trim().toLowerCase() === e);
        const ok = u && u._senha && (await hashSenha(senha, u._sal)) === u._senha;
        if (!ok) throw new ClientResponseError(400, 'Failed to authenticate.');
        // No app offline não existe superadministrador, e toda empresa precisa de pelo menos
        // um administrador no aparelho: se não houver, quem entra passa a ser o administrador.
        const gestores = [...colecao('users').values()].filter(
            (x) => x.empresa === u.empresa && ['admin', 'gerente'].includes(x.papel) && x.ativo !== false,
        );
        if (u.papel === 'superadmin' || (!gestores.length && u.papel !== 'admin')) {
            const promovido = { ...u, papel: 'admin', ativo: true, updated: agora() };
            colecao('users').set(u.id, promovido);
            await gravar('users', promovido);
            return this.authWithPassword(email, senha);
        }
        const record = publico('users', u);
        const token = `local.${novoId()}`;
        this.client.authStore.save(token, record);
        return { token, record };
    }

    async authRefresh() {
        await iniciarBanco();
        const id = this.client.authStore.record?.id;
        const u = id && colecao('users').get(id);
        if (!u) {
            this.client.authStore.clear();
            throw new ClientResponseError(401, 'Sessão inválida.');
        }
        const record = publico('users', u);
        this.client.authStore.save(this.client.authStore.token, record);
        return { token: this.client.authStore.token, record };
    }

    async requestPasswordReset() {
        throw new ClientResponseError(400, 'Recuperação por e-mail não está disponível no modo offline.');
    }

    async confirmPasswordReset() {
        throw new ClientResponseError(400, 'Recuperação por e-mail não está disponível no modo offline.');
    }

    async requestEmailChange() {
        throw new ClientResponseError(400, 'Troca de e-mail por confirmação não está disponível no modo offline.');
    }

    async subscribe() {
        return () => {};
    }

    async unsubscribe() {}
}

// ---------------------------------------------------------------- cliente

export class ClienteLocal {
    constructor() {
        this.authStore = new AuthStore();
        this.baseURL = 'local';
        this._colecoes = new Map();
    }

    collection(nome) {
        if (!this._colecoes.has(nome)) this._colecoes.set(nome, new ColecaoLocal(this, nome));
        return this._colecoes.get(nome);
    }

    filter(expr, params = {}) {
        return String(expr).replace(/\{:(\w+)\}/g, (_, k) => {
            const v = params[k];
            if (v === null || v === undefined) return 'null';
            if (typeof v === 'number' || typeof v === 'boolean') return String(v);
            return `"${String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
        });
    }

    async send() {
        throw new ClientResponseError(0, 'Esta função precisa de internet e não está disponível no modo offline.');
    }

    autoCancellation() {
        return this;
    }

    cancelAllRequests() {}

    cancelRequest() {}
}

// ---------------------------------------------------------------- backup

export async function exportarTudo() {
    await iniciarBanco();
    const dados = {};
    memoria.forEach((mapa, col) => {
        dados[col] = [...mapa.values()].map(clonar);
    });
    return { app: 'aquegest-offline', versao: 1, exportadoEm: new Date().toISOString(), dados };
}

export async function substituirTudo(backup) {
    await iniciarBanco();
    if (!backup || typeof backup !== 'object' || !backup.dados) throw new Error('Arquivo de backup inválido.');
    await tx('readwrite', (s) => s.clear());
    memoria.clear();
    for (const [col, lista] of Object.entries(backup.dados)) {
        if (!Array.isArray(lista)) continue;
        for (const rec of lista) {
            if (!rec?.id) continue;
            colecao(col).set(rec.id, rec);
        }
    }
    await tx('readwrite', (s) => {
        memoria.forEach((mapa, col) => mapa.forEach((rec) => s.put(rec, chave(col, rec.id))));
    });
    avisar('*', 'reset', null);
}

// Insere/atualiza registros vindos de outra fonte sem apagar o que já existe
export async function mesclarRegistros(col, lista) {
    await iniciarBanco();
    await tx('readwrite', (s) => {
        lista.forEach((rec) => {
            colecao(col).set(rec.id, rec);
            s.put(rec, chave(col, rec.id));
        });
    });
}

export const contarUsuarios = async () => {
    await iniciarBanco();
    return colecao('users').size;
};

export const usuarioPorEmail = async (email) => {
    await iniciarBanco();
    const e = String(email || '').trim().toLowerCase();
    return [...colecao('users').values()].find((u) => String(u.email || '').trim().toLowerCase() === e) || null;
};

// Disponível somente depois de iniciarBanco()
export const temUsuariosSync = () => colecao('users').size > 0;

// Acesso interno para a sincronização (não marca registros como pendentes)
export const interno = {
    iniciar: iniciarBanco,
    lista: (col) => [...colecao(col).values()],
    obter: (col, id) => colecao(col).get(id),
    async salvar(col, rec) {
        colecao(col).set(rec.id, rec);
        await gravar(col, rec);
    },
    async remover(col, id) {
        colecao(col).delete(id);
        await apagar(col, id);
    },
    avisar,
    publico,
};
