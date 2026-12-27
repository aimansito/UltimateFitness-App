import { useRef, useState } from 'react';
import { Camera, Trash2 } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import socialService, { mensajeError } from '../../services/socialService';
import { prepararFoto } from '../../utils/imagenEntreno';
import Avatar from './Avatar';

const MAX_BYTES = 2 * 1024 * 1024;
// La foto se reduce en el navegador (máx. 800 px, JPEG): vale cualquier foto del móvil, pese lo que pese
const LADO_AVATAR = 800;

// Foto de perfil con subida de archivo. El servidor vuelve a validar tipo y tamaño.
function SubirAvatar({ nombre, fotoUrl, onCambio }) {
  const toast = useToast();
  const inputRef = useRef(null);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState(null);

  const elegir = async (e) => {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;

    setError(null);
    setSubiendo(true);
    try {
      const reducida = await prepararFoto(archivo, { ladoMax: LADO_AVATAR, calidad: 0.88 });
      if (reducida.size > MAX_BYTES) {
        throw new Error('La imagen es demasiado pesada. Prueba con otra foto.');
      }
      const r = await socialService.subirAvatar(reducida);
      onCambio(r.fotoUrl);
      toast.success('Foto de perfil actualizada');
    } catch (err) {
      // Errores del servidor (response) o al preparar la foto en el navegador (message)
      setError(mensajeError(err, err?.response ? 'No se pudo subir la imagen' : err?.message || 'No se pudo subir la imagen'));
    } finally {
      setSubiendo(false);
    }
  };

  const quitar = async () => {
    setSubiendo(true);
    try {
      await socialService.borrarAvatar();
      onCambio(null);
      setError(null);
    } catch (err) {
      setError(mensajeError(err, 'No se pudo quitar la foto'));
    } finally {
      setSubiendo(false);
    }
  };

  return (
    <div>
      <div className="flex items-center gap-4">
        <Avatar nombre={nombre} fotoUrl={fotoUrl} tamano="lg" className={subiendo ? 'animate-pulse' : ''} />
        <div className="flex flex-wrap gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            onChange={elegir}
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={subiendo}
            className="uf-btn uf-btn-ghost !px-4 !py-2 !text-xs disabled:opacity-50"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            {subiendo ? 'Subiendo…' : fotoUrl ? 'Cambiar foto' : 'Subir foto'}
          </button>
          {fotoUrl && (
            <button
              type="button"
              onClick={quitar}
              disabled={subiendo}
              aria-label="Quitar foto de perfil"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-uf-line text-gray-400 transition hover:border-red-500/60 hover:text-red-400 disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      <p className="mt-2 text-xs text-uf-muted">Cualquier foto de tu móvil. La ajustamos de tamaño al subirla.</p>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}

export default SubirAvatar;
