<?php

declare(strict_types=1);

class Validator
{
    private DbClient $db;

    public function __construct(DbClient $db)
    {
        $this->db = $db;
    }

    /**
     * Valida y normaliza el payload según el recurso.
     * Retorna ['errors' => array, 'data' => array].
     */
    public function validateAndSanitize(string $resource, array $input, ?int $ignoreId = null): array
    {
        return match ($resource) {
            'programas'      => $this->validatePrograma($input, $ignoreId),
            'aprendices'     => $this->validateAprendiz($input, $ignoreId),
            'instructores'   => $this->validateInstructor($input, $ignoreId),
            'cursos'         => $this->validateCurso($input),
            'matriculas'     => $this->validateMatricula($input, $ignoreId),
            'calificaciones' => $this->validateCalificacion($input),
            default          => ['errors' => ['Recurso no soportado.'], 'data' => []],
        };
    }

    /**
     * Verifica si un registro puede eliminarse sin dejar referencias huérfanas.
     */
    public function canDelete(string $resource, int $id): ?string
    {
        $dependencies = [
            'instructores' => ['table' => 'cursos', 'fk' => 'instructorId', 'label' => 'cursos asignados'],
            'aprendices'   => ['table' => 'matriculas', 'fk' => 'aprendizId', 'label' => 'matrículas registradas'],
            'cursos'       => ['table' => 'matriculas', 'fk' => 'cursoId', 'label' => 'matrículas registradas'],
            'matriculas'   => ['table' => 'calificaciones', 'fk' => 'matriculaId', 'label' => 'calificaciones asociadas'],
        ];

        if (!isset($dependencies[$resource])) {
            return null;
        }

        $dep = $dependencies[$resource];
        $rows = $this->db->getAll($dep['table']);
        foreach ($rows as $row) {
            if ((int) ($row[$dep['fk']] ?? 0) === $id) {
                return "No se puede eliminar porque tiene {$dep['label']}.";
            }
        }

        return null;
    }

    private function validatePrograma(array $in, ?int $ignoreId): array
    {
        $errors = [];
        $nombre = $this->str($in, 'nombre');
        $codigo = strtoupper($this->str($in, 'codigo'));
        $nivel = $this->str($in, 'nivel');
        $duracion = $this->int($in, 'duracion');
        $estado = $this->bool($in, 'estado', true);

        if ($nombre === '') $errors[] = 'El nombre del programa es obligatorio.';
        elseif (mb_strlen($nombre) < 3 || mb_strlen($nombre) > 50) $errors[] = 'El nombre del programa debe tener entre 3 y 50 caracteres.';
        if ($codigo === '') $errors[] = 'El código del programa es obligatorio.';
        elseif (mb_strlen($codigo) < 2 || mb_strlen($codigo) > 15) $errors[] = 'El código del programa debe tener entre 2 y 15 caracteres.';
        if (!in_array($nivel, ['Técnico', 'Tecnólogo', 'Especialización', 'Curso Corto'], true)) {
            $errors[] = "El nivel debe ser 'Técnico', 'Tecnólogo', 'Especialización' o 'Curso Corto'.";
        }
        if ($duracion < 1 || $duracion > 120) {
            $errors[] = 'La duración debe estar entre 1 y 120 meses.';
        }

        if ($codigo !== '' && $this->existsValue('programas', 'codigo', $codigo, $ignoreId, true)) {
            $errors[] = "Ya existe un programa con el código '{$codigo}'.";
        }

        return [
            'errors' => $errors,
            'data'   => [
                'nombre'   => $nombre,
                'codigo'   => $codigo,
                'nivel'    => $nivel,
                'duracion' => $duracion,
                'estado'   => $estado,
            ],
        ];
    }

    private function validateAprendiz(array $in, ?int $ignoreId): array
    {
        $errors = [];
        $documento = $this->str($in, 'documento');
        $nombres = $this->str($in, 'nombres');
        $apellidos = $this->str($in, 'apellidos');
        $correo = strtolower($this->str($in, 'correo'));
        $telefono = $this->str($in, 'telefono');
        $fechaNacimiento = $this->str($in, 'fechaNacimiento');
        $ciudad = $this->str($in, 'ciudad');
        $estado = $this->str($in, 'estado') ?: 'Activo';

        if ($documento === '') {
            $errors[] = 'El documento es obligatorio.';
        } elseif (!preg_match('/^[0-9]{5,12}$/', $documento)) {
            $errors[] = 'El documento debe contener entre 5 y 12 dígitos numéricos.';
        }
        if ($nombres === '') {
            $errors[] = 'Los nombres son obligatorios.';
        } elseif (!preg_match('/^[\p{L}\s.\'-]{2,45}$/u', $nombres)) {
            $errors[] = 'Los nombres deben tener entre 2 y 45 caracteres y contener solo letras.';
        }
        if ($apellidos === '') {
            $errors[] = 'Los apellidos son obligatorios.';
        } elseif (!preg_match('/^[\p{L}\s.\'-]{2,45}$/u', $apellidos)) {
            $errors[] = 'Los apellidos deben tener entre 2 y 45 caracteres y contener solo letras.';
        }
        if (mb_strlen($correo) > 80 || !filter_var($correo, FILTER_VALIDATE_EMAIL)) {
            $errors[] = 'El correo electrónico no es válido o supera los 80 caracteres.';
        }
        if ($telefono === '') {
            $errors[] = 'El teléfono es obligatorio.';
        } elseif (!preg_match('/^[0-9]{7,12}$/', $telefono)) {
            $errors[] = 'El teléfono debe contener entre 7 y 12 dígitos numéricos.';
        }
        $minBirth = date('Y-m-d', strtotime('-100 years'));
        $maxBirth = date('Y-m-d', strtotime('-14 years'));
        if (!$this->isValidDate($fechaNacimiento)) {
            $errors[] = 'La fecha de nacimiento debe tener formato YYYY-MM-DD.';
        } elseif ($fechaNacimiento < $minBirth || $fechaNacimiento > $maxBirth) {
            $errors[] = 'La fecha de nacimiento debe corresponder a una edad entre 14 y 100 años.';
        }
        if ($ciudad === '') {
            $errors[] = 'La ciudad es obligatoria.';
        } elseif (!preg_match('/^[\p{L}\s.\'-]{2,40}$/u', $ciudad)) {
            $errors[] = 'La ciudad debe tener entre 2 y 40 caracteres y contener solo letras.';
        }
        if (!in_array($estado, ['Activo', 'Inactivo'], true)) {
            $errors[] = "El estado debe ser 'Activo' o 'Inactivo'.";
        }

        if ($documento !== '' && $this->existsValue('aprendices', 'documento', $documento, $ignoreId)) {
            $errors[] = "Ya existe un aprendiz con el documento '{$documento}'.";
        }
        if ($correo !== '' && $this->existsValue('aprendices', 'correo', $correo, $ignoreId, true)) {
            $errors[] = "Ya existe un aprendiz con el correo '{$correo}'.";
        }

        return [
            'errors' => $errors,
            'data'   => [
                'documento'       => $documento,
                'nombres'         => $nombres,
                'apellidos'       => $apellidos,
                'correo'          => $correo,
                'telefono'        => $telefono,
                'fechaNacimiento' => $fechaNacimiento,
                'ciudad'          => $ciudad,
                'estado'          => $estado,
            ],
        ];
    }

    private function validateInstructor(array $in, ?int $ignoreId): array
    {
        $errors = [];
        $documento = $this->str($in, 'documento');
        $nombres = $this->str($in, 'nombres');
        $apellidos = $this->str($in, 'apellidos');
        $correo = strtolower($this->str($in, 'correo'));
        $especialidad = $this->str($in, 'especialidad');
        $estado = $this->bool($in, 'estado', true);

        if ($documento === '') {
            $errors[] = 'El documento es obligatorio.';
        } elseif (!preg_match('/^[0-9]{5,12}$/', $documento)) {
            $errors[] = 'El documento debe contener entre 5 y 12 dígitos numéricos.';
        }
        if ($nombres === '') {
            $errors[] = 'Los nombres son obligatorios.';
        } elseif (!preg_match('/^[\p{L}\s.\'-]{2,45}$/u', $nombres)) {
            $errors[] = 'Los nombres deben tener entre 2 y 45 caracteres y contener solo letras.';
        }
        if ($apellidos === '') {
            $errors[] = 'Los apellidos son obligatorios.';
        } elseif (!preg_match('/^[\p{L}\s.\'-]{2,45}$/u', $apellidos)) {
            $errors[] = 'Los apellidos deben tener entre 2 y 45 caracteres y contener solo letras.';
        }
        if (mb_strlen($correo) > 80 || !filter_var($correo, FILTER_VALIDATE_EMAIL)) {
            $errors[] = 'El correo electrónico no es válido o supera los 80 caracteres.';
        }
        if ($especialidad === '') {
            $errors[] = 'La especialidad es obligatoria.';
        } elseif (!preg_match('/^[\p{L}\s.,\'-]{2,50}$/u', $especialidad)) {
            $errors[] = 'La especialidad debe tener entre 2 y 50 caracteres y contener solo letras.';
        }

        if ($documento !== '' && $this->existsValue('instructores', 'documento', $documento, $ignoreId)) {
            $errors[] = "Ya existe un instructor con el documento '{$documento}'.";
        }
        if ($correo !== '' && $this->existsValue('instructores', 'correo', $correo, $ignoreId, true)) {
            $errors[] = "Ya existe un instructor con el correo '{$correo}'.";
        }

        return [
            'errors' => $errors,
            'data'   => [
                'documento'    => $documento,
                'nombres'      => $nombres,
                'apellidos'    => $apellidos,
                'correo'       => $correo,
                'especialidad' => $especialidad,
                'estado'       => $estado,
            ],
        ];
    }

    private function validateCurso(array $in): array
    {
        $errors = [];
        $nombre = $this->str($in, 'nombre');
        $descripcion = $this->str($in, 'descripcion');
        $horas = $this->int($in, 'horas');
        $instructorId = $this->int($in, 'instructorId');
        $estado = $this->str($in, 'estado') ?: 'Disponible';

        if ($nombre === '') $errors[] = 'El nombre del curso es obligatorio.';
        elseif (mb_strlen($nombre) < 3 || mb_strlen($nombre) > 45) $errors[] = 'El nombre del curso debe tener entre 3 y 45 caracteres.';
        if ($descripcion === '') $errors[] = 'La descripción es obligatoria.';
        elseif (mb_strlen($descripcion) < 5 || mb_strlen($descripcion) > 200) $errors[] = 'La descripción debe tener entre 5 y 200 caracteres.';
        if ($horas < 1 || $horas > 5000) $errors[] = 'Las horas deben estar entre 1 y 5000.';
        if ($instructorId <= 0 || $this->db->getById('instructores', $instructorId) === null) {
            $errors[] = 'El instructor seleccionado no existe.';
        }
        if (!in_array($estado, ['Disponible', 'En curso', 'Finalizado', 'Inactivo'], true)) {
            $errors[] = "El estado debe ser 'Disponible', 'En curso', 'Finalizado' o 'Inactivo'.";
        }

        return [
            'errors' => $errors,
            'data'   => [
                'nombre'       => $nombre,
                'descripcion'  => $descripcion,
                'horas'        => $horas,
                'instructorId' => $instructorId,
                'estado'       => $estado,
            ],
        ];
    }

    private function validateMatricula(array $in, ?int $ignoreId): array
    {
        $errors = [];
        $aprendizId = $this->int($in, 'aprendizId');
        $cursoId = $this->int($in, 'cursoId');
        $fechaMatricula = $this->str($in, 'fechaMatricula') ?: date('Y-m-d');
        $estado = $this->str($in, 'estado') ?: 'Matriculado';

        if ($aprendizId <= 0 || $this->db->getById('aprendices', $aprendizId) === null) {
            $errors[] = 'El aprendiz seleccionado no existe.';
        }
        if ($cursoId <= 0 || $this->db->getById('cursos', $cursoId) === null) {
            $errors[] = 'El curso seleccionado no existe.';
        }
        if (!$this->isValidDate($fechaMatricula)) {
            $errors[] = 'La fecha de matrícula debe tener formato YYYY-MM-DD.';
        } elseif ($fechaMatricula < '2020-01-01' || $fechaMatricula > date('Y-m-d')) {
            $errors[] = 'La fecha de matrícula debe estar entre 2020-01-01 y la fecha actual.';
        }
        if (!in_array($estado, ['Matriculado', 'Retirado', 'Finalizado'], true)) {
            $errors[] = "El estado debe ser 'Matriculado', 'Retirado' o 'Finalizado'.";
        }

        if ($aprendizId > 0 && $cursoId > 0 && $estado === 'Matriculado') {
            foreach ($this->db->getAll('matriculas') as $row) {
                if ((int) ($row['id'] ?? 0) === $ignoreId) {
                    continue;
                }
                if (
                    (int) ($row['aprendizId'] ?? 0) === $aprendizId &&
                    (int) ($row['cursoId'] ?? 0) === $cursoId &&
                    ($row['estado'] ?? '') === 'Matriculado'
                ) {
                    $errors[] = 'El aprendiz ya tiene una matrícula activa en este curso.';
                    break;
                }
            }
        }

        return [
            'errors' => $errors,
            'data'   => [
                'aprendizId'     => $aprendizId,
                'cursoId'        => $cursoId,
                'fechaMatricula' => $fechaMatricula,
                'estado'         => $estado,
            ],
        ];
    }

    private function validateCalificacion(array $in): array
    {
        $errors = [];
        $matriculaId = $this->int($in, 'matriculaId');
        $notaRaw = $in['nota'] ?? null;
        $nota = is_numeric($notaRaw) ? round((float) $notaRaw, 2) : -1.0;
        $observacion = $this->str($in, 'observacion');
        $fecha = $this->str($in, 'fecha') ?: date('Y-m-d');

        if ($matriculaId <= 0 || $this->db->getById('matriculas', $matriculaId) === null) {
            $errors[] = 'La matrícula seleccionada no existe.';
        }
        if (!is_numeric($notaRaw) || $nota < 0.0 || $nota > 5.0) {
            $errors[] = 'La nota debe estar entre 0.0 y 5.0.';
        }
        if ($observacion === '') {
            $errors[] = 'La observación es obligatoria.';
        } elseif (mb_strlen($observacion) < 3 || mb_strlen($observacion) > 200) {
            $errors[] = 'La observación debe tener entre 3 y 200 caracteres.';
        }
        if (!$this->isValidDate($fecha)) {
            $errors[] = 'La fecha debe tener formato YYYY-MM-DD.';
        } elseif ($fecha < '2020-01-01' || $fecha > date('Y-m-d')) {
            $errors[] = 'La fecha de calificación debe estar entre 2020-01-01 y la fecha actual.';
        }

        return [
            'errors' => $errors,
            'data'   => [
                'matriculaId' => $matriculaId,
                'nota'        => $nota,
                'observacion' => $observacion,
                'fecha'       => $fecha,
            ],
        ];
    }

    private function existsValue(string $resource, string $field, string $value, ?int $ignoreId, bool $caseInsensitive = false): bool
    {
        $needle = $caseInsensitive ? mb_strtolower($value) : $value;
        foreach ($this->db->getAll($resource) as $row) {
            if ((int) ($row['id'] ?? 0) === $ignoreId) {
                continue;
            }
            $current = (string) ($row[$field] ?? '');
            if ($caseInsensitive) {
                $current = mb_strtolower($current);
            }
            if ($current === $needle) {
                return true;
            }
        }
        return false;
    }

    private function str(array $in, string $key): string
    {
        return isset($in[$key]) ? trim((string) $in[$key]) : '';
    }

    private function int(array $in, string $key): int
    {
        return isset($in[$key]) && is_numeric($in[$key]) ? (int) $in[$key] : 0;
    }

    private function bool(array $in, string $key, bool $default = false): bool
    {
        if (!array_key_exists($key, $in)) {
            return $default;
        }
        if (is_bool($in[$key])) {
            return $in[$key];
        }
        return filter_var($in[$key], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE) ?? $default;
    }

    private function isValidDate(string $date): bool
    {
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
            return false;
        }
        [$y, $m, $d] = array_map('intval', explode('-', $date));
        return checkdate($m, $d, $y);
    }
}
