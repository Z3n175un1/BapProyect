import LegalDocument, { FichaDatos, Lista, Parrafo, Seccion, Subtitulo } from "../components/bap/LegalDocument";

export default function PrivacyProtectionPage() {
  return (
    <LegalDocument
      eyebrow="Documentos legales"
      title="Política de Privacidad y Protección de Datos"
      subtitle="Sistema de Administración Contable VisualGas"
    >
      <FichaDatos>
        <p>
          <strong className="text-slate-900">Proveedor del servicio:</strong> BAP S.R.L.
        </p>
        <p>
          <strong className="text-slate-900">Sistema:</strong> VisualGas
        </p>
        <p>
          <strong className="text-slate-900">Ámbito de aplicación:</strong> Usuarios y empresas que utilizan VisualGas
        </p>
      </FichaDatos>

      <Seccion titulo="1. Introducción">
        <Parrafo>
          BAP S.R.L., como proveedor del sistema de administración contable VisualGas, reconoce la importancia de
          proteger la privacidad, confidencialidad y seguridad de la información de las empresas y usuarios que
          utilizan el servicio.
        </Parrafo>
        <Parrafo>
          La presente Política de Privacidad establece las condiciones generales relacionadas con la recopilación,
          utilización, almacenamiento, tratamiento y protección de la información gestionada mediante VisualGas.
        </Parrafo>
        <Parrafo>
          El uso del sistema implica el conocimiento de esta política y, cuando corresponda, la aceptación del
          tratamiento de datos conforme a las finalidades descritas.
        </Parrafo>
      </Seccion>

      <Seccion titulo="2. Información recopilada">
        <Parrafo>
          VisualGas podrá gestionar diferentes categorías de información, dependiendo de los módulos utilizados y de las
          operaciones realizadas por la empresa contratante.
        </Parrafo>

        <Subtitulo>Datos de identificación y contacto</Subtitulo>
        <Lista>
          <li>Nombre y apellidos.</li>
          <li>Correo electrónico.</li>
          <li>Número de teléfono.</li>
          <li>Nombre o razón social de la empresa.</li>
          <li>Número de identificación tributaria y otros datos empresariales.</li>
        </Lista>

        <Subtitulo>Datos de acceso y seguridad</Subtitulo>
        <Lista>
          <li>Nombre de usuario.</li>
          <li>Credenciales de autenticación protegidas.</li>
          <li>Roles y permisos asignados.</li>
          <li>Registros de inicio y cierre de sesión.</li>
          <li>Registros de actividad relacionados con la seguridad.</li>
        </Lista>

        <Subtitulo>Información contable y empresarial</Subtitulo>
        <Lista>
          <li>Registros contables.</li>
          <li>Comprobantes y documentos.</li>
          <li>Cuentas y movimientos contables.</li>
          <li>Información de clientes y proveedores.</li>
          <li>Reportes financieros.</li>
          <li>Información relacionada con las operaciones de la empresa.</li>
        </Lista>

        <Subtitulo>Información técnica</Subtitulo>
        <Lista>
          <li>Registros de errores.</li>
          <li>Información relacionada con el funcionamiento del sistema.</li>
          <li>Datos técnicos necesarios para el mantenimiento, seguridad y soporte.</li>
        </Lista>
      </Seccion>

      <Seccion titulo="3. Finalidad del tratamiento de la información">
        <Parrafo>
          La información recopilada o almacenada mediante VisualGas será utilizada para las siguientes finalidades:
        </Parrafo>
        <Lista>
          <li>Permitir el funcionamiento y acceso al sistema.</li>
          <li>Gestionar cuentas de usuario y permisos.</li>
          <li>Procesar operaciones contables.</li>
          <li>Generar reportes y documentos.</li>
          <li>Gestionar suscripciones y pagos.</li>
          <li>Proporcionar soporte técnico.</li>
          <li>Detectar errores, incidentes y actividades no autorizadas.</li>
          <li>Mantener y mejorar el funcionamiento del sistema.</li>
          <li>Cumplir obligaciones legales o requerimientos de autoridades competentes.</li>
        </Lista>
        <Parrafo>
          La información no será utilizada para finalidades incompatibles con las descritas, salvo que exista una base
          legal aplicable o autorización correspondiente.
        </Parrafo>
      </Seccion>

      <Seccion titulo="4. Almacenamiento de la información">
        <Parrafo>
          Los datos gestionados por VisualGas serán almacenados en los sistemas y bases de datos utilizados para la
          prestación del servicio.
        </Parrafo>
        <Parrafo>
          BAP S.R.L. procurará aplicar medidas técnicas y organizativas destinadas a proteger la información contra
          accesos no autorizados, pérdida, alteración, divulgación o destrucción accidental.
        </Parrafo>
        <Parrafo>
          El almacenamiento podrá involucrar servidores propios, infraestructura tecnológica contratada o servicios
          externos necesarios para el funcionamiento de la plataforma.
        </Parrafo>
      </Seccion>

      <Seccion titulo="5. Protección y seguridad de los datos">
        <Parrafo>
          BAP S.R.L. procurará implementar mecanismos de seguridad acordes con la naturaleza de la información
          gestionada, incluyendo, cuando corresponda:
        </Parrafo>
        <Lista>
          <li>Control de acceso mediante autenticación.</li>
          <li>Asignación de roles y permisos.</li>
          <li>Protección de credenciales.</li>
          <li>Registros de actividad.</li>
          <li>Restricción de accesos no autorizados.</li>
          <li>Medidas de respaldo y recuperación.</li>
          <li>Actualizaciones y mantenimiento de los componentes tecnológicos.</li>
        </Lista>
        <Parrafo>
          Estas medidas tienen como finalidad reducir los riesgos de incidentes de seguridad. Sin embargo, ningún sistema
          informático puede garantizar una protección absoluta frente a todos los riesgos tecnológicos.
        </Parrafo>
      </Seccion>

      <Seccion titulo="6. Acceso a la información">
        <Parrafo>
          El acceso a la información empresarial estará limitado a los usuarios autorizados por la empresa contratante,
          de acuerdo con sus roles, permisos y módulos habilitados.
        </Parrafo>
        <Parrafo>
          BAP S.R.L. podrá acceder a determinada información cuando sea necesario para prestar soporte técnico, realizar
          mantenimiento, atender incidentes, verificar el funcionamiento del sistema o cumplir obligaciones legales.
        </Parrafo>
        <Parrafo>
          Dicho acceso deberá limitarse a las necesidades correspondientes y estar sujeto a las obligaciones de
          confidencialidad aplicables.
        </Parrafo>
      </Seccion>

      <Seccion titulo="7. Compartición de información con terceros">
        <Parrafo>
          BAP S.R.L. no comercializará ni divulgará deliberadamente información contable o empresarial de los clientes a
          terceros con fines ajenos a la prestación del servicio.
        </Parrafo>
        <Parrafo>
          La información podrá ser compartida o procesada por terceros cuando resulte necesario para el funcionamiento de
          VisualGas, incluyendo:
        </Parrafo>
        <Lista>
          <li>Proveedores de infraestructura y alojamiento tecnológico.</li>
          <li>Servicios de almacenamiento o respaldo.</li>
          <li>Proveedores de procesamiento de pagos.</li>
          <li>Servicios de soporte o mantenimiento tecnológico.</li>
          <li>Otros proveedores que participen en la prestación del servicio.</li>
        </Lista>
        <Parrafo>
          Cuando corresponda, dichos proveedores deberán estar sujetos a condiciones de seguridad y confidencialidad.
        </Parrafo>
        <Parrafo>
          Asimismo, la información podrá ser entregada cuando exista una obligación legal o requerimiento válido de una
          autoridad competente.
        </Parrafo>
      </Seccion>

      <Seccion titulo="8. Transferencia y procesamiento de datos">
        <Parrafo>
          La información podrá ser almacenada o procesada mediante infraestructura tecnológica ubicada dentro o fuera del
          territorio boliviano, dependiendo de los proveedores utilizados para la prestación del servicio.
        </Parrafo>
        <Parrafo>
          Cuando exista transferencia o procesamiento de información por terceros, BAP S.R.L. procurará establecer
          medidas razonables para proteger la confidencialidad y seguridad de los datos.
        </Parrafo>
      </Seccion>

      <Seccion titulo="9. Derechos de los titulares de información">
        <Parrafo>
          Los usuarios y titulares de información podrán solicitar, según corresponda y conforme a la normativa
          aplicable:
        </Parrafo>
        <Lista>
          <li>Acceso a sus datos.</li>
          <li>Rectificación de información incorrecta.</li>
          <li>Actualización de datos.</li>
          <li>Solicitud de eliminación o cancelación cuando corresponda.</li>
          <li>Objeción o revocación del consentimiento en los casos aplicables.</li>
          <li>Información sobre el tratamiento de sus datos.</li>
        </Lista>
        <Parrafo>
          Las solicitudes podrán realizarse mediante los canales oficiales de atención de BAP S.R.L. o por los mecanismos
          habilitados para la administración de la empresa dentro de VisualGas.
        </Parrafo>
        <Parrafo>
          La eliminación de determinados datos podrá estar limitada cuando exista una obligación legal, contractual,
          contable o de conservación que requiera mantenerlos.
        </Parrafo>
      </Seccion>

      <Seccion titulo="10. Conservación de la información">
        <Parrafo>
          La información será conservada durante el periodo necesario para cumplir las finalidades del servicio,
          mantener la operación de VisualGas, atender obligaciones contractuales y legales y resolver posibles
          controversias.
        </Parrafo>
        <Parrafo>
          Cuando una suscripción finalice, la conservación, exportación, restricción de acceso o eliminación de la
          información se realizará de acuerdo con las condiciones del servicio, los procedimientos de BAP S.R.L. y las
          obligaciones legales aplicables.
        </Parrafo>
      </Seccion>

      <Seccion titulo="11. Responsabilidades de la empresa contratante">
        <Parrafo>La empresa contratante es responsable de:</Parrafo>
        <Lista>
          <li>Garantizar que la información ingresada sea legítima y pertinente.</li>
          <li>Gestionar adecuadamente los permisos de sus usuarios.</li>
          <li>Evitar compartir credenciales.</li>
          <li>Informar a sus usuarios sobre las políticas de uso y privacidad.</li>
          <li>Mantener actualizada la información necesaria para la prestación del servicio.</li>
          <li>Solicitar la modificación o eliminación de datos cuando corresponda.</li>
          <li>Adoptar medidas internas para proteger sus datos empresariales.</li>
        </Lista>
      </Seccion>

      <Seccion titulo="12. Incidentes de seguridad">
        <Parrafo>
          En caso de detectar un incidente que pueda comprometer la confidencialidad, integridad o disponibilidad de la
          información, BAP S.R.L. procurará realizar las acciones necesarias para identificar, contener y atender el
          incidente.
        </Parrafo>
        <Parrafo>
          Cuando corresponda, se comunicará a las empresas afectadas la información relevante sobre el incidente, sus
          posibles consecuencias y las medidas adoptadas, de acuerdo con la normativa aplicable y los procedimientos
          establecidos.
        </Parrafo>
      </Seccion>

      <Seccion titulo="13. Modificaciones de la política">
        <Parrafo>
          BAP S.R.L. podrá actualizar la presente Política de Privacidad cuando existan cambios en el servicio,
          funcionalidades, normativa aplicable o necesidades operativas.
        </Parrafo>
        <Parrafo>
          Las modificaciones relevantes serán comunicadas a los clientes mediante los medios disponibles. Cuando
          corresponda, se solicitará la aceptación de las nuevas condiciones para continuar utilizando el servicio.
        </Parrafo>
      </Seccion>
    </LegalDocument>
  );
}