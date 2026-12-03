// Versão offline: em vez de um servidor, os dados ficam salvos no aparelho.
import { ClienteLocal, iniciarBanco } from '@/lib/localDb';

const pocketbaseClient = new ClienteLocal();

if (typeof window !== 'undefined') {
    iniciarBanco()
        .then(() => (pocketbaseClient.authStore.isValid ? pocketbaseClient.collection('users').authRefresh() : null))
        .catch(() => {});
}

// Só para os testes automáticos (com o emulador ligado): deixa o banco acessível ao robô de testes.
try {
    if (typeof window !== 'undefined' && localStorage.getItem('aquegest_emulador') === '1') window.__aquegestPb = pocketbaseClient;
} catch (_) { /* ignorar */ }

export default pocketbaseClient;

export { pocketbaseClient };
