// Versão offline: em vez de um servidor, os dados ficam salvos no aparelho.
import { ClienteLocal, iniciarBanco } from '@/lib/localDb';

const pocketbaseClient = new ClienteLocal();

if (typeof window !== 'undefined') {
    iniciarBanco()
        .then(() => (pocketbaseClient.authStore.isValid ? pocketbaseClient.collection('users').authRefresh() : null))
        .catch(() => {});
}

export default pocketbaseClient;

export { pocketbaseClient };
