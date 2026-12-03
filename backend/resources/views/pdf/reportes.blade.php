<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <title>Reportes VisualGas</title>
    <style>
        body { font-family: DejaVu Sans, sans-serif; font-size: 10px; color: #1e293b; }
        .cabecera { background: #0f172a; color: #fff; padding: 14px 18px; }
        .cabecera h1 { font-size: 18px; margin: 0; }
        .cabecera p { font-size: 10px; margin: 4px 0 0; color: #fae77a; }
        h2 { font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; color: #0f172a; margin: 18px 0 6px; border-bottom: 2px solid #eab308; padding-bottom: 3px; }
        table { width: 100%; border-collapse: collapse; }
        th { background: #eab308; color: #0f172a; text-align: left; padding: 5px 8px; font-size: 9px; text-transform: uppercase; }
        td { border-bottom: 1px solid #e2e8f0; padding: 4px 8px; }
        .resumen { width: 100%; border-collapse: separate; border-spacing: 6px 0; margin-top: 12px; }
        .resumen td { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px; text-align: center; }
        .resumen .valor { font-size: 16px; font-weight: bold; color: #0f172a; display: block; }
        .resumen .etiqueta { font-size: 8px; text-transform: uppercase; color: #64748b; }
        .num { text-align: right; }
        .pie { margin-top: 16px; font-size: 9px; color: #94a3b8; }
    </style>
</head>
<body>
    <div class="cabecera">
        <h1>VisualGas · Reporte de plataforma</h1>
        <p>BAP SRL · generado el {{ $generado }}</p>
    </div>

    <table class="resumen">
        <tr>
            <td><span class="valor">{{ $resumen['empresas'] }}</span><span class="etiqueta">Empresas</span></td>
            <td><span class="valor">{{ $resumen['suscripciones_activas'] }}</span><span class="etiqueta">Suscripciones activas</span></td>
            <td><span class="valor">{{ $resumen['suscripciones_pendientes'] }}</span><span class="etiqueta">Pendientes</span></td>
            <td><span class="valor">Bs {{ number_format($resumen['ingreso_total'], 2) }}</span><span class="etiqueta">Ingreso total</span></td>
            <td><span class="valor">Bs {{ number_format($resumen['ingreso_mes_actual'], 2) }}</span><span class="etiqueta">Ingreso del mes</span></td>
        </tr>
    </table>

    <h2>Empresas y suscripciones</h2>
    <table>
        <thead>
            <tr>
                <th>ID</th>
                <th>Razón social</th>
                <th>NIT</th>
                <th>Suscripción</th>
                <th>Plan</th>
                <th>Precio</th>
                <th>Vence</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($empresas as $e)
                <tr>
                    <td>{{ $e['id'] }}</td>
                    <td>{{ $e['razon_social'] }}</td>
                    <td>{{ $e['nit'] }}</td>
                    <td>{{ $e['suscripcion_estado'] ?? 'Sin suscripción' }}</td>
                    <td>{{ $e['plan'] ?? '—' }}</td>
                    <td class="num">{{ $e['precio'] === null ? '—' : $e['moneda'].' '.number_format($e['precio'], 2) }}</td>
                    <td>{{ $e['vence'] ? substr($e['vence'], 0, 10) : '—' }}</td>
                </tr>
            @empty
                <tr><td colspan="7">Sin empresas registradas.</td></tr>
            @endforelse
        </tbody>
    </table>

    <h2>Ingresos mensuales (pagos aprobados)</h2>
    <table>
        <thead>
            <tr><th>Mes</th><th class="num" style="text-align: right;">Total</th></tr>
        </thead>
        <tbody>
            @forelse ($ingresos as $f)
                <tr>
                    <td>{{ $f['mes'] }}</td>
                    <td class="num">Bs {{ number_format($f['total'], 2) }}</td>
                </tr>
            @empty
                <tr><td colspan="2">Sin ingresos registrados.</td></tr>
            @endforelse
        </tbody>
    </table>

    <h2>Suscripciones por plan</h2>
    <table>
        <thead>
            <tr><th>Plan</th><th class="num" style="text-align: right;">Precio</th><th class="num" style="text-align: right;">Duración (meses)</th><th class="num" style="text-align: right;">Suscripciones</th></tr>
        </thead>
        <tbody>
            @forelse ($porPlan as $p)
                <tr>
                    <td>{{ $p['plan'] }}</td>
                    <td class="num">{{ $p['moneda'].' '.number_format($p['precio'], 2) }}</td>
                    <td class="num">{{ $p['duracion_meses'] }}</td>
                    <td class="num">{{ $p['suscripciones'] }}</td>
                </tr>
            @empty
                <tr><td colspan="4">Sin suscripciones vigentes.</td></tr>
            @endforelse
        </tbody>
    </table>

    <h2>Últimos pagos registrados</h2>
    <table>
        <thead>
            <tr><th>ID</th><th>Empresa</th><th>Plan</th><th>Estado</th><th class="num" style="text-align: right;">Monto</th><th>Registrado</th></tr>
        </thead>
        <tbody>
            @forelse ($ultimosPagos as $f)
                <tr>
                    <td>{{ $f['pago_id'] }}</td>
                    <td>{{ $f['empresa'] }}</td>
                    <td>{{ $f['plan'] }}</td>
                    <td>{{ $f['estado'] }}</td>
                    <td class="num">{{ $f['moneda'].' '.number_format($f['monto'], 2) }}</td>
                    <td>{{ substr($f['creado_en'], 0, 10) }}</td>
                </tr>
            @empty
                <tr><td colspan="6">Sin pagos registrados.</td></tr>
            @endforelse
        </tbody>
    </table>

    <p class="pie">Documento generado por VisualGas · uso interno. No compartir fuera de la empresa.</p>
</body>
</html>
