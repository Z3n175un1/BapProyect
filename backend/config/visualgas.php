<?php

/**
 * Configuración de negocio de VisualGas — FASE 4 (registro público).
 *
 * Los montos de los planes son PLACEHOLDERS aprobados por el dueño:
 * solo hay que editarlos aquí (una sola fuente de verdad) cuando se
 * definan los precios finales. El backend SIEMPRE calcula el monto a
 * partir de esta tabla; nunca confía en el monto enviado por el cliente.
 */
return [
    'planes' => [
        'MENSUAL' => [
            'monto' => 3500.00,
            'dias' => 30,
            'etiqueta' => 'Plan mensual',
            'duracion' => '1 mes',
        ],
        'ANUAL' => [
            'monto' => 31500.00,
            'dias' => 365,
            'etiqueta' => 'Plan anual',
            'duracion' => '1 año',
        ],
    ],

    'pago' => [
        /* Instrucciones mostradas en el último paso del register. */
        'whatsapp' => '59179888444',
        'instrucciones' => 'Realiza el pago del plan elegido y envíanos el comprobante para activar tu cuenta.',
    ],

    'comprobante' => [
        /* Límite del archivo del comprobante (bytes) tras decodificar base64. */
        'max_bytes' => 4194304, // 4 MB
        'mimes_validos' => ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
    ],
];
