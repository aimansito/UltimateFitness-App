<?php

namespace App\Entity;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * Imagen subida por una persona (foto de perfil o foto de entreno) guardada en la propia base de datos.
 * Se usa cuando no hay almacenamiento en la nube: Render (gratis) no tiene disco persistente.
 * La lee y escribe AvatarStorage con DBAL; la sirve ImagenController en /api/imagenes/{ruta}.
 */
#[ORM\Entity]
#[ORM\Table(name: 'imagen_guardada')]
class ImagenGuardada
{
    /** "avatars/<32 hex>.jpg" o "entrenos/<32 hex>.jpg" */
    #[ORM\Id]
    #[ORM\Column(type: Types::STRING, length: 64)]
    private string $ruta;

    #[ORM\Column(type: Types::STRING, length: 20)]
    private string $mime;

    /** @var resource|string */
    #[ORM\Column(type: Types::BLOB)]
    private $datos;

    #[ORM\Column(type: Types::INTEGER)]
    private int $bytes;

    #[ORM\Column(name: 'creado_en', type: Types::DATETIME_IMMUTABLE)]
    private \DateTimeImmutable $creadoEn;

    public function getRuta(): string
    {
        return $this->ruta;
    }

    public function getMime(): string
    {
        return $this->mime;
    }

    public function getBytes(): int
    {
        return $this->bytes;
    }

    public function getCreadoEn(): \DateTimeImmutable
    {
        return $this->creadoEn;
    }
}
