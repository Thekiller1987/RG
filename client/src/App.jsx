import React, { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import { Toaster } from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';

// Páginas
import ProtectedRoute from './components/ProtectedRoute.jsx';
import WholesalePinGate from './components/WholesalePinGate.jsx';

// Lazy Load Pages for Performance ("Instant" feeling)
const Login = React.lazy(() => import('./pages/login.jsx'));
const Dashboard = React.lazy(() => import('./pages/Dashboard.jsx'));
const UserManagement = React.lazy(() => import('./pages/UserManagement.jsx'));
const InventoryManagement = React.lazy(() => import('./pages/InventoryManagement.jsx'));
const PedidosYApartados = React.lazy(() => import('./pages/PedidosYApartados.jsx'));
const ClientesYCreditos = React.lazy(() => import('./pages/ClientesYCreditos.jsx'));
const Finances = React.lazy(() => import('./pages/Finances.jsx'));
const POS = React.lazy(() => import('./pages/pos/POS.jsx'));
const Unauthorized = React.lazy(() => import('./components/Unauthorized.jsx'));
const InventoryUpload = React.lazy(() => import('./pages/InventoryUpload.jsx'));
const CashReport = React.lazy(() => import('./pages/CashReport.jsx'));
const FacturasProveedores = React.lazy(() => import('./pages/FacturasProveedores.jsx'));
const Solicitudes = React.lazy(() => import('./pages/Solicitudes.jsx'));
const Empleados = React.lazy(() => import('./pages/Empleados.jsx'));

const InventoryOutflowPage = React.lazy(() => import('./pages/InventoryOutflowPage.jsx'));
const DetailedSalesReport = React.lazy(() => import('./pages/DetailedSalesReport.jsx'));
const SettingsPage = React.lazy(() => import('./pages/SettingsPage.jsx'));
const WholesalePOS = React.lazy(() => import('./pages/WholesalePOS.jsx'));
const WholesalePromotions = React.lazy(() => import('./pages/WholesalePromotions.jsx'));
const WholesaleMenu = React.lazy(() => import('./pages/WholesaleMenu.jsx'));
const WholesaleCatalog = React.lazy(() => import('./pages/WholesaleCatalog.jsx'));
const BiConsole = React.lazy(() => import('./pages/BiConsole.jsx'));
import AIAssistantWidget from './components/AIAssistantWidget.jsx';

// Simple fallback component
const Loading = () => (
  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', color: '#64748b' }}>
    Cargando...
  </div>
);

// Mapa de roles
const ROLES = {
  ADMIN: 'Administrador',
  VENDEDOR: 'Vendedor',
  INVENTARIO: 'Encargado de Inventario',
  FINANZAS: 'Encargado de Finanzas',
  GERENTE: 'Gerente',
  EMPLEADO: 'Empleado',
};

function App() {
  const { user, isLoading, hasPermission } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    // Configurar StatusBar nativa en Android/iOS
    try {
      StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
      StatusBar.setBackgroundColor({ color: '#0f172a' }).catch(() => {});
    } catch (_) {}

    // Manejar botón atrás nativo de Android
    let backListener = null;
    try {
      CapApp.addListener('backButton', ({ canGoBack }) => {
        if (location.pathname === '/login' || location.pathname === '/dashboard') {
          CapApp.exitApp();
        } else if (canGoBack) {
          navigate(-1);
        } else {
          navigate('/dashboard');
        }
      }).then(listener => {
        backListener = listener;
      }).catch(() => {});
    } catch (_) {}

    return () => {
      if (backListener?.remove) {
        backListener.remove();
      }
    };
  }, [location.pathname, navigate]);

  // Evitar parpadeo mientras auth carga
  if (isLoading) return <Loading />;

  const pageTransition = {
    initial: { opacity: 0, x: -10 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: 10 },
    transition: { duration: 0.2, ease: "easeOut" }
  };

  return (
    <React.Suspense fallback={<Loading />}>
      <Toaster position="top-center" reverseOrder={false} />

      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          {/* Públicas */}
          <Route path="/login" element={
            <motion.div {...pageTransition}><Login /></motion.div>
          } />
          <Route path="/unauthorized" element={
            <motion.div {...pageTransition}><Unauthorized /></motion.div>
          } />

          {/* Protegidas */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <motion.div {...pageTransition}><Dashboard /></motion.div>
              </ProtectedRoute>
            }
          />

          <Route
            path="/pos"
            element={
              <ProtectedRoute requiredPermission="pos.acceso" allowedRoles={[ROLES.ADMIN, ROLES.VENDEDOR]}>
                <motion.div {...pageTransition}><POS /></motion.div>
              </ProtectedRoute>
            }
          />


          <Route
            path="/wholesale-menu"
            element={
              <ProtectedRoute requiredPermission="pos_mayorista.acceso" allowedRoles={[ROLES.ADMIN, ROLES.VENDEDOR]}>
                <WholesalePinGate>
                  <motion.div {...pageTransition}><WholesaleMenu /></motion.div>
                </WholesalePinGate>
              </ProtectedRoute>
            }
          />

          <Route
            path="/wholesale-pos"
            element={
              <ProtectedRoute requiredPermission="pos_mayorista.acceso" allowedRoles={[ROLES.ADMIN, ROLES.VENDEDOR]}>
                <WholesalePinGate>
                  <motion.div {...pageTransition}><WholesalePOS /></motion.div>
                </WholesalePinGate>
              </ProtectedRoute>
            }
          />

          <Route
            path="/wholesale-catalog"
            element={
              <ProtectedRoute requiredPermission={['mayorista.catalogo', 'pos_mayorista.acceso']} allowedRoles={[ROLES.ADMIN, ROLES.VENDEDOR, ROLES.INVENTARIO]}>
                <WholesalePinGate>
                  <motion.div {...pageTransition}><WholesaleCatalog /></motion.div>
                </WholesalePinGate>
              </ProtectedRoute>
            }
          />

          <Route
            path="/inventory"
            element={
              <ProtectedRoute requiredPermission="inventario.ver" allowedRoles={[ROLES.ADMIN, ROLES.INVENTARIO]}>
                <motion.div {...pageTransition}><InventoryManagement /></motion.div>
              </ProtectedRoute>
            }
          />

          <Route
            path="/orders"
            element={
              <ProtectedRoute requiredPermission="pedidos_apartados.acceso" allowedRoles={[ROLES.ADMIN, ROLES.VENDEDOR, ROLES.EMPLEADO]}>
                <motion.div {...pageTransition}><PedidosYApartados /></motion.div>
              </ProtectedRoute>
            }
          />

          <Route
            path="/credits"
            element={
              <ProtectedRoute requiredPermission="clientes_creditos.ver" allowedRoles={[ROLES.ADMIN, ROLES.VENDEDOR, ROLES.FINANZAS]}>
                <motion.div {...pageTransition}><ClientesYCreditos /></motion.div>
              </ProtectedRoute>
            }
          />

          <Route
            path="/finances"
            element={
              <ProtectedRoute requiredPermission="finanzas.ver" allowedRoles={[ROLES.ADMIN, ROLES.FINANZAS, ROLES.GERENTE]}>
                <motion.div {...pageTransition}><Finances /></motion.div>
              </ProtectedRoute>
            }
          />



          <Route
            path="/admin/users"
            element={
              <ProtectedRoute requiredPermission="usuarios.acceso" allowedRoles={[ROLES.ADMIN]}>
                <motion.div {...pageTransition}><UserManagement /></motion.div>
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin/wholesale-promotions"
            element={
              <ProtectedRoute requiredPermission="mayorista.promociones" allowedRoles={[ROLES.ADMIN]}>
                <motion.div {...pageTransition}><WholesalePromotions /></motion.div>
              </ProtectedRoute>
            }
          />

          <Route
            path="/upload/inventory"
            element={
              <ProtectedRoute requiredPermission="carga_masiva.acceso" allowedRoles={[ROLES.ADMIN, ROLES.INVENTARIO]}>
                <motion.div {...pageTransition}><InventoryUpload /></motion.div>
              </ProtectedRoute>
            }
          />

          <Route
            path="/cash-report"
            element={
              <ProtectedRoute requiredPermission="caja_reportes.ver" allowedRoles={[ROLES.ADMIN, ROLES.GERENTE, ROLES.FINANZAS]}>
                <motion.div {...pageTransition}><CashReport /></motion.div>
              </ProtectedRoute>
            }
          />

          <Route
            path="/traslados"
            element={
              <ProtectedRoute requiredPermission="salidas_inventario.acceso" allowedRoles={[ROLES.ADMIN, ROLES.INVENTARIO]}>
                <motion.div {...pageTransition}><InventoryOutflowPage /></motion.div>
              </ProtectedRoute>
            }
          />



          <Route
            path="/detailed-sales-report"
            element={
              <ProtectedRoute requiredPermission="reportes_ventas.ver" allowedRoles={[ROLES.ADMIN, ROLES.GERENTE, ROLES.FINANZAS]}>
                <motion.div {...pageTransition}><DetailedSalesReport /></motion.div>
              </ProtectedRoute>
            }
          />

          <Route
            path="/invoices"
            element={
              <ProtectedRoute requiredPermission="facturas_proveedores.acceso" allowedRoles={[ROLES.ADMIN, ROLES.FINANZAS]}>
                <motion.div {...pageTransition}><FacturasProveedores /></motion.div>
              </ProtectedRoute>
            }
          />

          <Route
            path="/solicitudes"
            element={
              <ProtectedRoute requiredPermission="solicitudes.acceso" allowedRoles={[ROLES.ADMIN, ROLES.VENDEDOR, ROLES.INVENTARIO, ROLES.FINANZAS, ROLES.GERENTE]}>
                <motion.div {...pageTransition}><Solicitudes /></motion.div>
              </ProtectedRoute>
            }
          />

          {/* Nueva ruta de Planilla y Empleados */}
          <Route path="/empleados" element={
            <ProtectedRoute requiredPermission={['planilla.acceso', 'empleados.acceso']} allowedRoles={[ROLES.ADMIN, ROLES.GERENTE]}>
              <motion.div {...pageTransition}><Empleados /></motion.div>
            </ProtectedRoute>
          } />

          <Route
            path="/settings"
            element={
              <ProtectedRoute requiredPermission="configuracion.acceso" allowedRoles={[ROLES.ADMIN, ROLES.GERENTE]}>
                <motion.div {...pageTransition}><SettingsPage /></motion.div>
              </ProtectedRoute>
            }
          />

          <Route
            path="/bi-console"
            element={
              <ProtectedRoute requiredPermission="bi_consola.ver" allowedRoles={[ROLES.ADMIN, ROLES.GERENTE, ROLES.FINANZAS]}>
                <motion.div {...pageTransition}><BiConsole /></motion.div>
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to={user ? '/dashboard' : '/login'} replace />} />
        </Routes>
      </AnimatePresence>

      {/* Asistente Flotante de IA para Consultas de Negocio */}
      {user && hasPermission('ia_asistente.acceso') && <AIAssistantWidget />}
    </React.Suspense>
  );
}

export default App;