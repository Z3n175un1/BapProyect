<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <title>Reporte global VisualGas</title>
    <style>
        body { font-family: DejaVu Sans, sans-serif; font-size: 9px; color: #1e293b; }
        .cabecera { background: #0f172a; color: #fff; padding: 12px 16px; }
        .cabecera h1 { font-size: 17px; margin: 0; }
        .cabecera p { font-size: 9px; margin: 4px 0 0; color: #fae77a; }
        h2 { font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #0f172a; margin: 16px 0 5px; border-bottom: 2px solid #eab308; padding-bottom: 3px; }
        h3 { font-size: 10px; color: #334155; margin: 10px 0 4px; }
        table { width: 100%; border-collapse: collapse; }
        th { background: #eab308; color: #0f172a; text-align: left; padding: 4px 6px; font-size: 8px; text-transform: uppercase; }
        td { border-bottom: 1px solid #e2e8f0; padding: 3px 6px; }
        .resumen { width: 100%; border-collapse: separate; border-spacing: 5px 0; margin-top: 10px; }
        .resumen td { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 5px; padding: 8px; text-align: center; }
        .resumen .valor { font-size: 13px; font-weight: bold; color: #0f172a; display: block; }
        .resumen .etiqueta { font-size: 7px; text-transform: uppercase; color: #64748b; }
        .num { text-align: right; }
        .pie { margin-top: 14px; font-size: 8px; color: #94a3b8; }
        .vacio { color: #94a3b8; font-style: italic; }
    </style>
</head>
<body>
    <div class="cabecera">
        <h1>VisualGas · Reporte global</h1>
        <p>
            Generado el {{ $generado }}
            @if ($datos['filtros']['desde'] || $datos['filtros']['hasta'])
                · Periodo: {{ $datos['filtros']['desde'] ?? 'inicio' }} a {{ $datos['filtros']['hasta'] ?? 'hoy' }}
            @endif
        </p>
    </div>

    @php
        $secciones = $datos['secciones'];
    @endphp

    @isset($secciones['cuentas_por_pagar'])
        @php $cxp = $secciones['cuentas_por_pagar']; @endphp
        <h2>Cuentas por pagar</h2>
        <table class="resumen">
            <tr>
                <td><span class="valor">{{ $cxp['resumen']['documentos'] }}</span><span class="etiqueta">Documentos</span></td>
                <td><span class="valor">Bs {{ number_format($cxp['resumen']['total_bob'], 2) }}</span><span class="etiqueta">Total</span></td>
                <td><span class="valor">Bs {{ number_format($cxp['resumen']['pagado_bob'], 2) }}</span><span class="etiqueta">Pagado</span></td>
                <td><span class="valor">Bs {{ number_format($cxp['resumen']['saldo_bob'], 2) }}</span><span class="etiqueta">Saldo</span></td>
                <td><span class="valor">{{ $cxp['resumen']['pendientes'] }}</span><span class="etiqueta">Pendientes</span></td>
            </tr>
        </table>
        <table>
            <thead>
                <tr><th>Fecha</th><th>Documento</th><th>Proveedor</th><th>Estado</th><th class="num">Total</th><th class="num">Pagado</th><th class="num">Saldo</th></tr>
            </thead>
            <tbody>
                @forelse (array_slice($cxp['filas'], 0, 40) as $f)
                    <tr>
                        <td>{{ $f['fecha'] }}</td>
                        <td>{{ $f['numero_documento'] ?? '—' }}</td>
                        <td>{{ $f['proveedor'] }}</td>
                        <td>{{ $f['estado'] }}</td>
                        <td class="num">{{ $f['moneda'] }} {{ number_format($f['total'], 2) }}</td>
                        <td class="num">{{ number_format($f['pagado'], 2) }}</td>
                        <td class="num">{{ number_format($f['saldo'], 2) }}</td>
                    </tr>
                @empty
                    <tr><td colspan="7" class="vacio">Sin cuentas por pagar en el periodo.</td></tr>
                @endforelse
            </tbody>
        </table>
    @endisset

    @isset($secciones['cuentas_por_cobrar'])
        @php $cxc = $secciones['cuentas_por_cobrar']; @endphp
        <h2>Cuentas por cobrar</h2>
        <table class="resumen">
            <tr>
                <td><span class="valor">{{ $cxc['resumen']['documentos'] }}</span><span class="etiqueta">Documentos</span></td>
                <td><span class="valor">Bs {{ number_format($cxc['resumen']['cartera_bob'], 2) }}</span><span class="etiqueta">Cartera BOB</span></td>
                <td><span class="valor">$ {{ number_format($cxc['resumen']['cartera_usd'], 2) }}</span><span class="etiqueta">Cartera USD</span></td>
                <td><span class="valor">Bs {{ number_format($cxc['resumen']['cobrado_bob'], 2) }}</span><span class="etiqueta">Cobrado BOB</span></td>
                <td><span class="valor">{{ $cxc['resumen']['vencidos'] }}</span><span class="etiqueta">Vencidos</span></td>
            </tr>
        </table>
        <table>
            <thead>
                <tr><th>Fecha</th><th>Documento</th><th>Cliente</th><th>Estado</th><th class="num">Total</th><th class="num">Cobrado</th><th class="num">Saldo</th></tr>
            </thead>
            <tbody>
                @forelse (array_slice($cxc['filas'], 0, 40) as $f)
                    <tr>
                        <td>{{ $f['fecha'] }}</td>
                        <td>{{ $f['numero_documento'] ?? '—' }}</td>
                        <td>{{ $f['cliente'] }}</td>
                        <td>{{ $f['estado'] }}{{ $f['vencido'] ? ' · VENCIDO' : '' }}</td>
                        <td class="num">{{ $f['moneda'] }} {{ number_format($f['total'], 2) }}</td>
                        <td class="num">{{ number_format($f['cobrado'], 2) }}</td>
                        <td class="num">{{ number_format($f['saldo'], 2) }}</td>
                    </tr>
                @empty
                    <tr><td colspan="7" class="vacio">Sin cuentas por cobrar en el periodo.</td></tr>
                @endforelse
            </tbody>
        </table>
    @endisset

    @isset($secciones['ventas'])
        @php $ventas = $secciones['ventas']; @endphp
        <h2>Ventas</h2>
        <table class="resumen">
            <tr>
                <td><span class="valor">{{ $ventas['resumen']['documentos'] }}</span><span class="etiqueta">Documentos</span></td>
                <td><span class="valor">Bs {{ number_format($ventas['resumen']['total_bob'], 2) }}</span><span class="etiqueta">Total BOB</span></td>
                <td><span class="valor">$ {{ number_format($ventas['resumen']['total_usd'], 2) }}</span><span class="etiqueta">Total USD</span></td>
            </tr>
        </table>
        <table>
            <thead>
                <tr><th>Mes</th><th class="num">Documentos</th><th class="num">Total BOB</th><th class="num">Total USD</th></tr>
            </thead>
            <tbody>
                @forelse ($ventas['por_mes'] as $f)
                    <tr>
                        <td>{{ $f['mes'] }}</td>
                        <td class="num">{{ $f['documentos'] }}</td>
                        <td class="num">{{ number_format($f['total_bob'], 2) }}</td>
                        <td class="num">{{ number_format($f['total_usd'], 2) }}</td>
                    </tr>
                @empty
                    <tr><td colspan="4" class="vacio">Sin ventas en el periodo.</td></tr>
                @endforelse
            </tbody>
        </table>
    @endisset

    @isset($secciones['compras'])
        @php $compras = $secciones['compras']; @endphp
        <h2>Compras</h2>
        <table class="resumen">
            <tr>
                <td><span class="valor">{{ $compras['resumen']['compras'] }}</span><span class="etiqueta">Compras</span></td>
                <td><span class="valor">Bs {{ number_format($compras['resumen']['total_bob'], 2) }}</span><span class="etiqueta">Total BOB</span></td>
                <td><span class="valor">$ {{ number_format($compras['resumen']['total_usd'], 2) }}</span><span class="etiqueta">Total USD</span></td>
                <td><span class="valor">{{ $compras['resumen']['pendientes'] }}</span><span class="etiqueta">Pendientes</span></td>
                <td><span class="valor">{{ $compras['resumen']['pagadas'] }}</span><span class="etiqueta">Pagadas</span></td>
            </tr>
        </table>
        <table>
            <thead>
                <tr><th>Fecha</th><th>Documento</th><th>Proveedor</th><th>Estado</th><th class="num">Monto BOB</th><th class="num">Monto USD</th></tr>
            </thead>
            <tbody>
                @forelse (array_slice($compras['filas'], 0, 40) as $f)
                    <tr>
                        <td>{{ $f['fecha'] }}</td>
                        <td>{{ $f['numero_documento'] ?? '—' }}</td>
                        <td>{{ $f['proveedor'] }}</td>
                        <td>{{ $f['estado'] }}</td>
                        <td class="num">{{ $f['monto_bob'] === null ? '—' : number_format($f['monto_bob'], 2) }}</td>
                        <td class="num">{{ $f['monto_usd'] === null ? '—' : number_format($f['monto_usd'], 2) }}</td>
                    </tr>
                @empty
                    <tr><td colspan="6" class="vacio">Sin compras en el periodo.</td></tr>
                @endforelse
            </tbody>
        </table>
    @endisset

    @isset($secciones['caja'])
        @php $caja = $secciones['caja']; @endphp
        <h2>Cajas y bancos</h2>
        <table class="resumen">
            <tr>
                <td><span class="valor">{{ $caja['resumen']['movimientos'] }}</span><span class="etiqueta">Movimientos</span></td>
                <td><span class="valor">Bs {{ number_format($caja['resumen']['ingresos_bob'], 2) }}</span><span class="etiqueta">Ingresos</span></td>
                <td><span class="valor">Bs {{ number_format($caja['resumen']['egresos_bob'], 2) }}</span><span class="etiqueta">Egresos</span></td>
                <td><span class="valor">Bs {{ number_format($caja['resumen']['saldo_bob'], 2) }}</span><span class="etiqueta">Saldo</span></td>
            </tr>
        </table>
        @if ($caja['por_caja'] !== [])
            <h3>Por caja</h3>
            <table>
                <thead><tr><th>Caja / banco</th><th class="num">Ingresos</th><th class="num">Egresos</th><th class="num">Saldo</th></tr></thead>
                <tbody>
                    @foreach ($caja['por_caja'] as $f)
                        <tr>
                            <td>{{ $f['caja'] }}</td>
                            <td class="num">{{ number_format($f['ingresos'], 2) }}</td>
                            <td class="num">{{ number_format($f['egresos'], 2) }}</td>
                            <td class="num">{{ number_format($f['saldo'], 2) }}</td>
                        </tr>
                    @endforeach
                </tbody>
            </table>
        @endif
    @endisset

    @isset($secciones['contabilidad'])
        @php $conta = $secciones['contabilidad']; @endphp
        <h2>Contabilidad</h2>
        <table class="resumen">
            <tr>
                <td><span class="valor">Bs {{ number_format($conta['resumen']['activo'], 2) }}</span><span class="etiqueta">Activo</span></td>
                <td><span class="valor">Bs {{ number_format($conta['resumen']['pasivo'], 2) }}</span><span class="etiqueta">Pasivo</span></td>
                <td><span class="valor">Bs {{ number_format($conta['resumen']['patrimonio'], 2) }}</span><span class="etiqueta">Patrimonio</span></td>
                <td><span class="valor">Bs {{ number_format($conta['resumen']['ingresos'], 2) }}</span><span class="etiqueta">Ingresos</span></td>
                <td><span class="valor">Bs {{ number_format($conta['resumen']['gastos'], 2) }}</span><span class="etiqueta">Gastos</span></td>
                <td><span class="valor">Bs {{ number_format($conta['resumen']['resultado'], 2) }}</span><span class="etiqueta">Resultado</span></td>
            </tr>
        </table>

        <h3>Balance de comprobación</h3>
        <table>
            <thead>
                <tr><th>Código</th><th>Cuenta</th><th class="num">Debe</th><th class="num">Haber</th><th class="num">Saldo deudor</th><th class="num">Saldo acreedor</th></tr>
            </thead>
            <tbody>
                @forelse (array_slice($conta['comprobacion'], 0, 30) as $f)
                    <tr>
                        <td>{{ $f['cuenta_codigo'] }}</td>
                        <td>{{ $f['cuenta_nombre'] }}</td>
                        <td class="num">{{ number_format($f['total_debe'], 2) }}</td>
                        <td class="num">{{ number_format($f['total_haber'], 2) }}</td>
                        <td class="num">{{ number_format($f['saldo_deudor'], 2) }}</td>
                        <td class="num">{{ number_format($f['saldo_acreedor'], 2) }}</td>
                    </tr>
                @empty
                    <tr><td colspan="6" class="vacio">Sin datos contables.</td></tr>
                @endforelse
            </tbody>
        </table>
    @endisset

    <p class="pie">Reporte generado automáticamente por VisualGas · BAP SRL</p>
</body>
</html>
