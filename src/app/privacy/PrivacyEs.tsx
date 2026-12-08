import Link from "next/link";
import { LegalShell, H2, H3, P, UL } from "@/components/legal/LegalBlocks";
import { EFFECTIVE_DATE, LAST_UPDATED, LEGAL_COMPANY_NAME, BUSINESS_ADDRESS, COMPANY_COUNTRY, PRIVACY_EMAIL } from "@/lib/legal";

// Spanish (courtesy) version of the Privacy Policy. Same sections and ids as the English page (src/app/privacy/page.tsx).
// Pending review by the client's legal counsel; the English version prevails.
const SECTIONS = [
  { id: "who-we-are", label: "1. Quiénes somos" },
  { id: "information-we-collect", label: "2. Información que recopilamos" },
  { id: "how-we-use-information", label: "3. Cómo usamos la información" },
  { id: "reviews-content", label: "4. Reseñas, calificaciones y contenido de usuarios" },
  { id: "how-we-share-information", label: "5. Cómo compartimos la información" },
  { id: "third-party-services", label: "6. Servicios de terceros" },
  { id: "cookies", label: "7. Cookies y tecnologías similares" },
  { id: "data-retention", label: "8. Conservación de datos" },
  { id: "data-security", label: "9. Seguridad de los datos" },
  { id: "international-transfers", label: "10. Transferencias internacionales de datos" },
  { id: "your-privacy-rights", label: "11. Sus derechos de privacidad" },
  { id: "marketing", label: "12. Comunicaciones de marketing" },
  { id: "childrens-privacy", label: "13. Privacidad de los menores" },
  { id: "third-party-links", label: "14. Sitios web y enlaces de terceros" },
  { id: "changes", label: "15. Cambios a esta Política de privacidad" },
  { id: "contact", label: "16. Contáctenos" },
];

export default function PrivacyEs() {
  return (
    <LegalShell
      eyebrow="Legal"
      title="Política de privacidad"
      dates={`Fecha de entrada en vigor: ${EFFECTIVE_DATE} • Última actualización: ${LAST_UPDATED}`}
      tocTitle="En esta página"
      sections={SECTIONS}
      courtesy="Traducción de cortesía, sujeta a revisión legal. Si existe alguna diferencia entre esta versión y la versión en inglés, prevalece la versión en inglés."
    >
      <P>
        Plungers (“Plungers”, “nosotros” o “nuestro”) respeta su privacidad y se compromete a proteger la información personal que usted
        proporciona al utilizar el sitio web, la plataforma, las aplicaciones y los servicios relacionados de Plungers (en conjunto, la “Plataforma”).
      </P>
      <P>
        Esta Política de privacidad explica qué información recopilamos, cómo la usamos, cómo la compartimos, cómo la protegemos y las
        opciones que tiene a su disposición cuando utiliza Plungers.
      </P>
      <P>Al acceder a la Plataforma o utilizarla, usted reconoce que ha leído y comprendido esta Política de privacidad.</P>

      <H2 id="who-we-are">1. Quiénes somos</H2>
      <P>
        Plungers es una plataforma de mercado diseñada para conectar a los viajeros con experiencias locales ofrecidas por negocios y
        proveedores de experiencias.
      </P>
      <P>
        <strong>Responsable del tratamiento de datos / Operador de la plataforma:</strong>
        <br />
        {LEGAL_COMPANY_NAME}
        <br />
        {BUSINESS_ADDRESS}
        <br />
        {COMPANY_COUNTRY}
      </P>
      <P>
        <strong>Contacto de privacidad:</strong> {PRIVACY_EMAIL}
      </P>
      <P>
        Si tiene preguntas sobre esta Política de privacidad o sobre el tratamiento de su información personal, comuníquese con nosotros
        mediante los datos anteriores.
      </P>

      <H2 id="information-we-collect">2. Información que recopilamos</H2>
      <P>Según la forma en que utilice Plungers, podemos recopilar las siguientes categorías de información.</P>

      <H3>A. Información que usted proporciona directamente</H3>
      <P>
        Cuando crea una cuenta, envía una solicitud, se comunica con nosotros, reserva una experiencia o utiliza de otro modo la
        Plataforma, podemos recopilar información como:
      </P>
      <UL>
        <li>Nombre completo</li>
        <li>Dirección de correo electrónico</li>
        <li>Número de teléfono</li>
        <li>País, ciudad o ubicación general</li>
        <li>Credenciales de la cuenta e información de autenticación</li>
        <li>Información de perfil</li>
        <li>Información del negocio o la organización</li>
        <li>Información de la experiencia o la actividad</li>
        <li>Información enviada mediante solicitudes de negocios</li>
        <li>Información de reservas y transacciones</li>
        <li>Comunicaciones que nos envía</li>
        <li>Reseñas, calificaciones, comentarios, fotografías y otro contenido que usted envíe</li>
        <li>Información que proporciona al solicitar atención al cliente</li>
      </UL>

      <H3>B. Información de negocios y proveedores de experiencias</H3>
      <P>
        Si se registra como negocio o proveedor de experiencias, podemos recopilar información adicional necesaria para evaluar y operar
        su cuenta, incluida:
      </P>
      <UL>
        <li>Nombre del negocio</li>
        <li>Información de contacto del negocio</li>
        <li>Ubicación del negocio</li>
        <li>Descripción del negocio</li>
        <li>Descripciones de las experiencias</li>
        <li>Precios y disponibilidad de las experiencias</li>
        <li>Sitio web o información de redes sociales del negocio</li>
        <li>Información sobre la persona responsable de la cuenta del negocio</li>
        <li>Información necesaria para procesar pagos o desembolsos</li>
        <li>Información de verificación, cuando se requiera</li>
      </UL>
      <P>
        Las cuentas de negocios pueden estar sujetas a verificación adicional antes de que se publiquen las experiencias o se habiliten
        las transacciones.
      </P>

      <H3>C. Información de verificación de identidad</H3>
      <P>
        Cuando se requiera o se habilite la verificación de identidad, Plungers puede utilizar servicios de verificación de identidad de
        terceros, incluido Stripe Identity, para verificar la identidad de los usuarios o de los representantes de los negocios.
      </P>
      <P>
        Según el proceso de verificación, el proveedor externo puede recopilar información de los documentos de identidad y, cuando
        corresponda, fotografías o información de comparación biométrica utilizada para determinar si la persona que completa la
        verificación corresponde al documento de identidad.
      </P>
      <P>
        Plungers no almacena intencionalmente copias de los documentos de identidad, salvo que sea específicamente necesario por un
        motivo comercial, legal, de seguridad o regulatorio legítimo. Cuando un proveedor de verificación externo procesa información de
        identidad en nuestro nombre, también pueden aplicarse los términos de privacidad de ese proveedor.
      </P>
      <P>
        En la verificación mediante Stripe Identity, Stripe puede procesar la información como proveedor de servicios o encargado del
        tratamiento en nombre de Plungers.
      </P>

      <H3>D. Información de pago</H3>
      <P>Los pagos realizados a través de Plungers pueden ser procesados por proveedores de pago externos, incluido Stripe.</P>
      <P>Según el método de pago utilizado, los proveedores de pago pueden recopilar:</P>
      <UL>
        <li>Información de la tarjeta de pago</li>
        <li>Información de facturación</li>
        <li>Información de la transacción</li>
        <li>Estado del pago</li>
        <li>Información de reembolsos</li>
        <li>Información para la prevención del fraude</li>
      </UL>
      <P>
        Plungers no almacena intencionalmente los números completos de las tarjetas de pago ni los códigos de seguridad en sus propios
        servidores. La información de pago es gestionada por el proveedor de pagos correspondiente.
      </P>

      <H3>E. Información de autenticación</H3>
      <P>Plungers puede permitir a los usuarios registrarse o iniciar sesión mediante:</P>
      <UL>
        <li>Autenticación por correo electrónico</li>
        <li>Google</li>
        <li>Facebook</li>
        <li>Microsoft</li>
        <li>Otros proveedores de autenticación que puedan incorporarse en el futuro</li>
      </UL>
      <P>
        Cuando utiliza un proveedor de autenticación externo, podemos recibir información como su nombre, dirección de correo
        electrónico, identificador de perfil y otra información que el proveedor ponga a disposición según los permisos otorgados.
      </P>
      <P>Utilizamos esta información para crear y mantener su cuenta de Plungers y para autenticarlo.</P>

      <H3>F. Información de ubicación y mapas</H3>
      <P>Plungers puede utilizar servicios de mapas y ubicación para ayudar a los usuarios a descubrir experiencias y negocios.</P>
      <P>Según la función utilizada, podemos procesar:</P>
      <UL>
        <li>Información de ubicación general</li>
        <li>Destinos seleccionados</li>
        <li>Ubicaciones de negocios o experiencias</li>
        <li>Ubicaciones de búsqueda</li>
        <li>Información relacionada con mapas</li>
      </UL>
      <P>
        Plungers puede utilizar servicios de mapas de terceros, incluido Google Maps Platform, para ofrecer funciones de mapas,
        ubicación y lugares.
      </P>
      <P>Puede controlar ciertos permisos de ubicación mediante la configuración de su dispositivo o navegador.</P>

      <H3>G. Información recopilada automáticamente</H3>
      <P>Cuando accede a la Plataforma, cierta información técnica puede recopilarse automáticamente, incluida:</P>
      <UL>
        <li>Dirección IP</li>
        <li>Tipo y versión del navegador</li>
        <li>Tipo de dispositivo</li>
        <li>Sistema operativo</li>
        <li>Preferencias de idioma</li>
        <li>Ubicación geográfica aproximada</li>
        <li>Páginas o funciones a las que accede</li>
        <li>Fecha y hora de acceso</li>
        <li>URL de referencia</li>
        <li>Información de diagnóstico y seguridad</li>
      </UL>
      <P>
        Esta información puede utilizarse para seguridad, resolución de problemas, analítica, monitoreo del rendimiento y mejora de la Plataforma.
      </P>

      <H2 id="how-we-use-information">3. Cómo usamos la información</H2>
      <P>Podemos utilizar la información personal para los siguientes fines:</P>
      <UL>
        <li>Crear y administrar cuentas de usuario</li>
        <li>Autenticar a los usuarios</li>
        <li>Dar acceso a la Plataforma</li>
        <li>Mostrar y administrar experiencias</li>
        <li>Procesar reservas y transacciones</li>
        <li>Procesar pagos y, cuando corresponda, desembolsos a negocios</li>
        <li>Verificar usuarios y negocios</li>
        <li>Prevenir el fraude, el abuso y la actividad no autorizada</li>
        <li>Mantener la seguridad de la Plataforma</li>
        <li>Procesar solicitudes de negocios</li>
        <li>Facilitar la comunicación entre usuarios y negocios, cuando corresponda</li>
        <li>Procesar y mostrar reseñas y calificaciones</li>
        <li>Brindar atención al cliente</li>
        <li>Responder consultas</li>
        <li>Mejorar la Plataforma y la experiencia del usuario</li>
        <li>Desarrollar y probar nuevas funciones</li>
        <li>Monitorear el rendimiento de la Plataforma</li>
        <li>Cumplir obligaciones legales y regulatorias</li>
        <li>Hacer cumplir nuestros Términos de servicio</li>
        <li>Proteger los derechos, la seguridad, los bienes y la seguridad informática de Plungers, de nuestros usuarios y de terceros</li>
        <li>Enviar comunicaciones relacionadas con el servicio</li>
        <li>Enviar comunicaciones promocionales cuando esté permitido y se haya obtenido el consentimiento correspondiente</li>
      </UL>
      <P>
        No utilizaremos la información personal para fines materialmente incompatibles con los descritos en esta Política de privacidad
        sin dar el aviso correspondiente u obtener su consentimiento cuando la ley lo exija.
      </P>

      <H2 id="reviews-content">4. Reseñas, calificaciones y contenido generado por los usuarios</H2>
      <P>
        Plungers puede permitir a los usuarios enviar reseñas, calificaciones, fotografías, comentarios y otro contenido sobre
        experiencias o negocios.
      </P>
      <P>
        El contenido enviado para su exhibición pública puede ser visible para otros usuarios de la Plataforma y puede incluir
        información asociada a su cuenta, como su nombre visible.
      </P>
      <P>Debe evitar enviar información personal que no desee que se muestre públicamente.</P>
      <P>
        Plungers puede moderar, eliminar o restringir el contenido que infrinja nuestros Términos de servicio, la legislación aplicable
        o nuestros estándares de contenido.
      </P>

      <H2 id="how-we-share-information">5. Cómo compartimos la información</H2>
      <P>
        Podemos compartir información con terceros cuando sea razonablemente necesario para ofrecer, mantener, proteger o mejorar la Plataforma.
      </P>
      <P>Estos terceros pueden incluir:</P>
      <H3>Proveedores de servicios</H3>
      <P>Podemos utilizar proveedores externos para servicios como:</P>
      <UL>
        <li>Alojamiento de bases de datos</li>
        <li>Autenticación</li>
        <li>Procesamiento de pagos</li>
        <li>Verificación de identidad</li>
        <li>Alojamiento e infraestructura</li>
        <li>Servicios de mapas y ubicación</li>
        <li>Seguridad</li>
        <li>Analítica</li>
        <li>Correo electrónico o comunicaciones</li>
        <li>Atención al cliente</li>
        <li>Monitoreo técnico</li>
      </UL>
      <P>Por lo general, estos proveedores reciben solo la información razonablemente necesaria para prestar sus servicios.</P>
      <H3>Negocios y proveedores de experiencias</H3>
      <P>
        Cuando sea necesario para facilitar una reserva, una consulta u otra interacción, cierta información puede compartirse con el
        negocio o proveedor de experiencias correspondiente.
      </P>
      <H3>Fines legales y de seguridad</H3>
      <P>Podemos divulgar información cuando sea razonablemente necesario para:</P>
      <UL>
        <li>Cumplir la legislación aplicable</li>
        <li>Responder a solicitudes legales</li>
        <li>Hacer cumplir nuestros acuerdos</li>
        <li>Investigar fraudes o abusos</li>
        <li>Proteger a los usuarios o a terceros</li>
        <li>Proteger los derechos, los bienes o la seguridad de Plungers</li>
      </UL>
      <H3>Transferencias comerciales</H3>
      <P>
        Si Plungers participa en una fusión, adquisición, financiamiento, reorganización, venta de activos o transacción similar, la
        información personal podrá transferirse como parte de esa transacción, sujeto a la legislación aplicable.
      </P>

      <H2 id="third-party-services">6. Servicios de terceros</H2>
      <P>Plungers depende de servicios de terceros para operar partes de la Plataforma.</P>
      <P>Estos pueden incluir:</P>
      <UL>
        <li>Stripe, para pagos y servicios financieros relacionados</li>
        <li>Stripe Identity u otro proveedor de verificación de identidad, para la verificación de identidad</li>
        <li>Supabase, para la base de datos y la infraestructura relacionada</li>
        <li>Servicios de Google, para autenticación y mapas</li>
        <li>Servicios de Facebook (Meta), para autenticación</li>
        <li>Servicios de Microsoft, para autenticación</li>
        <li>Vercel u otros proveedores de infraestructura, para alojamiento e implementación</li>
      </UL>
      <P>
        Los servicios de terceros pueden procesar información conforme a sus propias políticas de privacidad y obligaciones contractuales.
      </P>
      <P>Plungers no controla las prácticas de privacidad de terceros independientes.</P>

      <H2 id="cookies">7. Cookies y tecnologías similares</H2>
      <P>
        Plungers puede utilizar cookies, almacenamiento local, tecnologías de sesión y tecnologías similares para:
      </P>
      <UL>
        <li>Mantener las sesiones de autenticación</li>
        <li>Recordar preferencias</li>
        <li>Mantener la seguridad</li>
        <li>Apoyar el funcionamiento de la Plataforma</li>
        <li>Entender el uso de la Plataforma</li>
        <li>Mejorar el rendimiento</li>
      </UL>
      <P>
        Cuando la legislación aplicable lo exija, Plungers ofrecerá opciones o mecanismos de consentimiento adecuados para las cookies
        y tecnologías similares que no sean esenciales.
      </P>
      <P>
        Puede controlar ciertas cookies mediante la configuración de su navegador. Desactivar algunas cookies puede afectar el
        funcionamiento de la Plataforma.
      </P>

      <H2 id="data-retention">8. Conservación de datos</H2>
      <P>Conservamos la información personal solo durante el tiempo razonablemente necesario para:</P>
      <UL>
        <li>Ofrecer la Plataforma y los servicios solicitados</li>
        <li>Mantener cuentas y registros de transacciones</li>
        <li>Cumplir fines comerciales legítimos</li>
        <li>Resolver disputas</li>
        <li>Prevenir el fraude y el abuso</li>
        <li>Cumplir requisitos legales, fiscales, contables y regulatorios</li>
        <li>Hacer cumplir nuestros acuerdos</li>
      </UL>
      <P>Los plazos de conservación pueden variar según el tipo de información y el motivo por el que se recopiló.</P>
      <P>
        Cuando la información ya no sea razonablemente necesaria, podremos eliminarla, anonimizarla o desecharla de forma segura,
        sujeto a las obligaciones legales aplicables.
      </P>

      <H2 id="data-security">9. Seguridad de los datos</H2>
      <P>
        Utilizamos medidas administrativas, técnicas y organizativas razonables diseñadas para proteger la información personal contra
        el acceso no autorizado, la alteración, la divulgación, la pérdida o la destrucción.
      </P>
      <P>Sin embargo, ningún servicio basado en internet puede garantizar una seguridad absoluta.</P>
      <P>
        Usted es responsable de mantener la seguridad de las credenciales de su cuenta y debe notificarnos de inmediato si cree que su
        cuenta ha sido comprometida.
      </P>

      <H2 id="international-transfers">10. Transferencias internacionales de datos</H2>
      <P>Plungers puede utilizar proveedores de servicios ubicados en países distintos de aquel en el que usted reside.</P>
      <P>Como resultado, su información puede ser procesada a nivel internacional.</P>
      <P>
        Cuando la legislación aplicable lo exija, Plungers utilizará las salvaguardas adecuadas para las transferencias internacionales
        de información personal.
      </P>

      <H2 id="your-privacy-rights">11. Sus derechos de privacidad</H2>
      <P>
        Según el lugar donde viva y la legislación aplicable, usted puede tener derechos sobre su información personal, incluido el
        derecho a:
      </P>
      <UL>
        <li>Acceder a la información personal que conservamos sobre usted</li>
        <li>Solicitar la corrección de información inexacta</li>
        <li>Solicitar la eliminación de cierta información</li>
        <li>Solicitar la restricción del tratamiento</li>
        <li>Oponerse a cierto tratamiento</li>
        <li>Solicitar la portabilidad de cierta información</li>
        <li>Retirar su consentimiento cuando el tratamiento se base en él</li>
        <li>Optar por no recibir ciertas comunicaciones de marketing</li>
      </UL>
      <P>
        Pueden aplicar derechos adicionales conforme a leyes como las leyes estatales de privacidad de los Estados Unidos aplicables, la
        Ley de Privacidad del Consumidor de California (CCPA) y su normativa relacionada, el Reglamento General de Protección de Datos
        de la Unión Europea (RGPD), el RGPD del Reino Unido u otra legislación de privacidad aplicable.
      </P>
      <P>Para ejercer los derechos que correspondan, comuníquese con:</P>
      <P>
        <strong>{PRIVACY_EMAIL}</strong>
      </P>
      <P>Es posible que necesitemos verificar su identidad antes de atender ciertas solicitudes.</P>

      <H2 id="marketing">12. Comunicaciones de marketing</H2>
      <P>Podemos enviar comunicaciones relacionadas con el servicio que sean necesarias para operar su cuenta o cumplir transacciones.</P>
      <P>
        Cuando esté permitido y se haya obtenido el consentimiento correspondiente, también podemos enviar comunicaciones
        promocionales sobre Plungers, experiencias, destinos, ofertas u otros servicios.
      </P>
      <P>
        Puede darse de baja de las comunicaciones promocionales mediante el mecanismo de cancelación de suscripción incluido en la
        comunicación o comunicándose con nosotros.
      </P>
      <P>
        Darse de baja de las comunicaciones de marketing no nos impide enviar comunicaciones importantes transaccionales o relacionadas con la cuenta.
      </P>

      <H2 id="childrens-privacy">13. Privacidad de los menores</H2>
      <P>Plungers no está destinada a ser utilizada de forma independiente por menores que no tengan la edad exigida por la legislación aplicable.</P>
      <P>No recopilamos a sabiendas información personal de menores en contravención de la legislación aplicable.</P>
      <P>
        Si cree que un menor ha proporcionado información personal a Plungers de forma indebida, comuníquese con nosotros para que
        podamos investigar y tomar las medidas adecuadas.
      </P>

      <H2 id="third-party-links">14. Sitios web y enlaces de terceros</H2>
      <P>La Plataforma puede contener enlaces a sitios web, aplicaciones o servicios de terceros.</P>
      <P>
        Plungers no es responsable de las prácticas de privacidad, el contenido, la seguridad ni las políticas de los sitios web de terceros.
      </P>
      <P>
        Le recomendamos revisar las políticas de privacidad de los terceros antes de proporcionarles información personal.
      </P>

      <H2 id="changes">15. Cambios a esta Política de privacidad</H2>
      <P>
        Podemos actualizar esta Política de privacidad periódicamente para reflejar cambios en la Plataforma, la tecnología, los
        requisitos legales o nuestras prácticas.
      </P>
      <P>Cuando realicemos cambios importantes, podremos avisarle a través de la Plataforma o por otros medios adecuados.</P>
      <P>
        La fecha de “Última actualización” que aparece al inicio de esta Política de privacidad indica cuándo fue revisada por última vez.
      </P>

      <H2 id="contact">16. Contáctenos</H2>
      <P>
        Si tiene preguntas, inquietudes o solicitudes sobre esta Política de privacidad o las prácticas de privacidad de Plungers,
        comuníquese con nosotros en:
      </P>
      <P>
        <strong>{LEGAL_COMPANY_NAME}</strong>
        <br />
        {BUSINESS_ADDRESS}
        <br />
        {COMPANY_COUNTRY}
      </P>
      <P>
        <strong>Correo electrónico:</strong> {PRIVACY_EMAIL}
      </P>

      <div className="mt-10 pt-6 border-t border-[#e0eeee]">
        <p className="text-xs italic text-[#062626]/45 leading-relaxed">
          Importante: Esta Política de privacidad tiene por objeto describir las operaciones actuales y previstas del MVP de Plungers.
          Pueden requerirse divulgaciones adicionales a medida que se incorporen nuevas funciones, servicios de analítica, tecnologías
          publicitarias, productos de pago o actividades de tratamiento de datos.
        </p>
      </div>
      <div className="mt-8">
        <Link href="/terms" className="text-sm font-semibold text-[#006f6b] hover:text-[#00534d] underline underline-offset-4">
          Ver nuestros Términos de servicio →
        </Link>
      </div>
    </LegalShell>
  );
}
