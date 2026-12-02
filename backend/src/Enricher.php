<?php

declare(strict_types=1);

class Enricher
{
    private DbClient $db;

    public function __construct(DbClient $db)
    {
        $this->db = $db;
    }

    public function enrichList(string $resource, array $rows): array
    {
        return match ($resource) {
            'cursos'         => $this->enrichCursos($rows),
            'matriculas'     => $this->enrichMatriculas($rows),
            'calificaciones' => $this->enrichCalificaciones($rows),
            default          => $rows,
        };
    }

    public function enrichOne(string $resource, array $row): array
    {
        $enriched = $this->enrichList($resource, [$row]);
        return $enriched[0] ?? $row;
    }

    private function enrichCursos(array $cursos): array
    {
        $instructores = $this->indexById($this->db->getAll('instructores'));
        return array_map(function (array $c) use ($instructores): array {
            $inst = $instructores[(int) ($c['instructorId'] ?? 0)] ?? null;
            $c['instructorNombre'] = $inst
                ? trim(($inst['nombres'] ?? '') . ' ' . ($inst['apellidos'] ?? ''))
                : 'Sin asignar';
            return $c;
        }, $cursos);
    }

    private function enrichMatriculas(array $matriculas): array
    {
        $aprendices = $this->indexById($this->db->getAll('aprendices'));
        $cursos = $this->indexById($this->db->getAll('cursos'));

        return array_map(function (array $m) use ($aprendices, $cursos): array {
            $apr = $aprendices[(int) ($m['aprendizId'] ?? 0)] ?? null;
            $cur = $cursos[(int) ($m['cursoId'] ?? 0)] ?? null;
            $m['aprendizNombre'] = $apr
                ? trim(($apr['nombres'] ?? '') . ' ' . ($apr['apellidos'] ?? ''))
                : 'Aprendiz #' . ($m['aprendizId'] ?? '?');
            $m['cursoNombre'] = $cur['nombre'] ?? ('Curso #' . ($m['cursoId'] ?? '?'));
            return $m;
        }, $matriculas);
    }

    private function enrichCalificaciones(array $calificaciones): array
    {
        $matriculas = $this->indexById($this->enrichMatriculas($this->db->getAll('matriculas')));

        return array_map(function (array $cal) use ($matriculas): array {
            $mat = $matriculas[(int) ($cal['matriculaId'] ?? 0)] ?? null;
            $cal['aprendizNombre'] = $mat['aprendizNombre'] ?? 'Desconocido';
            $cal['cursoNombre'] = $mat['cursoNombre'] ?? 'Desconocido';
            $cal['matriculaEstado'] = $mat['estado'] ?? '';
            return $cal;
        }, $calificaciones);
    }

    private function indexById(array $rows): array
    {
        $map = [];
        foreach ($rows as $row) {
            if (isset($row['id'])) {
                $map[(int) $row['id']] = $row;
            }
        }
        return $map;
    }
}
