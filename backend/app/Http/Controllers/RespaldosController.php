<?php

namespace App\Http\Controllers;

use App\Support\Schema;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Symfony\Component\Process\Process as SymfonyProcess;

/**
 * Módulo `respaldos` (FASE F 03) — ciclo de backups del sistema.
 *
 * - Lectura por API del registro del sistema (tabla test.respaldos).
 * - Crear: ejecuta pg_dump (esquemas test + global de la BD configurada)
 *   y registra la fila EXITOSO/FALLIDO con el peso real del archivo.
 * - Descargar: entrega el .dump generado (BinaryFileResponse).
 * - El middleware modulo.visualgas:respaldos valida el A06 antes de llegar;
 *   crear/descargar exigen además rol ADMINISTRADOR (ruta).
 */
class RespaldosController extends Controller
{
    private const LIMITE_LISTA = 200;

    private const DIR_RESPALDOS = 'respaldos';

    /* ===================================================================== */
    /* GET /api/respaldos                                                    */
    /* ===================================================================== */
    public function listar(Request $request): JsonResponse
    {
        $validado = Validator::make($request->query(), [
            'busqueda' => ['nullable', 'string', 'max:80'],
        ])->validated() + ['busqueda' => trim((string) $request->query('busqueda', ''))];

        $consulta = DB::table(Schema::t('respaldos'))
            ->orderByDesc('respaldado_en')
            ->orderByDesc('id')
            ->limit(self::LIMITE_LISTA);

        if ($validado['busqueda'] !== '') {
            $consulta->where(function ($filtro) use ($validado) {
                $filtro->where('nombre', 'ilike', '%'.$validado['busqueda'].'%')
                    ->orWhere('descripcion', 'ilike', '%'.$validado['busqueda'].'%');
            });
        }

        $respaldos = $consulta->get([
            'id', 'nombre', 'descripcion', 'tamano_bytes', 'estado', 'respaldado_en',
        ])->all();

        return response()->json([
            'total' => count($respaldos),
            'respaldos' => array_map(static fn (object $r) => [
                'id' => (int) $r->id,
                'nombre' => (string) $r->nombre,
                'descripcion' => $r->descripcion,
                'tamano_bytes' => (int) $r->tamano_bytes,
                'estado' => (string) $r->estado,
                'respaldado_en' => (string) $r->respaldado_en,
            ], $respaldos),
        ]);
    }

    /* ===================================================================== */
    /* GET /api/respaldos/pdf (barryvdh/laravel-dompdf)                      */
    /* ===================================================================== */
    public function pdf(Request $request): mixed
    {
        $validado = Validator::make($request->query(), [
            'busqueda' => ['nullable', 'string', 'max:80'],
        ])->validated() + ['busqueda' => trim((string) $request->query('busqueda', ''))];

        $consulta = DB::table(Schema::t('respaldos'))
            ->orderByDesc('respaldado_en')
            ->orderByDesc('id')
            ->limit(500);

        if ($validado['busqueda'] !== '') {
            $consulta->where(function ($filtro) use ($validado) {
                $filtro->where('nombre', 'ilike', '%'.$validado['busqueda'].'%')
                    ->orWhere('descripcion', 'ilike', '%'.$validado['busqueda'].'%');
            });
        }

        $filas = $consulta->get([
            'id', 'nombre', 'descripcion', 'tamano_bytes', 'estado', 'respaldado_en',
        ])->all();

        $datos = array_map(static function (object $r): array {
            $bytes = (int) $r->tamano_bytes;
            $gb = $bytes / 1024 ** 3;
            $tamano = $bytes <= 0 ? 'N/A' : ($gb >= 1 ? round($gb, 1).' GB' : round($bytes / 1024 ** 2, 1).' MB');

            return [
                'id' => (int) $r->id,
                'nombre' => (string) $r->nombre,
                'descripcion' => $r->descripcion,
                'tamano' => $tamano,
                'fecha' => \Carbon\Carbon::parse((string) $r->respaldado_en)->format('d/m/Y H:i'),
                'estado' => (string) $r->estado,
            ];
        }, $filas);

        $pdf = Pdf::loadView('pdf.respaldos', [
            'filas' => $datos,
            'generado' => now()->format('d/m/Y H:i'),
        ])->setPaper('a4', 'landscape');

        return $pdf->download('respaldos_visualgas.pdf');
    }

    /* ===================================================================== */
    /* POST /api/respaldos — lanza pg_dump (test + global) y registra la fila */
    /* ===================================================================== */
    public function crear(Request $request): JsonResponse
    {
        $validado = Validator::make($request->all(), [
            'descripcion' => ['nullable', 'string', 'max:200'],
        ])->validated();

        $conexion = config('database.connections.pgsql');
        $esquema = (string) env('DB_SCHEMA', 'public');
        $dirDestino = storage_path('app'.DIRECTORY_SEPARATOR.self::DIR_RESPALDOS);

        if (! is_dir($dirDestino)) {
            @mkdir($dirDestino, 0775, true);
        }

        $nombre = 'bak_visualgas_'.now()->format('Ymd_His').'.dump';
        $rutaDestino = $dirDestino.DIRECTORY_SEPARATOR.$nombre;

        /* pg_dump en Windows: la salida de error se une con 2>&1 para poder
         * reportar el motivo real de la falla en la fila FALLIDO. */
        $logDestino = $dirDestino.DIRECTORY_SEPARATOR.'_pgdump_err.log';
        $comando = sprintf(
            '"%s" -h %s -p %s -U %s -Fc -n %s -n global -d %s -f "%s" 2>"%s" 1>NUL',
            env('VISUALGAS_PG_DUMP', 'C:\\Program Files\\PostgreSQL\\17\\bin\\pg_dump.exe'),
            (string) ($conexion['host'] ?? '127.0.0.1'),
            (string) ($conexion['port'] ?? '5432'),
            (string) ($conexion['username'] ?? 'postgres'),
            $esquema,
            (string) ($conexion['database'] ?? 'bap_database'),
            $rutaDestino,
            $logDestino,
        );

        /* Contexto web: el SAPI de artisan serve recorta el entorno heredado,
         * lo que rompe a pg_dump (sin SystemRoot/ComSpec/PATH). Se inyectan
         * las variables mínimas de Windows junto con la contraseña de la BD. */
        $entorno = [
            'PGPASSWORD' => (string) ($conexion['password'] ?? ''),
            'SystemRoot' => (string) (getenv('SystemRoot') ?: 'C:\\Windows'),
            'windir' => (string) (getenv('windir') ?: 'C:\\Windows'),
            'ComSpec' => (string) (getenv('ComSpec') ?: 'C:\\Windows\\system32\\cmd.exe'),
            'PATH' => (string) (getenv('PATH') ?: 'C:\\Windows\\System32;C:\\Windows'),
            'TEMP' => (string) (getenv('TEMP') ?: sys_get_temp_dir()),
            'TMP' => (string) (getenv('TMP') ?: sys_get_temp_dir()),
        ];

        $resultado = SymfonyProcess::fromShellCommandline($comando, base_path(), $entorno, null, 600);
        $resultado->run();

        $descripcion = trim((string) ($validado['descripcion'] ?? ''));
        if ($descripcion === '') {
            $descripcion = 'Respaldo manual desde el panel (esquemas '.$esquema.' + global).';
        }

        if ($resultado->isSuccessful() && is_file($rutaDestino)) {
            $tamano = (int) filesize($rutaDestino);

            $id = DB::table(Schema::t('respaldos'))->insertGetId([
                'nombre' => $nombre,
                'descripcion' => $descripcion,
                'tamano_bytes' => $tamano,
                'estado' => 'EXITOSO',
                'respaldado_en' => now(),
                'creado_en' => now(),
                'actualizado_en' => now(),
            ]);

            return response()->json([
                'message' => 'Respaldo generado correctamente.',
                'respaldo' => [
                    'id' => (int) $id,
                    'nombre' => $nombre,
                    'descripcion' => $descripcion,
                    'tamano_bytes' => $tamano,
                    'estado' => 'EXITOSO',
                    'respaldado_en' => now()->toIso8601String(),
                ],
            ], 201);
        }

        /* Falla: limpia el archivo parcial y registra la fila FALLIDO. */
        if (is_file($rutaDestino)) {
            @unlink($rutaDestino);
        }

        $detalle = trim($resultado->getErrorOutput() !== '' ? $resultado->getErrorOutput() : $resultado->getOutput());
        $detalle = preg_replace('/\s+/', ' ', $detalle) ?: '';
        if (is_file($logDestino)) {
            $crudo = (string) file_get_contents($logDestino);
            if (trim($crudo) !== '') {
                $detalle = 'log='.preg_replace('/\s+/', ' ', trim($crudo)).' hex='.bin2hex(mb_substr($crudo, 0, 40));
            }
            @unlink($logDestino);
        }
        $descripcionFalla = mb_substr(trim($descripcion.' — Falla: '.mb_substr($detalle, 0, 140)), 0, 255);

        DB::table(Schema::t('respaldos'))->insert([
            'nombre' => $nombre,
            'descripcion' => $descripcionFalla,
            'tamano_bytes' => 0,
            'estado' => 'FALLIDO',
            'respaldado_en' => now(),
            'creado_en' => now(),
            'actualizado_en' => now(),
        ]);

        return response()->json([
            'message' => 'El respaldo no pudo generarse. Revisa el registro del módulo.',
            'detalle' => mb_substr($detalle, 0, 300),
        ], 502);
    }

    /* ===================================================================== */
    /* GET /api/respaldos/{id}/descargar — entrega el .dump generado          */
    /* ===================================================================== */
    public function descargar(int $id): mixed
    {
        $fila = DB::table(Schema::t('respaldos'))->where('id', $id)->first();

        if (! $fila) {
            return response()->json(['message' => 'Respaldo no encontrado.'], 404);
        }

        if ((string) $fila->estado !== 'EXITOSO') {
            return response()->json([
                'message' => 'El respaldo no está disponible (estado '.(string) $fila->estado.').',
            ], 409);
        }

        $nombre = (string) $fila->nombre;
        $ruta = storage_path('app'.DIRECTORY_SEPARATOR.self::DIR_RESPALDOS.DIRECTORY_SEPARATOR.$nombre);

        if (! is_file($ruta) || basename($ruta) !== $nombre) {
            return response()->json([
                'message' => 'El archivo del respaldo no existe en el servidor.',
            ], 404);
        }

        return response()->download($ruta, $nombre);
    }
}
