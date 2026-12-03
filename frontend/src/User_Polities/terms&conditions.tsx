import LegalDocument, { FichaDatos, Lista, Parrafo, Seccion } from '../components/bap/LegalDocument'

export default function TermsAndConditionsPage() {
  return (
    <LegalDocument
      eyebrow="Documentos legales"
      title="Términos y Condiciones del Servicio VisualGas"
      subtitle="Contrato de prestación de servicios de software bajo modalidad SaaS"
    >
      <FichaDatos>
        <p>
          <strong className="text-slate-900">Proveedor:</strong> BAP S.R.L.
        </p>
        <p>
          <strong className="text-slate-900">Servicio:</strong> Sistema de Administración Contable VisualGas
        </p>
        <p>
          <strong className="text-slate-900">Jurisdicción:</strong> Estado Plurinacional de Bolivia
        </p>
      </FichaDatos>

      <Seccion titulo="1. Aceptación de los términos">
        <Parrafo>
          El presente documento establece las condiciones de uso del sistema de administración contable VisualGas,
          desarrollado y proporcionado por BAP S.R.L. El registro, contratación de una suscripción o utilización del
          sistema implica la aceptación de los presentes Términos y Condiciones por parte de la empresa contratante y
          sus usuarios autorizados.
        </Parrafo>
        <Parrafo>
          La empresa contratante será responsable de comunicar estas condiciones a los usuarios que tengan acceso al
          sistema bajo su administración.
        </Parrafo>
      </Seccion>

      <Seccion titulo="2. Descripción del servicio">
        <Parrafo>
          VisualGas es un sistema de administración contable que permite gestionar operaciones, registros, información
          contable, reportes y otras funcionalidades habilitadas de acuerdo con el plan contratado.
        </Parrafo>
        <Parrafo>
          El servicio se proporciona mediante acceso al sistema, sujeto a las funcionalidades disponibles, condiciones
          de suscripción, mantenimiento técnico y actualizaciones realizadas por BAP S.R.L.
        </Parrafo>
      </Seccion>

      <Seccion titulo="3. Licencia de uso">
        <Parrafo>
          BAP S.R.L. concede a la empresa contratante una licencia de uso limitada, no exclusiva, no transferible y
          condicionada al cumplimiento de las obligaciones contractuales y al pago de la suscripción correspondiente.
        </Parrafo>
        <Parrafo>
          La licencia permite utilizar VisualGas exclusivamente para las actividades empresariales y contables propias
          de la empresa contratante, dentro de los módulos y permisos habilitados.
        </Parrafo>
        <Parrafo>
          La licencia no concede derechos de propiedad sobre el software, su código fuente, estructura, diseño,
          algoritmos o componentes internos.
        </Parrafo>
      </Seccion>

      <Seccion titulo="4. Planes y suscripciones">
        <Parrafo>
          El acceso a VisualGas estará sujeto al plan contratado, el cual determinará las funcionalidades disponibles,
          condiciones de acceso, duración de la suscripción y precio aplicable.
        </Parrafo>
        <Parrafo>
          Los planes, precios, periodos de facturación y condiciones específicas serán comunicados por BAP S.R.L. antes
          de su contratación.
        </Parrafo>
        <Parrafo>
          La empresa contratante podrá consultar la información de su suscripción mediante los medios habilitados por
          el sistema.
        </Parrafo>
      </Seccion>

      <Seccion titulo="5. Pagos y facturación">
        <Parrafo>
          La empresa contratante se compromete a realizar los pagos correspondientes al plan contratado dentro de los
          plazos establecidos.
        </Parrafo>
        <Parrafo>
          Los pagos podrán efectuarse mediante los métodos habilitados y comunicados por BAP S.R.L.
        </Parrafo>
        <Parrafo>
          El incumplimiento de las obligaciones de pago podrá ocasionar restricciones de acceso al servicio, previa
          comunicación al cliente y conforme a las condiciones de suspensión establecidas para su plan.
        </Parrafo>
        <Parrafo>
          Los cargos, comprobantes, facturación y condiciones tributarias serán gestionados de acuerdo con la normativa
          aplicable en Bolivia.
        </Parrafo>
      </Seccion>

      <Seccion titulo="6. Responsabilidades del proveedor">
        <Parrafo>BAP S.R.L. se compromete a:</Parrafo>
        <Lista>
          <li>Proporcionar acceso a VisualGas de acuerdo con el plan contratado.</li>
          <li>Realizar mantenimiento técnico y actualizaciones del sistema.</li>
          <li>Aplicar medidas razonables de seguridad para proteger la información almacenada.</li>
          <li>Atender solicitudes de soporte técnico mediante los canales habilitados.</li>
          <li>Comunicar cambios relevantes en el servicio, planes o condiciones.</li>
          <li>
            Procurar la disponibilidad y continuidad del servicio, sin perjuicio de interrupciones programadas o
            situaciones ajenas a su control.
          </li>
        </Lista>
      </Seccion>

      <Seccion titulo="7. Responsabilidades de la empresa contratante">
        <Parrafo>La empresa contratante se compromete a:</Parrafo>
        <Lista>
          <li>Proporcionar información veraz durante el registro y contratación.</li>
          <li>Administrar adecuadamente sus usuarios y credenciales de acceso.</li>
          <li>Asignar permisos de acuerdo con las funciones de cada usuario.</li>
          <li>Utilizar el sistema de manera legítima y conforme a su finalidad.</li>
          <li>Verificar los datos ingresados y los resultados generados por el sistema.</li>
          <li>Mantener respaldos de información que considere necesarios.</li>
          <li>
            No intentar vulnerar, modificar, copiar, descompilar o acceder sin autorización al software o a sus
            componentes.
          </li>
          <li>Comunicar incidentes relacionados con seguridad o acceso no autorizado.</li>
        </Lista>
      </Seccion>

      <Seccion titulo="8. Responsabilidad sobre la información contable">
        <Parrafo>
          La empresa contratante y sus usuarios son responsables de la exactitud, integridad y veracidad de los datos
          ingresados en VisualGas.
        </Parrafo>
        <Parrafo>
          La información contable registrada, los documentos cargados, las cuentas seleccionadas, los importes, fechas,
          conceptos y demás datos proporcionados por los usuarios deberán ser revisados y verificados por el personal
          responsable de la empresa.
        </Parrafo>
        <Parrafo>
          VisualGas constituye una herramienta de gestión y procesamiento de información. Su utilización no sustituye
          el criterio profesional, la revisión contable ni las obligaciones tributarias y legales de la empresa
          contratante.
        </Parrafo>
        <Parrafo>
          BAP S.R.L. no será responsable por perjuicios derivados exclusivamente de datos incorrectos, incompletos o
          ingresados de forma inadecuada por los usuarios, siempre que dichos perjuicios no sean atribuibles a
          incumplimientos del proveedor, defectos del servicio o causas por las que legalmente corresponda asumir
          responsabilidad.
        </Parrafo>
      </Seccion>

      <Seccion titulo="9. Propiedad intelectual">
        <Parrafo>
          VisualGas, incluyendo su código fuente, diseño, estructura, interfaces, funcionalidades, documentación,
          componentes y elementos relacionados, pertenece a BAP S.R.L. o a sus respectivos titulares.
        </Parrafo>
        <Parrafo>
          Queda prohibida la reproducción, distribución, comercialización, modificación, ingeniería inversa o
          utilización no autorizada de los componentes del sistema.
        </Parrafo>
        <Parrafo>
          La información y los datos empresariales ingresados por la empresa contratante pertenecen a esta última o a
          sus respectivos titulares, sin que la contratación del servicio implique transferencia de su propiedad a BAP
          S.R.L.
        </Parrafo>
      </Seccion>

      <Seccion titulo="10. Disponibilidad, mantenimiento e interrupciones">
        <Parrafo>
          BAP S.R.L. podrá realizar tareas de mantenimiento, actualizaciones, ajustes técnicos o modificaciones
          destinadas a mejorar el funcionamiento, seguridad y evolución del sistema.
        </Parrafo>
        <Parrafo>
          Estas actividades podrán ocasionar interrupciones temporales del servicio. Cuando sea posible, se comunicará
          previamente a los usuarios la realización de mantenimientos programados.
        </Parrafo>
        <Parrafo>
          El proveedor procurará restablecer el servicio ante incidentes técnicos dentro de plazos razonables,
          considerando la naturaleza, alcance y complejidad del incidente.
        </Parrafo>
      </Seccion>

      <Seccion titulo="11. Suspensión del servicio">
        <Parrafo>BAP S.R.L. podrá restringir temporalmente el acceso al servicio en los siguientes casos:</Parrafo>
        <Lista>
          <li>Incumplimiento de las obligaciones de pago.</li>
          <li>Uso indebido del sistema.</li>
          <li>Intentos de acceso no autorizado o vulneración de la seguridad.</li>
          <li>Incumplimiento de los presentes términos.</li>
          <li>Requerimientos legales o de autoridades competentes.</li>
          <li>Situaciones técnicas o de seguridad que requieran medidas preventivas.</li>
        </Lista>
        <Parrafo>
          Cuando corresponda, el cliente será informado sobre la causa y las condiciones para restablecer el servicio.
        </Parrafo>
      </Seccion>

      <Seccion titulo="12. Cancelación y terminación">
        <Parrafo>
          La empresa contratante podrá solicitar la cancelación de su suscripción conforme a las condiciones del plan
          contratado.
        </Parrafo>
        <Parrafo>
          BAP S.R.L. podrá terminar el servicio ante incumplimientos contractuales, uso ilícito del sistema, falta de
          pago persistente u otras causas legalmente justificadas.
        </Parrafo>
        <Parrafo>
          La cancelación no elimina las obligaciones de pago pendientes ni las responsabilidades generadas durante la
          vigencia del contrato.
        </Parrafo>
        <Parrafo>
          Las condiciones de acceso, exportación y conservación de información al finalizar la suscripción serán
          comunicadas al cliente conforme a las políticas aplicables.
        </Parrafo>
      </Seccion>

      <Seccion titulo="13. Modificaciones de los términos">
        <Parrafo>
          BAP S.R.L. podrá actualizar estos Términos y Condiciones cuando existan cambios en el servicio,
          funcionalidades, planes, normativa o necesidades operativas.
        </Parrafo>
        <Parrafo>
          Las modificaciones relevantes serán comunicadas a los clientes mediante los medios disponibles. Cuando
          corresponda, se solicitará la aceptación de las nuevas condiciones para continuar utilizando el servicio.
        </Parrafo>
      </Seccion>

      <Seccion titulo="14. Resolución de controversias">
        <Parrafo>
          Las partes procurarán resolver cualquier controversia derivada del uso de VisualGas mediante comunicación
          directa y mecanismos de conciliación.
        </Parrafo>
        <Parrafo>
          En caso de no alcanzar un acuerdo, las partes se someterán a las autoridades y jurisdicciones competentes del
          Estado Plurinacional de Bolivia, conforme a la normativa aplicable.
        </Parrafo>
      </Seccion>

      <Seccion titulo="15. Contacto">
        <Parrafo>
          Para consultas relacionadas con los presentes términos, suscripciones o condiciones del servicio, la empresa
          contratante podrá comunicarse con BAP S.R.L. mediante los canales oficiales de atención habilitados.
        </Parrafo>
        <Parrafo>
          <strong className="text-slate-900">Última actualización:</strong> [Fecha de actualización]
        </Parrafo>
      </Seccion>
    </LegalDocument>
  )
}
