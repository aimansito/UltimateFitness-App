<?php

namespace App\Controller;

use App\Service\AvatarStorage;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Annotation\Route;

/**
 * Sirve las fotos guardadas en la base de datos (ver AvatarStorage).
 * Son públicas como lo eran en el bucket: el nombre es aleatorio (128 bits) y no se puede adivinar.
 */
class ImagenController extends AbstractController
{
    #[Route(
        '/api/imagenes/{carpeta}/{archivo}',
        name: 'imagen_ver',
        requirements: ['carpeta' => 'avatars|entrenos', 'archivo' => '[a-f0-9]{32}\.(?:jpg|png|webp)'],
        methods: ['GET']
    )]
    public function ver(string $carpeta, string $archivo, AvatarStorage $storage): Response
    {
        $imagen = $storage->leerDeBd($carpeta . '/' . $archivo);
        if ($imagen === null) {
            return new Response('', Response::HTTP_NOT_FOUND, ['Cache-Control' => 'no-store']);
        }

        return new Response($imagen['datos'], Response::HTTP_OK, [
            'Content-Type' => $imagen['mime'],
            'Content-Length' => (string) strlen($imagen['datos']),
            // El nombre cambia con cada foto nueva: el navegador puede guardarla para siempre
            'Cache-Control' => 'public, max-age=31536000, immutable',
            'X-Content-Type-Options' => 'nosniff',
            'Content-Security-Policy' => "default-src 'none'; sandbox",
            'Cross-Origin-Resource-Policy' => 'cross-origin',
        ]);
    }
}
