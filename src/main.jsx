import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/sora/400.css';
import '@fontsource/sora/500.css';
import '@fontsource/sora/600.css';
import '@fontsource/sora/700.css';
import '@fontsource/jetbrains-mono/500.css';
import App from '@/App';
import ErrorBoundary from '@/components/ErrorBoundary';
import { iniciarBanco } from '@/lib/localDb';
import { iniciarSincronizacao } from '@/lib/sync';
import '@/index.css';

window.addEventListener('error', (e) => {
	console.error('[AquaGest] Erro global:', e?.message, e?.filename, e?.lineno, e?.error?.stack);
});
window.addEventListener('unhandledrejection', (e) => {
	console.error('[AquaGest] Promise rejeitada:', e?.reason?.message || e?.reason, e?.reason?.response || '');
});

const root = ReactDOM.createRoot(document.getElementById('root'));

iniciarBanco()
	.then(() => {
		iniciarSincronizacao();
		root.render(
			<ErrorBoundary>
				<App />
			</ErrorBoundary>,
		);
	})
	.catch((err) => {
		console.error(err);
		document.getElementById('root').innerHTML =
			'<div style="font-family:sans-serif;padding:24px;max-width:480px;margin:40px auto">' +
			'<h1 style="font-size:20px">Não foi possível abrir o banco de dados</h1>' +
			'<p>Este navegador bloqueou o armazenamento local (talvez esteja em modo anônimo). ' +
			'Abra o AquaGest em uma janela normal do Chrome, Edge ou Safari.</p></div>';
	});
