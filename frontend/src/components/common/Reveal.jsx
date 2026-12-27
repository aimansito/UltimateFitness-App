import { useLayoutEffect, useRef, useState } from 'react';

// Lo que ya está en pantalla al cargar se ve desde el primer momento, sin animación.
// Lo que queda más abajo aparece con una transición suave un poco antes de llegar a verlo:
// basta con que asome un píxel (antes hacía falta un 12 % y los bloques muy altos podían no salir nunca).
function Reveal({ children, delay = 0, className = '', as = 'div' }) {
  const Tag = as;
  const ref = useRef(null);
  const [estado, setEstado] = useState('visible'); // 'visible' | 'oculto' | 'apareciendo'

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const caja = el.getBoundingClientRect();
    if (caja.top < window.innerHeight && caja.bottom > 0) return undefined;

    setEstado('oculto');
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setEstado('apareciendo');
          observer.disconnect();
        }
      },
      { threshold: 0, rootMargin: '0px 0px 15% 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const clase = estado === 'oculto' ? 'uf-reveal' : estado === 'apareciendo' ? 'uf-reveal is-visible' : '';

  return (
    <Tag
      ref={ref}
      className={`${clase} ${className}`}
      style={estado === 'apareciendo' && delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </Tag>
  );
}

export default Reveal;
