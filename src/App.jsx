import React from 'react';
import { Navigate, Route, Routes, HashRouter as Router, useLocation } from 'react-router-dom';
import ScrollToTop from './components/ScrollToTop';
import ErrorBoundary from './components/ErrorBoundary';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import ConfigurarPage from './pages/ConfigurarPage';
import BackupPage from './pages/painel/BackupPage';
import { temUsuariosSync } from './lib/localDb';
import LoginPage from './pages/LoginPage';
import EsqueciSenhaPage from './pages/EsqueciSenhaPage';
import DashboardPage from './pages/painel/DashboardPage';
import ClientesPage from './pages/painel/ClientesPage';
import ItensPage from './pages/painel/ItensPage';
import FuncionariosPage from './pages/painel/FuncionariosPage';
import OrcamentosPage from './pages/painel/OrcamentosPage';
import OrcamentoFormPage from './pages/painel/OrcamentoFormPage';
import OrcamentoDetalhePage from './pages/painel/OrcamentoDetalhePage';
import ConfiguracoesPage from './pages/painel/ConfiguracoesPage';
import SegurancaPage from './pages/painel/SegurancaPage';
import RelatoriosPage from './pages/painel/RelatoriosPage';

const LimiteErro = ({ children }) => {
    const location = useLocation();
    return <ErrorBoundary key={location.pathname}>{children}</ErrorBoundary>;
};

// Primeiro uso: sem nenhum usuário no aparelho, abre a tela de configuração inicial.
const RotaInicial = () => {
    const { isAuthed } = useAuth();
    if (!temUsuariosSync()) return <Navigate to="/configurar" replace />;
    return <Navigate to={isAuthed ? '/painel' : '/entrar'} replace />;
};

const ExigeConfiguracao = ({ children }) => {
    if (!temUsuariosSync()) return <Navigate to="/configurar" replace />;
    return children;
};

const protegida = (elemento) => (
    <ProtectedRoute redirectTo="/entrar">
        <LimiteErro>{elemento}</LimiteErro>
    </ProtectedRoute>
);

function App() {
    return (
        <AuthProvider>
            <Router>
                <ScrollToTop />
                <Routes>
                    <Route path="/" element={<RotaInicial />} />
                    <Route path="/configurar" element={<LimiteErro><ConfigurarPage /></LimiteErro>} />
                    <Route path="/entrar" element={<ExigeConfiguracao><LimiteErro><LoginPage /></LimiteErro></ExigeConfiguracao>} />
                    <Route path="/login" element={<Navigate to="/entrar" replace />} />
                    <Route path="/esqueci-senha" element={<EsqueciSenhaPage />} />
                    <Route path="/painel/backup" element={protegida(<BackupPage />, 'empresa')} />

                    <Route path="/painel" element={protegida(<DashboardPage />, 'empresa')} />
                    <Route path="/painel/orcamentos" element={protegida(<OrcamentosPage />, 'empresa')} />
                    <Route path="/painel/orcamentos/novo" element={protegida(<OrcamentoFormPage />, 'empresa')} />
                    <Route path="/painel/orcamentos/:id" element={protegida(<OrcamentoDetalhePage />, 'empresa')} />
                    <Route path="/painel/orcamentos/:id/editar" element={protegida(<OrcamentoFormPage />, 'empresa')} />
                    <Route path="/painel/clientes" element={protegida(<ClientesPage />, 'empresa')} />
                    <Route
                        path="/painel/produtos"
                        element={protegida(
                            <ItensPage
                                tipos={['produto', 'servico']}
                                titulo="Produtos e serviços"
                                descricao="Materiais, insumos e serviços utilizados nos orçamentos."
                            />,
                            'empresa',
                        )}
                    />
                    <Route
                        path="/painel/bombas"
                        element={protegida(
                            <ItensPage tipos={['bomba']} titulo="Bombas" descricao="Catálogo de bombas submersas e equipamentos de bombeamento." />,
                            'empresa',
                        )}
                    />
                    <Route path="/painel/funcionarios" element={protegida(<FuncionariosPage />, 'empresa')} />
                    <Route path="/painel/relatorios" element={protegida(<RelatoriosPage />, 'empresa')} />
                    <Route path="/painel/configuracoes" element={protegida(<ConfiguracoesPage />, 'empresa')} />
                    <Route path="/painel/seguranca" element={protegida(<SegurancaPage />, 'empresa')} />


                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </Router>
        </AuthProvider>
    );
}

export default App;
