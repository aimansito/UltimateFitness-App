<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Tabla para guardar las fotos de perfil y de entreno en la base de datos.
 * En producción no hay disco persistente (Render gratis) y el almacenamiento en la nube dejó de existir,
 * así que sin esto ninguna foto se podía guardar.
 */
final class Version20261227100000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Crea imagen_guardada (fotos de perfil y de entreno guardadas en la base de datos)';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE IF NOT EXISTS imagen_guardada (
            ruta VARCHAR(64) NOT NULL,
            mime VARCHAR(20) NOT NULL,
            datos LONGBLOB NOT NULL,
            bytes INT NOT NULL,
            creado_en DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\',
            PRIMARY KEY(ruta)
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE IF EXISTS imagen_guardada');
    }
}
