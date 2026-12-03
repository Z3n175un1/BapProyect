<?php

use App\Support\Schema as EsquemaVisualGas;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;

/**
 * FASE 4 — tabla `sessions` (driver de sesión configurado: database).
 *
 * Las migraciones default de Laravel se retiraron del proyecto (decisión
 * de fases anteriores), pero el driver `database` del .env espera esta
 * tabla; sin ella, cualquier request que arranque sesión stateful falla.
 */
return new class extends Migration
{
    public function up(): void
    {
        $s = EsquemaVisualGas::activo();

        Schema::create("{$s}.sessions", function (Blueprint $table) {
            $table->string('id')->primary();
            $table->string('user_id')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->longText('payload');
            $table->integer('last_activity')->index();
        });
    }

    public function down(): void
    {
        $s = EsquemaVisualGas::activo();
        Schema::dropIfExists("{$s}.sessions");
    }
};
