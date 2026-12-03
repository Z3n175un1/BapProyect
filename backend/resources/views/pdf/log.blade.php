<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <title>Log VisualGas</title>
    <style>
        body { font-family: DejaVu Sans, sans-serif; font-size: 10px; color: #1e293b; }
        .cabecera { background: #0f172a; color: #fff; padding: 14px 18px; }
        .cabecera h1 { font-size: 18px; margin: 0; }
        .cabecera p { font-size: 10px; margin: 4px 0 0; color: #fae77a; }
        table { width: 100%; border-collapse: collapse; margin-top: 12px; }
        th { background: #eab308; color: #0f172a; text-align: left; padding: 6px 8px; font-size: 10px; text-transform: uppercase; }
        td { border-bottom: 1px solid #e2e8f0; padding: 5px 8px; vertical-align: top; }
        .info { color: #475569; font-weight: bold; }
        .advertencia { color: #a16207; font-weight: bold; }
        .critico { color: #b91c1c; font-weight: bold; }
        .tipo { font-size: 9px; font-weight: bold; color: #334155; }
        .pie { margin-top: 14px; font-size: 9px; color: #94a3b8; }
    </style>
</head>
<body>
    <div class="cabecera">
        <h1>VisualGas · Bitácora de actividad del sistema</h1>
        <p>BAP SRL · generado el {{ $generado }} · últimos {{ count($filas) }} eventos</p>
    </div>
    <table>
        <thead>
            <tr>
                <th>ID</th>
                <th>Fecha y hora</th>
                <th>Origen</th>
                <th>Tipo de evento</th>
                <th>Severidad</th>
                <th>Usuario</th>
                <th>Descripción</th>
                <th>IP</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($filas as $fila)
                <tr>
                    <td>{{ $fila['id'] }}</td>
                    <td>{{ $fila['fecha'] }}</td>
                    <td>{{ $fila['origen'] }}</td>
                    <td class="tipo">{{ $fila['tipo'] }}</td>
                    <td @class(['info' => $fila['severidad'] === 'INFO', 'advertencia' => $fila['severidad'] === 'ADVERTENCIA', 'critico' => $fila['severidad'] === 'CRITICO'])>{{ $fila['severidad'] }}</td>
                    <td>{{ $fila['usuario'] }}</td>
                    <td>{{ $fila['descripcion'] }}</td>
                    <td>{{ $fila['ip'] }}</td>
                </tr>
            @empty
                <tr><td colspan="8">Sin eventos con los filtros aplicados.</td></tr>
            @endforelse
        </tbody>
    </table>
    <p class="pie">Documento generado por VisualGas · uso interno. No compartir fuera de la empresa.</p>
</body>
</html>
