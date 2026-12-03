import LegalDocument, { Firma, FichaDatos, Lista, Parrafo, Seccion } from "../components/bap/LegalDocument";

export default function ConfidentialityPage() {
  return (
    <LegalDocument
      eyebrow="Documentos legales"
      title="Acuerdo de Confidencialidad y Protección de Información"
      subtitle="Sistema de Administración Contable VisualGas"
    >
      <FichaDatos>
        <p>
          <strong className="text-slate-900">Proveedor:</strong> BAP S.R.L.
        </p>
        <p>
          <strong className="text-slate-900">Empresa contratante:</strong> Empresa que utiliza el sistema VisualGas.
        </p>
      </FichaDatos>

      <Seccion titulo="1. Objeto del acuerdo">
        <Parrafo>
          El presente Acuerdo de Confidencialidad tiene por objeto establecer las obligaciones de protección, reserva
          y uso adecuado de la información confidencial a la que BAP S.R.L., sus trabajadores, colaboradores o
          personal autorizado puedan acceder durante la prestación de servicios relacionados con VisualGas.
        </Parrafo>
        <Parrafo>
          Este acuerdo busca proteger la información financiera, contable, empresarial, comercial, personal y técnica
          de las empresas que utilizan el sistema.
        </Parrafo>
      </Seccion>

      <Seccion titulo="2. Información confidencial">
        <Parrafo>
          Se considerará información confidencial toda información a la que se tenga acceso mediante el uso,
          administración, mantenimiento, soporte o prestación de servicios relacionados con VisualGas, incluyendo,
          pero sin limitarse a:
        </Parrafo>
        <Lista>
          <li>Balances y estados financieros.</li>
          <li>Registros y movimientos contables.</li>
          <li>Comprobantes, facturas y documentos empresariales.</li>
          <li>Información de clientes y proveedores.</li>
          <li>Datos tributarios y financieros.</li>
          <li>Información de trabajadores y usuarios.</li>
          <li>Reportes contables y administrativos.</li>
          <li>Credenciales y mecanismos de acceso.</li>
          <li>Información comercial, operativa o estratégica.</li>
          <li>Datos almacenados en bases de datos.</li>
          <li>Información técnica del sistema y sus componentes.</li>
        </Lista>
      </Seccion>

      <Seccion titulo="3. Obligaciones de confidencialidad del proveedor">
        <Parrafo>BAP S.R.L. se compromete a:</Parrafo>
        <Lista>
          <li>Mantener la confidencialidad de la información a la que tenga acceso.</li>
          <li>No divulgar información empresarial o contable a personas no autorizadas.</li>
          <li>No utilizar la información para fines ajenos a la prestación del servicio.</li>
          <li>Limitar el acceso a la información al personal que lo requiera para cumplir sus funciones.</li>
          <li>Adoptar medidas razonables para evitar divulgación, pérdida, alteración o acceso no autorizado.</li>
          <li>Mantener obligaciones de confidencialidad con el personal que tenga acceso a información de los clientes.</li>
          <li>Evitar la reproducción o extracción innecesaria de información confidencial.</li>
          <li>Comunicar los incidentes que puedan comprometer información confidencial, conforme a los procedimientos aplicables.</li>
        </Lista>
      </Seccion>

      <Seccion titulo="4. Uso permitido de la información">
        <Parrafo>
          La información confidencial únicamente podrá ser utilizada para las actividades necesarias relacionadas con:
        </Parrafo>
        <Lista>
          <li>Prestación y funcionamiento de VisualGas.</li>
          <li>Soporte técnico.</li>
          <li>Mantenimiento y actualización del sistema.</li>
          <li>Atención de incidentes.</li>
          <li>Administración de accesos.</li>
          <li>Cumplimiento de obligaciones contractuales.</li>
          <li>Cumplimiento de obligaciones legales.</li>
        </Lista>
        <Parrafo>
          Cualquier utilización diferente deberá contar con la autorización correspondiente o estar permitida por la
          normativa aplicable.
        </Parrafo>
      </Seccion>

      <Seccion titulo="5. Restricciones de divulgación">
        <Parrafo>
          BAP S.R.L. no podrá divulgar, entregar, publicar, vender, distribuir o permitir el acceso a información
          confidencial de la empresa contratante sin autorización, salvo cuando exista obligación legal o requerimiento
          válido de autoridad competente.
        </Parrafo>
        <Parrafo>
          En los casos en los que legalmente sea posible, se comunicará a la empresa contratante la existencia del
          requerimiento de información.
        </Parrafo>
      </Seccion>

      <Seccion titulo="6. Acceso por parte del personal">
        <Parrafo>
          El personal de BAP S.R.L. que tenga acceso a información confidencial deberá utilizarla exclusivamente para
          cumplir las funciones que le hayan sido asignadas.
        </Parrafo>
        <Parrafo>
          El acceso deberá mantenerse limitado al nivel estrictamente necesario para realizar actividades de soporte,
          mantenimiento, administración o resolución de incidentes.
        </Parrafo>
        <Parrafo>
          El personal no podrá utilizar información de clientes para beneficio propio, actividades comerciales
          particulares o fines ajenos a sus responsabilidades.
        </Parrafo>
      </Seccion>

      <Seccion titulo="7. Obligaciones de la empresa contratante">
        <Parrafo>La empresa contratante se compromete a:</Parrafo>
        <Lista>
          <li>Mantener bajo reserva sus credenciales de acceso.</li>
          <li>Evitar compartir cuentas de usuario.</li>
          <li>Asignar permisos adecuados a cada trabajador.</li>
          <li>Informar a sus usuarios sobre sus obligaciones de confidencialidad.</li>
          <li>Proteger los documentos y reportes obtenidos mediante VisualGas.</li>
          <li>Evitar divulgar información de otras empresas o terceros a los que tenga acceso.</li>
          <li>Comunicar posibles incidentes de acceso no autorizado.</li>
        </Lista>
      </Seccion>

      <Seccion titulo="8. Excepciones a la confidencialidad">
        <Parrafo>Las obligaciones de confidencialidad no se aplicarán a información que:</Parrafo>
        <Lista>
          <li>Sea de dominio público sin que exista incumplimiento de este acuerdo.</li>
          <li>Haya sido obtenida legítimamente de un tercero sin obligación de reserva.</li>
          <li>Deba ser divulgada por disposición legal o requerimiento de autoridad competente.</li>
          <li>Sea divulgada con autorización expresa del titular de la información.</li>
        </Lista>
      </Seccion>

      <Seccion titulo="9. Protección de información ante incidentes">
        <Parrafo>
          En caso de detectar acceso no autorizado, divulgación, pérdida o uso indebido de información confidencial,
          las partes deberán comunicarlo oportunamente y colaborar en las acciones necesarias para reducir sus
          consecuencias.
        </Parrafo>
        <Parrafo>
          BAP S.R.L. procurará implementar medidas de contención, revisión y recuperación conforme a la naturaleza del
          incidente.
        </Parrafo>
      </Seccion>

      <Seccion titulo="10. Devolución, eliminación y conservación">
        <Parrafo>
          Al finalizar la relación contractual, la información confidencial deberá ser tratada conforme a las
          condiciones de conservación, exportación, eliminación o restricción de acceso establecidas en los Términos y
          Condiciones del Servicio y en la Política de Privacidad.
        </Parrafo>
        <Parrafo>
          La eliminación de información estará sujeta a obligaciones legales, contables, contractuales o técnicas que
          requieran su conservación.
        </Parrafo>
      </Seccion>

      <Seccion titulo="11. Vigencia de la confidencialidad">
        <Parrafo>
          Las obligaciones de confidencialidad entrarán en vigencia desde el inicio de la relación contractual y se
          mantendrán durante su duración.
        </Parrafo>
        <Parrafo>
          Estas obligaciones continuarán después de la finalización del servicio mientras la información conserve su
          carácter confidencial o exista una obligación legal o contractual de mantenerla protegida.
        </Parrafo>
      </Seccion>

      <Seccion titulo="12. Incumplimiento">
        <Parrafo>
          El incumplimiento de las obligaciones establecidas en este acuerdo podrá dar lugar a las acciones
          contractuales y legales correspondientes, de acuerdo con la legislación aplicable en el Estado Plurinacional
          de Bolivia.
        </Parrafo>
      </Seccion>

      <Seccion titulo="13. Legislación aplicable">
        <Parrafo>
          El presente acuerdo se regirá por la legislación vigente del Estado Plurinacional de Bolivia.
        </Parrafo>
        <Parrafo>
          Las partes procurarán resolver cualquier controversia mediante comunicación y mecanismos de conciliación. En
          caso de no alcanzar un acuerdo, podrán acudir a las instancias competentes conforme a la normativa aplicable.
        </Parrafo>
      </Seccion>

      <Seccion titulo="14. Aceptación">
        <Parrafo>
          La utilización del sistema VisualGas y la aceptación de las condiciones contractuales correspondientes implican
          el compromiso de respetar las obligaciones de confidencialidad aplicables al proveedor, la empresa contratante
          y sus usuarios autorizados.
        </Parrafo>
        <Firma>
          <p>
            <strong className="text-slate-900">Proveedor:</strong> BAP S.R.L.
          </p>
          <p>
            <strong className="text-slate-900">Empresa contratante:</strong> [Nombre de la empresa]
          </p>
          <p>
            <strong className="text-slate-900">Representante legal:</strong> [Nombre del representante]
          </p>
          <p>
            <strong className="text-slate-900">Fecha de aceptación:</strong> [Fecha]
          </p>
        </Firma>
      </Seccion>
    </LegalDocument>
  );
}