import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../../services/api';

/** Listado de usuarios para el administrador (GET /api/admin/usuarios) */
function Usuarios() {
  const [usuarios, setUsuarios] = useState([]);
  const [total, setTotal] = useState(0);
  const [busqueda, setBusqueda] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const id = setTimeout(() => {
      setLoading(true);
      api.get('/admin/usuarios', { params: { limit: 100, ...(busqueda ? { search: busqueda } : {}) } })
        .then(({ data }) => {
          setUsuarios(data.usuarios || []);
          setTotal(data.pagination?.total ?? (data.usuarios || []).length);
          setError(null);
        })
        .catch((e) => setError(e.response?.data?.error || 'No se pudieron cargar los usuarios'))
        .finally(() => setLoading(false));
    }, busqueda ? 300 : 0);
    return () => clearTimeout(id);
  }, [busqueda]);

  return (
    <div className="min-h-screen bg-uf-darker px-4 py-10 text-white">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Link to="/admin/dashboard" className="text-sm text-uf-muted hover:text-uf-gold">← Volver al panel</Link>
            <h1 className="mt-2 font-anton text-4xl uppercase">
              Usuarios <span className="uf-text-gold">({total})</span>
            </h1>
          </div>
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre o email"
            className="w-full rounded-xl border border-uf-line bg-white/[0.03] px-4 py-3 text-sm text-white placeholder:text-gray-500 focus:border-uf-gold focus:outline-none sm:w-80"
          />
        </div>

        {error && <div role="alert" className="mb-6 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>}

        {loading ? (
          <p className="py-16 text-center text-gray-400">Cargando usuarios...</p>
        ) : usuarios.length === 0 ? (
          <p className="py-16 text-center text-gray-400">No hay usuarios que coincidan.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {usuarios.map((u) => (
              <div key={u.id} className="uf-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="min-w-0 break-words text-lg font-semibold">{u.nombre} {u.apellidos}</h2>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${u.es_admin ? 'bg-uf-blue/20 text-uf-blue' : 'bg-white/10 text-gray-300'}`}>
                    {u.es_admin ? 'Admin' : 'Cliente'}
                  </span>
                </div>
                <p className="mt-1 break-all text-sm text-gray-400">{u.email}</p>
                <dl className="mt-4 space-y-1.5 text-sm">
                  <div className="flex justify-between gap-3"><dt className="text-gray-500">Objetivo</dt><dd className="capitalize">{u.objetivo?.replace(/_/g, ' ') || '—'}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-gray-500">Premium</dt><dd className={u.es_premium ? 'text-uf-gold' : 'text-gray-400'}>{u.es_premium ? 'Sí' : 'No'}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-gray-500">Perfil</dt><dd><Link to={`/perfil/usuario/${u.id}`} className="text-uf-gold hover:underline">Ver</Link></dd></div>
                </dl>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default Usuarios;
