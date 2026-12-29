<?php

namespace App\Service;

use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Contracts\Cache\CacheInterface;

/**
 * Las rutinas y dietas principales del catálogo: las hechas a mano en datos/contenido_inicial.php.
 * Las demás son variantes generadas (por calorías, días o lugar) y salen detrás.
 */
class PlanesDestacados
{
    public function __construct(
        #[Autowire('%kernel.project_dir%')] private string $raiz,
        private CacheInterface $cache,
    ) {
    }

    /** $tipo: 'rutinas' o 'dietas'. Solo cuenta si el plan es oficial (lo decide quien llama). */
    public function es(string $tipo, ?string $nombre): bool
    {
        return isset($this->nombres()[$tipo][self::clave((string) $nombre)]);
    }

    /** @return array{rutinas: array<string, true>, dietas: array<string, true>} */
    private function nombres(): array
    {
        return $this->cache->get('planes_destacados_v1', function () {
            $datos = require $this->raiz . '/datos/contenido_inicial.php';
            $nombres = [];
            foreach (['rutinas', 'dietas'] as $tipo) {
                foreach (array_keys($datos[$tipo] ?? []) as $nombre) {
                    $nombres[$tipo][self::clave($nombre)] = true;
                }
            }

            return $nombres + ['rutinas' => [], 'dietas' => []];
        });
    }

    /** Solo letras y números ASCII: así coincide aunque las tildes se hayan guardado mal */
    private static function clave(string $nombre): string
    {
        return preg_replace('/[^a-z0-9]/', '', strtolower($nombre));
    }
}
