<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * platos.creador_id mezcla ids de entrenadores y de usuarios, así que no se sabía qué platos
 * había creado cada usuario (no salían en "Mis platos"). Los nuevos platos de usuario guardan
 * su autor aquí, igual que ejercicios y entrenamientos.
 */
final class Version20261228100000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Añade platos.creador_usuario_id (autor cuando el plato lo crea un usuario)';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE platos ADD creador_usuario_id INT DEFAULT NULL');
        $this->addSql('CREATE INDEX idx_platos_creador_usuario ON platos (creador_usuario_id)');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP INDEX idx_platos_creador_usuario ON platos');
        $this->addSql('ALTER TABLE platos DROP creador_usuario_id');
    }
}
