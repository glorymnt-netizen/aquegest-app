import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
    Building2,
    DatabaseBackup,
    BookOpen,
    Droplets,
    FileText,
    Gauge,
    KeyRound,
    LayoutDashboard,
    LogOut,
    Menu,
    Package,
    Settings,
    ShieldCheck,
    Users,
    UserSquare2,
    X,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import StatusSync from '@/components/StatusSync';

const menuEmpresa = [
    { to: '/painel', rotulo: 'Dashboard', icone: LayoutDashboard, permissao: 'dashboard.visualizar' },
    { to: '/painel/orcamentos', rotulo: 'Ordens de serviço (OS)', icone: FileText, permissao: 'orcamentos.visualizar' },
    { to: '/painel/clientes', rotulo: 'Clientes', icone: UserSquare2, permissao: 'clientes.visualizar' },
    { to: '/painel/produtos', rotulo: 'Produtos e serviços', icone: Package, permissao: 'produtos.visualizar' },
    { to: '/painel/bombas', rotulo: 'Bombas', icone: Droplets, permissao: 'bombas.visualizar' },
    { to: '/painel/funcionarios', rotulo: 'Funcionários', icone: Users, permissao: 'funcionarios.visualizar' },
    { to: '/painel/relatorios', rotulo: 'Relatórios', icone: Gauge, permissao: 'relatorios.visualizar' },
    { to: '/painel/configuracoes', rotulo: 'Configurações', icone: Settings, permissao: 'configuracoes.visualizar' },
    { to: '/painel/backup', rotulo: 'Backup e dados', icone: DatabaseBackup },
    { to: '/painel/seguranca', rotulo: 'Segurança', icone: KeyRound },
];

const menuSuper = [
    { to: '/superadmin', rotulo: 'Visão geral', icone: LayoutDashboard },
    { to: '/superadmin/empresas', rotulo: 'Empresas', icone: Building2 },
    { to: '/superadmin/catalogo', rotulo: 'Catálogo Mestre', icone: BookOpen },
    { to: '/superadmin/usuarios', rotulo: 'Usuários', icone: Users },
    { to: '/superadmin/logs', rotulo: 'Logs', icone: ShieldCheck },
];

const AppShell = ({ children }) => {
    const { user, empresa, isSuper, temPermissao, logout } = useAuth();
    const [aberto, setAberto] = useState(false);
    const navigate = useNavigate();

    const itens = isSuper
        ? menuSuper
        : menuEmpresa.filter((item) => !item.permissao || temPermissao(item.permissao));

    const sair = () => {
        logout();
        navigate('/entrar');
    };

    const nav = (
        <nav className="flex flex-1 flex-col gap-1 px-3">
            {itens.map(({ to, rotulo, icone: Icone }) => (
                <NavLink
                    key={to}
                    to={to}
                    end={to === '/painel' || to === '/superadmin'}
                    onClick={() => setAberto(false)}
                    className={({ isActive }) =>
                        cn(
                            'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors',
                            isActive
                                ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
                                : 'text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground',
                        )
                    }
                >
                    <Icone className="h-[18px] w-[18px]" strokeWidth={1.75} />
                    {rotulo}
                </NavLink>
            ))}
        </nav>
    );

    const rodapeLateral = (
        <div className="border-t border-sidebar-border p-3">
            <StatusSync />
            <div className="mb-2 px-2">
                <p className="truncate text-sm font-medium text-sidebar-foreground">{user?.nome || user?.email}</p>
                <p className="truncate text-xs text-sidebar-foreground/60">
                    {isSuper ? 'Superadministrador' : empresa?.nome || user?.papel}
                </p>
            </div>
            <button
                type="button"
                onClick={sair}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-sidebar-foreground/75 transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground active:scale-[0.98]"
            >
                <LogOut className="h-[18px] w-[18px]" strokeWidth={1.75} />
                Sair
            </button>
        </div>
    );

    const marca = (
        <Link to="/" className="flex items-center gap-2.5 px-5 py-5">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                <Droplets className="h-5 w-5" strokeWidth={2} />
            </span>
            <span className="font-display text-lg font-semibold tracking-tight text-sidebar-foreground">AquaGest</span>
        </Link>
    );

    return (
        <div className="min-h-screen bg-background">
            <aside className="no-print fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-sidebar lg:flex">
                {marca}
                {nav}
                {rodapeLateral}
            </aside>

            {aberto && (
                <div className="fixed inset-0 z-50 lg:hidden">
                    <div className="absolute inset-0 bg-black/50" onClick={() => setAberto(false)} />
                    <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-sidebar">
                        <div className="flex items-center justify-between pr-3">
                            {marca}
                            <button type="button" onClick={() => setAberto(false)} className="text-sidebar-foreground/70">
                                <X className="h-5 w-5" />
                            </button>
                        </div>
                        {nav}
                        {rodapeLateral}
                    </aside>
                </div>
            )}

            <div className="lg:pl-64 print:pl-0">
                <header className="no-print sticky top-0 z-30 flex items-center gap-3 border-b border-border bg-background/85 px-4 py-3 backdrop-blur lg:hidden">
                    <button type="button" onClick={() => setAberto(true)} aria-label="Abrir menu" className="rounded-lg border border-border p-2">
                        <Menu className="h-5 w-5" />
                    </button>
                    <span className="flex-1 font-display font-semibold">AquaGest</span>
                    <StatusSync compacto />
                </header>
                <main className="mx-auto w-full max-w-[90rem] px-4 py-6 sm:px-6 lg:px-8 lg:py-10 print:p-0">{children}</main>
            </div>
        </div>
    );
};

export default AppShell;
